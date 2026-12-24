import { test, expect } from "@playwright/test";

const mobileWidth = (width?: number) => (width ?? 1440) <= 800;

test("search accepts abbreviations, Korean and skipped letters, then opens the lab", async ({
  page,
}) => {
  await page.goto("");
  await page.locator(".search-trigger").click();
  const input = page.getByRole("combobox", { name: "전체 알고리즘 검색" }),
    options = page.getByRole("listbox", { name: "검색 결과" });
  await expect(options.getByRole("option")).toHaveCount(6);
  for (const [query, name] of [
    ["미니 배치", "Mini-Batch K-Means"],
    ["fcm", "Fuzzy C-Means"],
    ["kmns", "K-Means"],
  ]) {
    await input.fill(query);
    await expect(options.getByRole("option").first()).toContainText(name);
  }
  await input.fill("zzzz");
  await expect(options.getByRole("option")).toHaveCount(0);
  await input.fill("dbscan");
  await input.press("ArrowDown");
  await input.press("ArrowUp");
  await input.press("Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByLabel("알고리즘 선택", { exact: true })).toHaveText(
    "DBSCAN",
  );
});
test("slash opens search but never steals typing, and Escape closes it", async ({
  page,
}) => {
  await page.goto("#/catalog");
  const search = page.getByLabel("알고리즘 검색", { exact: true });
  await search.focus();
  await page.keyboard.press("/");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(search).toHaveValue("/");
  await search.blur();
  await page.keyboard.press("/");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
test("finder answers one question with one computed recommendation", async ({
  page,
}) => {
  await page.goto("");
  const answer = page.locator(".finder-answer");
  await page.getByRole("radio", { name: "점보다 연결이 중요하다" }).click();
  await expect(answer.getByRole("heading")).toContainText("Louvain");
  await expect(answer.locator(".algorithm-preview")).toHaveAttribute(
    "data-preview-status",
    "computed",
  );
  await page.keyboard.press("ArrowDown");
  await expect(answer.getByRole("heading")).toContainText("K-Shape");
  await answer.getByRole("link", { name: "K-Shape 시뮬레이션" }).click();
  await expect(page.getByLabel("알고리즘 선택", { exact: true })).toHaveText(
    "K-Shape",
  );
});
test("media keys drive playback; the end reports the result and keeps the same points", async ({
  page,
}) => {
  await page.goto("#/lab/K-Means");
  const lab = page.locator(".lab-page"),
    timeline = lab.getByLabel("타임라인", { exact: true });
  await expect(lab.getByLabel("재생", { exact: true })).toBeEnabled();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(timeline).toHaveValue("2");
  await page.keyboard.press("ArrowLeft");
  await expect(timeline).toHaveValue("1");
  await page.keyboard.press("Space");
  await expect(lab.getByLabel("일시정지", { exact: true })).toBeVisible();
  await page.keyboard.press("Space");
  await expect(lab.locator(".run-result")).toHaveCount(0);
  const stage = (await lab.locator("canvas").boundingBox())!.height;
  await lab.getByLabel("마지막으로", { exact: true }).click();
  const result = lab.getByRole("group", { name: "실험 결과" });
  await expect(result).toContainText("군집 3개를 찾았어요");
  if (!mobileWidth(page.viewportSize()?.width))
    expect((await lab.locator("canvas").boundingBox())!.height).toBe(stage);
  const count = await lab.locator(".point-count").textContent();
  await result.getByRole("button", { name: "PAM도 해보기" }).click();
  await expect(lab.getByLabel("알고리즘 선택", { exact: true })).toHaveText(
    "PAM",
  );
  await expect(lab.locator(".point-count")).toHaveText(count!);
  await expect(lab.getByLabel("재생", { exact: true })).toBeEnabled({
    timeout: 20000,
  });
  await lab.getByLabel("마지막으로", { exact: true }).click();
  await result.getByRole("button", { name: "결과 분석" }).click();
  await expect(
    lab.getByRole("tab", { name: "분석", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
});
test("share copies the address of the simulation on screen", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "chromium",
    "Phones use the system share sheet.",
  );
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("#/lab/DBSCAN");
  await page.getByRole("button", { name: "공유", exact: true }).click();
  await expect(page.locator(".toast")).toContainText("링크를 복사했습니다");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(
    /#\/lab\/DBSCAN$/,
  );
});
