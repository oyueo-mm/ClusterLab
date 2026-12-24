import { expect, test, type Page } from "@playwright/test";
import { homeRounds } from "../src/data/homeRounds";
import { openSettings } from "./workspace-helpers";

const lab = (page: Page) =>
  page.locator(".lab-page:visible, .structured-page:visible");
const timeline = (page: Page) =>
  lab(page).getByLabel("타임라인", { exact: true });
const position = async (page: Page) =>
  Number(await timeline(page).inputValue());

test("a lab opened from its card plays by itself; a shared link waits", async ({
  page,
}) => {
  await page.goto("#/catalog?q=Mini-Batch");
  await page.getByRole("link", { name: "Mini-Batch K-Means" }).click();
  await expect.poll(() => position(page)).toBeGreaterThan(0.5);
  await page.goto("#/lab/Louvain");
  await page.reload();
  await expect(lab(page).getByLabel("재생", { exact: true })).toBeEnabled();
  await page.waitForTimeout(400);
  expect(await position(page)).toBe(0);
});

test("changing a parameter at the end answers with the new result", async ({
  page,
}) => {
  await page.goto("#/lab/K-Means");
  await expect(lab(page).getByLabel("재생", { exact: true })).toBeEnabled();
  await lab(page).getByLabel("마지막으로", { exact: true }).click();
  await openSettings(lab(page));
  const k = lab(page)
    .locator('.workspace-settings input[type="number"]')
    .first();
  for (const value of ["5", "2"]) {
    await k.fill(value);
    await k.press("Tab");
    await expect(lab(page).locator(".run-result")).toContainText(
      `군집 ${value}개`,
    );
  }
});

test("dots drawn on an empty canvas are clustered straight away", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("#/lab/DBSCAN");
  await expect(lab(page).getByLabel("재생", { exact: true })).toBeEnabled();
  await lab(page).getByRole("button", { name: "점 찍기" }).click();
  await lab(page).getByRole("button", { name: "모두 지우기" }).click();
  await expect(lab(page).locator(".point-count")).toHaveText("0 points");
  await expect(lab(page).getByRole("alert")).toHaveCount(0);
  const box = (await lab(page).locator("canvas").first().boundingBox())!;
  const scribble = async (cx: number) => {
    const y = box.y + box.height * 0.45;
    await page.mouse.move(cx, y);
    await page.mouse.down();
    for (let i = 0; i < 50; i++)
      await page.mouse.move(cx + 14 * Math.cos(i), y + 14 * Math.sin(i * 1.3));
    await page.mouse.up();
  };
  await scribble(box.x + box.width * 0.3);
  await expect(lab(page).locator(".run-result")).toContainText("군집 1개");
  await scribble(box.x + box.width * 0.65);
  await expect(lab(page).locator(".run-result")).toContainText("군집 2개");
  await page.keyboard.press("Escape");
  await expect(
    lab(page).getByRole("button", { name: "점 찍기" }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("phase chips jump through the recorded loop, and the pager turns pages", async ({
  page,
}, info) => {
  await page.goto("#/lab/DBSCAN");
  await expect(lab(page).getByLabel("재생", { exact: true })).toBeEnabled();
  const phases = lab(page).getByRole("group", { name: "연산 단계" });
  await phases.getByRole("button", { name: "핵심점" }).click();
  const first = await position(page);
  expect(first).toBeGreaterThan(0);
  await expect(phases.locator("[aria-current]")).toHaveText("핵심점");
  await phases.getByRole("button", { name: "핵심점" }).click();
  expect(await position(page)).toBeGreaterThan(first);
  if (info.project.name === "mobile") return;
  await lab(page)
    .getByLabel(/^다음 알고리즘/)
    .click();
  await expect(
    lab(page).getByLabel("알고리즘 선택", { exact: true }),
  ).not.toHaveText("DBSCAN");
  await lab(page)
    .getByLabel(/^이전 알고리즘/)
    .click();
  await expect(
    lab(page).getByLabel("알고리즘 선택", { exact: true }),
  ).toHaveText("DBSCAN");
});

test("the home demos switch to the data shape a visitor picks", async ({
  page,
}) => {
  await page.goto("");
  const shapes = page.getByRole("group", { name: "데이터 모양" });
  await expect(shapes.getByRole("button")).toHaveCount(homeRounds.length);
  await shapes.getByRole("button").nth(6).click();
  await expect(page.locator(".home-cycle")).toHaveAttribute("data-round", "6");
  await expect(page.locator(".home-demo").first()).toHaveAttribute(
    "data-algorithm",
    homeRounds[6].algorithms[0],
  );
  await expect(page.locator(".home-demo").first()).toHaveAttribute(
    "data-status",
    /ready|complete/,
  );
});

test("a deep method plays in its learned space and can show the given columns", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("#/lab/DEC");
  await expect(lab(page).getByLabel("재생", { exact: true })).toBeEnabled();
  await lab(page).getByLabel("마지막으로", { exact: true }).click();
  const canvas = lab(page).locator("canvas").first();
  const picture = () =>
    canvas.evaluate((c) => (c as HTMLCanvasElement).toDataURL());
  await expect(
    lab(page).getByRole("button", { name: "잠재 공간" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(800);
  const learned = await picture();
  await lab(page).getByRole("button", { name: "원본", exact: true }).click();
  await expect.poll(picture).not.toBe(learned);
  expect(errors).toEqual([]);
});
