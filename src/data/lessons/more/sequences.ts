import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
export const sequencesLessons = {} satisfies Record<
  MoreId<"sequences">,
  Lesson
>;
