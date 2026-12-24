import { test, expect } from "@playwright/test";

test("home introduces itself, then shows all four live answers side by side", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "chromium",
    "Explicit viewport matrix covers desktop and mobile sizes.",
  );
  await page.goto("");
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1920, 1440, 1101, 1100, 801, 800, 390, 320])
    for (const height of [600, 1080]) {
      await page.setViewportSize({ width, height });
      await expect(async () => {
        const layout = await page.evaluate(() => {
          const box = (selector: string) =>
            document.querySelector(selector)!.getBoundingClientRect();
          const copy = box(".hero-copy"),
            range = document.createRange();
          range.selectNodeContents(document.querySelector(".hero h1")!);
          const cards = [...document.querySelectorAll(".home-demo")].map((n) =>
            n.getBoundingClientRect(),
          );
          return {
            titleFits: range.getBoundingClientRect().right <= copy.right + 1,
            stacked: box(".home-cycle").top >= copy.bottom - 1,
            buttonsFit: [
              ...document.querySelectorAll(".hero-actions button"),
            ].every(
              (n) =>
                n.scrollWidth <= n.clientWidth &&
                n.getBoundingClientRect().height >= 44 &&
                n.getBoundingClientRect().right <= copy.right + 1,
            ),
            noOverflow: document.documentElement.scrollWidth <= innerWidth,
            columns: cards.filter((c) => Math.abs(c.top - cards[0].top) < 1)
              .length,
          };
        });
        expect(layout, `${width}x${height}`).toEqual({
          titleFits: true,
          stacked: true,
          buttonsFit: true,
          noOverflow: true,
          columns: width > 1100 ? 4 : 2,
        });
      }).toPass({ timeout: 3000 });
    }
  await page
    .getByRole("button", { name: "시뮬레이션 시작", exact: true })
    .click();
  await expect(page.getByLabel("알고리즘 선택")).toBeVisible();
});
