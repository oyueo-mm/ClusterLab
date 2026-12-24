import { expect, it } from "vitest";
import { emptyState, type State } from "../engine/types";
import { between, latentPlace, learnsSpace } from "./latent";

const state = (embedding?: number[][], embeddingCenters?: number[][]) =>
  ({
    ...emptyState(embedding?.length ?? 2),
    analysis: { kind: "steps", phase: "x", embedding, embeddingCenters },
  }) as State;

it("scales the recorded coordinates evenly and keeps centers in the same frame", () => {
  const place = latentPlace(
    state(
      [
        [-3, 10],
        [1, 12],
      ],
      [[-1, 11]],
    ),
  )!;
  expect(place.points[0].x).toBeCloseTo(0.1);
  expect(place.points[1].x).toBeCloseTo(0.9);
  expect(place.points[0].y).toBeCloseTo(0.3);
  expect(place.points[1].y).toBeCloseTo(0.7);
  expect(place.centers[0].x).toBeCloseTo(0.5);
  expect(place.centers[0].y).toBeCloseTo(0.5);
});
it("has nothing to show before a step records a latent space", () => {
  expect(latentPlace(state())).toBeNull();
  expect(learnsSpace("DEC")).toBe(true);
  expect(learnsSpace("K-Means")).toBe(false);
});
it("moves points in a straight line between two steps", () => {
  expect(between([{ x: 0, y: 1 }], [{ x: 1, y: 0 }], 0.25)).toEqual([
    { x: 0.25, y: 0.75 },
  ]);
});
