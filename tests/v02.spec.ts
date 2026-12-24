import { algorithms } from "../src/engine/types";
import { chooseAlgorithm, openSettings } from "./workspace-helpers";
import { test, expect } from "@playwright/test";
type Audit = {
  requests: { algorithm: string; points: string }[];
  terminated: string[];
};
declare global {
  interface Window {
    __audit: Audit;
  }
}
test("four real home Workers share exactly the same source data and stop when not visible", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as Window & { __audit: Audit };
    w.__audit = { requests: [], terminated: [] };
    const post = Worker.prototype.postMessage,
      terminate = Worker.prototype.terminate,
      owners = new WeakMap<Worker, string>();
    Object.defineProperty(Worker.prototype, "postMessage", {
      value: function (
        this: Worker,
        message: { algorithm: string; points: unknown; purpose?: string },
      ) {
        if (message.algorithm && message.purpose !== "thumbnail") {
          owners.set(this, message.algorithm);
          w.__audit.requests.push({
            algorithm: message.algorithm,
            points: JSON.stringify(message.points),
          });
        }
        return post.call(this, message);
      },
    });
    Worker.prototype.terminate = function () {
      const a = owners.get(this);
      if (a) w.__audit.terminated.push(a);
      return terminate.call(this);
    };
  });
  await page.goto("");
  await expect(
    page.getByRole("heading", { name: "군집화 알고리즘 도감", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".hero-subtitle")).toHaveText(
    new RegExp(`알고리즘 ${algorithms.length}가지`),
  );
  await page.locator(".home-cycle").scrollIntoViewIfNeeded();
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll(".home-demo")].length === 4 &&
      [...document.querySelectorAll(".home-demo")].every(
        (n) => Number(n.getAttribute("data-events")) > 0,
      ),
  );
  const audit = await page.evaluate(
    () => (window as Window & { __audit: Audit }).__audit,
  );
  const names = ["K-Means", "DBSCAN", "GMM", "Mean Shift"];
  for (const a of names)
    expect(audit.requests.some((r) => r.algorithm === a)).toBe(true);
  expect(
    new Set(
      audit.requests
        .filter((r) => names.includes(r.algorithm))
        .map((r) => r.points),
    ).size,
  ).toBe(1);
  for (const a of names)
    await expect(
      page.locator(`.home-demo[data-algorithm="${a}"]`),
    ).toHaveAttribute("data-status", /ready|complete/);
  await page.getByLabel("K-Means 데모 일시정지", { exact: true }).click();
  const paused = await page
    .locator('.home-demo[data-algorithm="K-Means"]')
    .getAttribute("data-position");
  await page.waitForTimeout(150);
  expect(
    await page
      .locator('.home-demo[data-algorithm="K-Means"]')
      .getAttribute("data-position"),
  ).toBe(paused);
  await page.getByLabel("K-Means 데모 재생", { exact: true }).click();
  await page.evaluate(() => {
    const spacer = document.createElement("div");
    spacer.id = "offscreen-test";
    spacer.style.height = "200vh";
    document.body.append(spacer);
    window.scrollTo(0, document.body.scrollHeight);
  });
  await page.waitForFunction(() =>
    [...document.querySelectorAll(".home-demo")].every(
      (n) => n.getAttribute("data-active") === "false",
    ),
  );
  const positions = await page
    .locator(".home-demo")
    .evaluateAll((ns) => ns.map((n) => n.getAttribute("data-position")));
  await page.waitForTimeout(250);
  expect(
    await page
      .locator(".home-demo")
      .evaluateAll((ns) => ns.map((n) => n.getAttribute("data-position"))),
  ).toEqual(positions);
  const stopped = await page.evaluate(
    () => (window as Window & { __audit: Audit }).__audit.terminated,
  );
  for (const a of names) expect(stopped).toContain(a);
  await page.evaluate(() => {
    document.getElementById("offscreen-test")?.remove();
    window.scrollTo(0, 0);
  });
  await page
    .getByRole("button", { name: "Mean Shift 실험실 열기", exact: true })
    .click();
  await expect(page.getByLabel("알고리즘 선택")).toHaveText("Mean Shift");
  await expect(page.locator(".point-count")).toHaveText("36 points");
  await expect(page.locator(".lab-page canvas")).toHaveAttribute(
    "aria-label",
    "Mean Shift 데이터 및 실제 연산 시각화",
  );
});
test("four-item navigation, thumb-zone tabs and dynamic parameters", async ({
  page,
}, info) => {
  await page.goto("");
  const nav = page.getByRole("navigation", { name: "주 메뉴", exact: true });
  const mobile = info.project.name === "mobile";
  await expect(nav.getByRole("button")).toHaveCount(4);
  const box = (await nav.boundingBox())!;
  if (mobile) {
    expect(box.y).toBeGreaterThan(page.viewportSize()!.height - 120);
    for (const tab of await nav.getByRole("button").all())
      expect((await tab.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  } else expect(box.y).toBe(0);
  await nav.getByRole("button", { name: "도감", exact: true }).click();
  await expect(
    nav.getByRole("button", { name: "도감", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await page.goto("#/lab/K-Means");
  await expect(page.locator(".lab-page>.page-heading")).toHaveCount(0);
  await expect(page.locator(".workspace-toolbar")).toBeVisible();
  await expect(page.getByRole("button", { name: /^(일반|고속)$/ })).toHaveCount(
    0,
  );
  await expect(page.getByLabel("재생 속도")).toHaveAttribute("max", "200");
  await chooseAlgorithm(page, "Mean Shift");
  if (info.project.name === "mobile")
    await page.getByLabel("설정 열기").click();
  const panel = page.locator(".workspace-settings");
  await expect(panel.getByText("PARAMETERS")).toHaveCount(0);
  await expect(panel.getByRole("heading")).toHaveCount(0);
  await expect(panel.getByText("관찰 포인트", { exact: true })).toHaveCount(0);
  await openSettings(page);
  await panel.getByLabel("Bandwidth", { exact: true }).fill("0");
  await expect(page.getByRole("alert")).toContainText("Bandwidth");
  await openSettings(page);
  await panel.getByLabel("Bandwidth", { exact: true }).fill("0.2");
  await expect(page.locator(".status")).toHaveText("준비됨");
  await expect(page.locator(".error")).toHaveCount(0);
  if (info.project.name === "mobile")
    await page.getByLabel("설정 닫기").click();
  await page.getByLabel("재생 속도").fill("200");
  await page.getByLabel("마지막으로").click();
  await expect(page.locator(".status")).toHaveText("완료");
});
