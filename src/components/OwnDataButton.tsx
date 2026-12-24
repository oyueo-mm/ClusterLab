import { useSyncExternalStore } from "react";
import type { Algorithm } from "../engine/types";
import { canRunOn, ownData, subscribeOwnData } from "../lab/ownData";

/** Brings back the data a person drew or imported after a recommendation replaced it. */
export function OwnDataButton({
  algorithm,
  shown,
  onUse,
}: {
  algorithm: Algorithm;
  shown: boolean;
  onUse?: () => void;
}) {
  const data = useSyncExternalStore(subscribeOwnData, ownData);
  if (!data || shown || !canRunOn(algorithm, data)) return null;
  return (
    <button className="own-data" onClick={onUse}>
      내 데이터로 보기
    </button>
  );
}
