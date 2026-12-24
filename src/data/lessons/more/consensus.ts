import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
export const consensusLessons = {} satisfies Record<
  MoreId<"consensus">,
  Lesson
>;
