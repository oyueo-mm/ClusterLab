import { test, expect } from "@playwright/test";
import { homeRounds } from "../src/data/homeRounds";
import { field, palette } from "../src/animation/renderer";
test("one bundled typeface, one filled action and colour reserved for clusters", async ({
  page,
}, info) => {
  await page.goto("");
  await page.evaluate(() => document.fonts.ready);
  const result = await page.evaluate(() => {
    const filled = [...document.querySelectorAll(".hero button")].filter(
      (n) => getComputedStyle(n).backgroundColor === "rgb(20, 23, 31)",
    );
    const channels = (value: string) =>
      value.match(/\d+/g)!.slice(0, 3).map(Number);
    const chrome = [
      ...document.querySelectorAll(".topbar, .hero h1, .hero p, .hero button"),
    ].flatMap((n) => {
      const style = getComputedStyle(n);
      return [style.color, style.backgroundColor].map(channels);
    });
    return {
      loaded: document.fonts.check("880 80px Pretendard", "같은 점"),
      filled: filled.map((n) => n.textContent!.trim()),
      // Ink and paper only: no interface colour carries a visible hue.
      spread: Math.max(
        ...chrome.map((rgb) => Math.max(...rgb) - Math.min(...rgb)),
      ),
      overflow: document.documentElement.scrollWidth > innerWidth,
    };
  });
  expect(result.loaded).toBe(true);
  expect(result.filled).toEqual(["도감 보기"]);
  expect(result.spread).toBeLessThan(30);
  expect(result.overflow).toBe(false);
  // Every cluster colour keeps 3:1 against the plotting sheet.
  const luminance = (hex: string) =>
    [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  for (const colour of palette)
    expect(
      (luminance(field.ground) + 0.05) / (luminance(colour) + 0.05),
    ).toBeGreaterThanOrEqual(3);
  await page.screenshot({
    path: `test-results/design-${info.project.name}.png`,
    fullPage: true,
  });
});
test("font failure uses fallbacks without clipping or disabling navigation", async ({
  page,
}) => {
  await page.route("**/fonts/*", (route) => route.abort());
  await page.goto("");
  await expect(
    page.getByRole("heading", { name: "군집화 알고리즘 도감", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "시뮬레이션 시작" }).click();
  await expect(page.getByLabel("알고리즘 선택")).toBeVisible();
  await expect(page.getByLabel("재생", { exact: true })).toBeEnabled();
});
test(
  "automatic cycle holds real final results, changes every preset/combination and wraps after exposing all 13",
  { tag: "@cycle" },
  async ({ page }, info) => {
    test.skip(
      info.project.name === "mobile",
      "Full cycle uses a desktop viewport with all four cards fully visible; mobile lifecycle/layout is covered separately.",
    );
    test.setTimeout(240000);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.addInitScript(() => {
      const original = Worker.prototype.postMessage;
      Object.defineProperty(Worker.prototype, "postMessage", {
        value: function (this: Worker, message: { id: number }) {
          const handler = this.onmessage;
          setTimeout(
            () =>
              handler?.call(this, {
                data: { id: message.id, error: "STALE_REPLY_TEST" },
              } as MessageEvent),
            16000,
          );
          return original.call(this, message);
        },
      });
    });
    await page.goto("");
    const seen = new Set<string>();
    const seenPresets = new Set<string>();
    for (let i = 0; i < homeRounds.length; i++) {
      const section = page.locator(".home-cycle");
      await expect(section).toHaveAttribute("data-round", String(i), {
        timeout: 25000,
      });
      await page.waitForFunction(
        () =>
          document.querySelector(".home-cycle")?.getAttribute("data-phase") ===
          "playing",
      );
      const names = await page
        .locator(".home-demo")
        .evaluateAll((ns) => ns.map((n) => n.getAttribute("data-algorithm")!));
      expect(names).toEqual([...homeRounds[i].algorithms]);
      names.forEach((n) => seen.add(n));
      const preset = await page
        .locator(".round-meta>span")
        .first()
        .textContent();
      expect(seenPresets.has(preset!)).toBe(false);
      seenPresets.add(preset!);
      await page.waitForFunction(
        () =>
          [...document.querySelectorAll(".home-demo")].some(
            (n) => n.getAttribute("data-status") === "complete",
          ),
        null,
        { timeout: 20000 },
      );
      const early = await page
        .locator(".home-demo[data-status=complete]")
        .first()
        .getAttribute("data-algorithm");
      const held = await page
        .locator(`.home-demo[data-algorithm="${early}"]`)
        .getAttribute("data-position");
      await page.waitForTimeout(120);
      expect(
        await page
          .locator(`.home-demo[data-algorithm="${early}"]`)
          .getAttribute("data-position"),
      ).toBe(held);
      await page.waitForFunction(
        () =>
          document.querySelector(".home-cycle")?.getAttribute("data-phase") ===
          "holding",
        null,
        { timeout: 20000 },
      );
      const completed = await page.locator(".home-demo").evaluateAll((ns) =>
        ns.map((n) => ({
          position: Number(n.getAttribute("data-position")),
          events: Number(n.getAttribute("data-events")),
          status: n.getAttribute("data-status"),
        })),
      );
      expect(
        completed.every(
          (c) => c.status === "complete" && c.position === c.events,
        ),
      ).toBe(true);
      await page.waitForTimeout(300);
      await expect(section).toHaveAttribute("data-round", String(i));
      if (i === 0) {
        await page.evaluate(() => {
          Object.defineProperty(document, "hidden", {
            configurable: true,
            value: true,
          });
          document.dispatchEvent(new Event("visibilitychange"));
        });
        const generation = await section.getAttribute("data-generation");
        await page.waitForTimeout(1300);
        await expect(section).toHaveAttribute("data-generation", generation!);
        await page.evaluate(() => {
          delete (document as unknown as { hidden?: boolean }).hidden;
          document.dispatchEvent(new Event("visibilitychange"));
        });
      }
      await expect(section).toHaveAttribute(
        "data-round",
        String((i + 1) % homeRounds.length),
        { timeout: 10000 },
      );
    }
    expect(seen.size).toBe(13);
    await expect(page.getByText("STALE_REPLY_TEST")).toHaveCount(0);
  },
);
test(
  "labeled and categorical home cards transfer the exact original records into the lab",
  { tag: "@cycle" },
  async ({ page }, info) => {
    test.skip(
      info.project.name === "mobile",
      "Full round progression is checked on desktop; mobile selection is checked by the existing lifecycle test.",
    );
    test.setTimeout(110000);
    await page.setViewportSize({ width: 1440, height: 1000 });
    const datasets = new Map<string, unknown>();
    await page.exposeFunction(
      "recordDataset",
      (algorithm: string, points: unknown) => {
        datasets.set(algorithm, points);
      },
    );
    await page.addInitScript(() => {
      const original = Worker.prototype.postMessage;
      Object.defineProperty(Worker.prototype, "postMessage", {
        value: function (
          this: Worker,
          message: { algorithm: string; points: unknown },
        ) {
          (
            window as unknown as {
              recordDataset: (a: string, p: unknown) => void;
            }
          ).recordDataset(message.algorithm, message.points);
          return original.call(this, message);
        },
      });
    });
    await page.goto("");
    await page.waitForFunction(
      () =>
        document.querySelector(".home-cycle")?.getAttribute("data-round") ===
        "3",
      null,
      { timeout: 60000 },
    );
    await page
      .getByRole("button", { name: "LVQ 실험실 열기", exact: true })
      .click();
    await expect(page.getByLabel("알고리즘 선택")).toHaveText("LVQ");
    const expected = datasets.get("LVQ") as { label?: number }[];
    expect(expected.every((p) => p.label !== undefined)).toBe(true);
    // Preserve the exact data through the existing JSON export path, without reseeding.
    await page.goto("#data");
    const file = page.waitForEvent("download");
    await page.getByRole("button", { name: "JSON", exact: true }).click();
    const download = await file;
    const stream = (await download.createReadStream())!;
    let text = "";
    for await (const chunk of stream) text += chunk.toString();
    expect(JSON.parse(text).points).toEqual(expected);
    await page.goto("");
    await page.waitForFunction(
      () =>
        document.querySelector(".home-cycle")?.getAttribute("data-round") ===
        "4",
      null,
      { timeout: 70000 },
    );
    const categorical = datasets.get("ROCK") as { features?: string[] }[];
    expect(categorical.every((p) => p.features?.length)).toBe(true);
    await page
      .getByRole("button", { name: "ROCK 실험실 열기", exact: true })
      .click();
    await expect(page.getByLabel("알고리즘 선택")).toHaveText("ROCK");
    await expect(page.locator(".status")).toHaveText("준비됨");
    await page.goto("#data");
    const next = page.waitForEvent("download");
    await page.getByRole("button", { name: "JSON", exact: true }).click();
    const result = await next;
    const content = (await result.createReadStream())!;
    let json = "";
    for await (const chunk of content) json += chunk.toString();
    expect(JSON.parse(json).points).toEqual(categorical);
  },
);
