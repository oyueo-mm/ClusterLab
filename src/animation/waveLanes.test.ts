import { expect, it } from "vitest";
import { waveLanes } from "./waveLanes";
const whole = { middle: 0.5, height: 1 };
it("gives each cluster a lane and leaves unlabelled series for last", () => {
  const lane = waveLanes([1, -1, 0, -2]);
  expect(lane(0)).toEqual({ middle: 0.5 / 3, height: 1 / 3 });
  expect(lane(1)).toEqual({ middle: 0.5, height: 1 / 3 });
  expect(lane(-1)).toEqual({ middle: 2.5 / 3, height: 1 / 3 });
  expect(lane(-2)).toEqual(lane(-1));
});
it("keeps one drawing without clusters or with too many of them", () => {
  expect(waveLanes([-2, -2])(-2)).toEqual(whole);
  expect(waveLanes(undefined)(0)).toEqual(whole);
  expect(waveLanes([0, 1, 2, 3, 4, 5, 6])(3)).toEqual(whole);
});
