import type { Lesson } from "../types";
import type { MoreId } from "../../../engine/more/ids";
export const recordsLessons = {} satisfies Record<MoreId<"records">, Lesson>;
