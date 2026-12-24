import type { Dataset } from "../engine/dataset";
import type { Algorithm } from "../engine/types";
import { structuredAlgorithms, supportsDataset } from "../engine/registry";
import { readDatasetState, writeDatasetState } from "./storage";

/**
 * The last data a person drew, edited or imported. Choosing another algorithm shows
 * that algorithm's recommended data, so this copy is what brings their own data back.
 */
let own: Dataset | undefined;
let shown = false;
let restoring: Promise<void> | undefined;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());

export const ownData = () => own;
/** Whether the lab currently runs on that data. */
export const ownDataShown = () => shown;
export function subscribeOwnData(listener: () => void) {
  listeners.add(listener);
  restoring ??= readDatasetState<Dataset>("own-v1")
    .then((saved) => {
      if (saved && !own) {
        own = saved;
        changed();
      }
    })
    .catch(() => undefined);
  return () => {
    listeners.delete(listener);
  };
}
export function rememberOwnData(data: Dataset) {
  own = data;
  shown = true;
  changed();
  void writeDatasetState("own-v1", data).catch(() => undefined);
}
export function showOwnData(value: boolean) {
  if (shown === value) return;
  shown = value;
  changed();
}
const planar = (data: Dataset) =>
  data.kind === "numeric" && data.values.every((row) => row.length === 2);
/** Labs that take points on a plane cannot read any other kind of record. */
export const canRunOn = (algorithm: Algorithm, data: Dataset) =>
  structuredAlgorithms.some((id) => id === algorithm)
    ? supportsDataset(algorithm, data.kind)
    : planar(data);
/** The recommendation is exactly these points, with no hidden columns. */
export const isPlanar = planar;
