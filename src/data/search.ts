import { algorithms, type Algorithm } from "../engine/types";
import { registry } from "../engine/registry";
import { algorithmFamilies } from "./algorithmFamilies";
import { algorithmAliases, normalizeSearch } from "./aliases";

const index = algorithms.map((id) => ({
  id,
  names: [id, registry[id].koreanName].map(normalizeSearch),
  text: normalizeSearch(
    `${id} ${registry[id].koreanName} ${algorithmAliases[id] ?? ""} ${algorithmFamilies[id]}`,
  ),
}));
const isSubsequence = (needle: string, text: string) => {
  let at = 0;
  for (const letter of text) if (letter === needle[at]) at++;
  return at === needle.length;
};
/**
 * Accepts names, Korean names, abbreviations and families in any spacing or case.
 * Only when nothing matches does it fall back to skipped letters ("kmns" → K-Means).
 */
export function searchAlgorithms(query: string): Algorithm[] {
  const needle = normalizeSearch(query);
  if (!needle) return [...algorithms];
  const exact = index.filter((entry) => entry.text.includes(needle));
  if (exact.length) {
    const rank = (names: string[]) =>
      names.includes(needle)
        ? 0
        : names.some((name) => name.startsWith(needle))
          ? 1
          : names.some((name) => name.includes(needle))
            ? 2
            : 3;
    return exact.sort((a, b) => rank(a.names) - rank(b.names)).map((e) => e.id);
  }
  return needle.length < 3
    ? []
    : index
        .filter((entry) => entry.names.some((n) => isSubsequence(needle, n)))
        .map((entry) => entry.id);
}
