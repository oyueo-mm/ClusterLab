import type { Algorithm } from "../../engine/types";
import type { Lesson } from "./types";
import { coreLessons } from "./core";
import { moreLessons } from "./more";
/** All lessons at once, for scripts and tests. The guide loads them by family. */
export const lessons: Record<Algorithm, Lesson> = {
  ...coreLessons,
  ...moreLessons,
};
