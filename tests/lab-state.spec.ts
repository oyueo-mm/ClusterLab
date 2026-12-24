import { openData, ready } from "./workspace-helpers";
import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("legacy saved original data migrates without being replaced by a recommendation", async ({
  page,
}) => {
  await page.goto("");
  const source = {
    kind: "numeric",
    values: [
      [0, 0, 0],
      [0, 0, 0.2],
      [0, 0, 4],
      [0, 0, 4.2],
    ],
  };
  await page.evaluate(
    (value) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("clusterlab-labs", 1);
        request.onupgradeneeded = () => {
          if (!request.result.objectStoreNames.contains("datasets"))
            request.result.createObjectStore("datasets");
        };
        request.onsuccess = () => {
          const db = request.result,
            tx = db.transaction("datasets", "readwrite");
          tx.objectStore("datasets").put(value, "structured-v1");
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    source,
  );
  await page.goto("#/lab/X-Means");
  const lab = page.locator(".structured-page");
  await expect
    .poll(
      async () =>
        JSON.parse(
          await lab
            .getByLabel("원본 데이터 JSON", { exact: true })
            .inputValue(),
        ).data,
    )
    .toEqual(source);
  await page.reload();
  await expect
    .poll(
      async () =>
        JSON.parse(
          await lab
            .getByLabel("원본 데이터 JSON", { exact: true })
            .inputValue(),
        ).data,
    )
    .toEqual(source);
});
test("user points restore from IndexedDB even when preference storage is blocked", async ({
  page,
}) => {
  await page.addInitScript(() => {
    for (const name of ["getItem", "setItem"])
      Object.defineProperty(Storage.prototype, name, {
        value() {
          throw new DOMException("Blocked preferences", "SecurityError");
        },
      });
  });
  await page.goto("#/lab/K-Means");
  await ready(page);
  await page.locator('input[type="file"]').setInputFiles({
    name: "owned.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("x,y\n0.1,0.2\n0.3,0.4\n0.7,0.8\n0.8,0.9"),
  });
  await expect(page.locator(".point-count")).toHaveText("4 points");
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<string>((resolve) => {
            const open = indexedDB.open("clusterlab-labs", 1);
            open.onsuccess = () => {
              const db = open.result;
              const get = db
                .transaction("datasets")
                .objectStore("datasets")
                .get("points-v1");
              get.onsuccess = () => {
                resolve(
                  get.result?.points.length === 4 ? get.result.ownership : "",
                );
                db.close();
              };
            };
          }),
      ),
    )
    .toBe("user");
  await page.reload();
  await expect(page.locator(".point-count")).toHaveText("4 points");
});
test("every algorithm opens on its recommended data and own points come back in one press", async ({
  page,
}) => {
  await page.goto("");
  await page.getByRole("button", { name: "도감 보기", exact: true }).click();
  await page.getByLabel("알고리즘 검색", { exact: true }).fill("DBSCAN");
  await page
    .locator(".catalog-grid article")
    .filter({ has: page.getByText("DBSCAN", { exact: true }) })
    .getByRole("link")
    .click();
  await expect(page.getByLabel("실험 프리셋", { exact: true })).toHaveValue(
    "moons",
  );
  await ready(page);
  await page.locator('input[type="file"]').setInputFiles({
    name: "owned.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("x,y\n0.1,0.2\n0.3,0.4\n0.7,0.8\n0.8,0.9"),
  });
  await expect(page.locator(".point-count")).toHaveText("4 points");
  await page.goto("#/catalog?q=GMM");
  await page
    .locator(".catalog-grid article")
    .filter({ has: page.getByText("GMM", { exact: true }) })
    .getByRole("link")
    .click();
  await expect(page.getByLabel("실험 프리셋", { exact: true })).toHaveValue(
    "anisotropic",
  );
  await expect(page.locator(".point-count")).not.toHaveText("4 points");
  await page.getByRole("button", { name: "내 데이터로 보기" }).first().click();
  await expect(page.locator(".point-count")).toHaveText("4 points");
  // The browser store is written shortly after the last change.
  await page.waitForTimeout(1000);
  await page.reload();
  await expect(page.locator(".point-count")).toHaveText("4 points");
});
test("native data follows each algorithm even after a dataset was applied by hand", async ({
  page,
}) => {
  const lab = page.locator(".structured-page"),
    json = lab.getByLabel("원본 데이터 JSON", { exact: true }),
    kind = async () => JSON.parse(await json.inputValue()).data.kind;
  await page.goto("#/lab/Louvain");
  await ready(lab);
  await openData(lab);
  await lab
    .getByRole("button", { name: "이 데이터셋 적용", exact: true })
    .click();
  await expect.poll(kind).toBe("graph");
  await page.goto("#/lab/Bimax");
  await expect.poll(kind).toBe("matrix");
  await ready(lab);
  await expect(lab.getByRole("alert")).toHaveCount(0);
  await page.goto("#/lab/K-Modes");
  await expect.poll(kind).toBe("categorical");
  await ready(lab);
});
test("imported records return after a recommendation replaced them, also after a reload", async ({
  page,
}) => {
  const lab = page.locator(".structured-page"),
    json = lab.getByLabel("원본 데이터 JSON", { exact: true }),
    values = async () => JSON.parse(await json.inputValue()).data.values;
  const mine = [
    [0, 0, 0],
    [0, 0, 0.2],
    [0, 0, 4],
    [0, 0, 4.2],
  ];
  await page.goto("#/lab/X-Means");
  await ready(lab);
  await openData(lab);
  await json.fill(
    JSON.stringify({
      ...JSON.parse(await json.inputValue()),
      data: { kind: "numeric", values: mine },
    }),
  );
  await lab.getByRole("button", { name: "데이터 적용", exact: true }).click();
  await expect.poll(values).toEqual(mine);
  await page.goto("#/lab/Bimax");
  await expect(
    page.getByRole("button", { name: "내 데이터로 보기" }),
  ).toHaveCount(0);
  await page.goto("#/lab/G-Means");
  await expect.poll(values).not.toEqual(mine);
  await page.reload();
  await ready(lab);
  expect(await values()).not.toEqual(mine);
  await openData(lab);
  await lab.getByRole("button", { name: "내 데이터로 보기" }).click();
  await expect.poll(values).toEqual(mine);
});
test("an alternate recommendation keeps its seed when regenerated", async ({
  page,
}) => {
  await page.goto("#/lab/K-Means");
  const lab = page.locator(".lab-page"),
    narrow = (page.viewportSize()?.width ?? 1440) <= 800;
  await ready(lab);
  const open = async () => {
    if (narrow) await lab.getByLabel("설정 열기", { exact: true }).click();
    await openData(lab);
  };
  await open();
  await lab.getByLabel("추천 데이터셋", { exact: true }).selectOption("2");
  await lab
    .getByRole("button", { name: "이 데이터셋 적용", exact: true })
    .click();
  const exported = async () => {
    const save = lab.getByRole("button", { name: "JSON", exact: true });
    if (!(await save.isVisible()))
      await lab.getByText("파일로 주고받기", { exact: true }).click();
    const pending = page.waitForEvent("download");
    await save.click();
    const file = await pending;
    return JSON.parse(await readFile((await file.path())!, "utf8"));
  };
  const before = await exported();
  if (narrow) await lab.getByLabel("데이터 패널 닫기", { exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<string>((resolve) => {
            const request = indexedDB.open("clusterlab-labs", 1);
            request.onsuccess = () => {
              const db = request.result;
              const get = db
                .transaction("datasets")
                .objectStore("datasets")
                .get("points-v1");
              get.onsuccess = () => {
                resolve(get.result?.preset ?? "");
                db.close();
              };
            };
          }),
      ),
    )
    .toBe("blobs-alternate");
  await page.reload();
  await ready(lab);
  await openData(lab);
  await lab.getByLabel("데이터 재생성", { exact: true }).click();
  await open();
  expect(await exported()).toEqual(before);
  await expect(
    lab.getByLabel("실험 프리셋").locator("option:checked"),
  ).toContainText("다른 표본");
});
test("edited data, undo/redo and IndexedDB restoration survive algorithm navigation", async ({
  page,
}) => {
  await page.goto("#/lab/K-Means");
  await ready(page);
  const original = await page.locator(".point-count").textContent();
  await page.locator('input[type="file"]').setInputFiles({
    name: "custom.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "x,y,label\n0.1,0.2,0\n0.3,0.4,0\n0.7,0.8,1\n0.8,0.9,1",
    ),
  });
  await expect(page.locator(".point-count")).toHaveText("4 points");
  await openData(page);
  await page.getByLabel("실험실 실행 취소", { exact: true }).click();
  await expect(page.locator(".point-count")).toHaveText(original!);
  await openData(page);
  await page.getByLabel("실험실 다시 실행", { exact: true }).click();
  await expect(page.locator(".point-count")).toHaveText("4 points");
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<number>((resolve) => {
            const open = indexedDB.open("clusterlab-labs", 1);
            open.onsuccess = () => {
              const db = open.result;
              const get = db
                .transaction("datasets")
                .objectStore("datasets")
                .get("points-v1");
              get.onsuccess = () => {
                resolve(get.result?.points.length ?? 0);
                db.close();
              };
            };
          }),
      ),
    )
    .toBe(4);
  await page.reload();
  await expect(page.locator(".point-count")).toHaveText("4 points");
  await page.goto("#/lab/DBSCAN");
  await expect(page.locator(".point-count")).not.toHaveText("4 points");
  await page.goto("#/lab/Spectral%20Clustering");
  await expect(
    page
      .locator(".structured-page")
      .getByLabel("알고리즘 선택", { exact: true }),
  ).toContainText("Spectral Clustering");
  await openData(page.locator(".structured-page"));
  await page
    .locator(".structured-page")
    .getByRole("button", { name: "내 데이터로 보기" })
    .click();
  await expect
    .poll(() =>
      page
        .locator(".structured-page")
        .getByLabel("원본 데이터 JSON", { exact: true })
        .inputValue(),
    )
    .toContain("0.9");
  const raw = JSON.parse(
    await page
      .locator(".structured-page")
      .getByLabel("원본 데이터 JSON", { exact: true })
      .inputValue(),
  );
  expect(raw.data.values).toEqual([
    [0.1, 0.2],
    [0.3, 0.4],
    [0.7, 0.8],
    [0.8, 0.9],
  ]);
});
test("native comparison uses shared graph input with independent real results", async ({
  page,
}) => {
  await page.goto("#/compare");
  await page.getByLabel("추천 비교 조합").selectOption("5");
  await expect(page.locator(".compare-card")).toHaveCount(3);
  for (const card of await page.locator(".compare-card").all()) {
    await expect(card.getByLabel("재생", { exact: true })).toBeEnabled();
    await card.getByLabel("마지막으로", { exact: true }).click();
    expect(
      Number(await card.getByLabel("타임라인", { exact: true }).inputValue()),
    ).toBeGreaterThan(0);
  }
  await page.getByLabel("비교 원본 데이터셋").selectOption("categorical-base");
  await expect(page.getByRole("alert")).toHaveCount(3);
  await expect(
    page
      .getByLabel("원본 비교 알고리즘")
      .first()
      .getByRole("option", { name: "K-Means · 입력 불일치", exact: true }),
  ).toBeDisabled();
});
