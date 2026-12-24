import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
export const communityLessons = {} satisfies Record<
  MoreId<"community">,
  Lesson
>;
