import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
export const prototypesLessons = {} satisfies Record<
  MoreId<"prototypes">,
  Lesson
>;
