import { ChartNoAxesCombined, RotateCcw } from "lucide-react";
import { clusterCount, type Algorithm, type State } from "../engine/types";
import { isPrototypeAlgorithm } from "../engine/types";
import { registry } from "../engine/registry";

/** Shown once playback reaches the end: what came out, and one obvious next move. */
export function RunResult({
  algorithm,
  state,
  steps,
  suggestion,
  onSuggestion,
  onAnalyze,
  onReplay,
}: {
  algorithm: Algorithm;
  state: State;
  steps: number;
  suggestion?: Algorithm;
  onSuggestion?: (algorithm: Algorithm) => void;
  onAnalyze: () => void;
  onReplay: () => void;
}) {
  const found =
      state.analysis?.kind === "biclustering"
        ? state.analysis.biclusters.length
        : clusterCount(state),
    left = state.labels.filter((label) => label === -1).length;
  return (
    <div className="run-result" role="group" aria-label="실험 결과">
      <p>
        <b>
          {isPrototypeAlgorithm(algorithm)
            ? `대표 ${found}개로 요약했어요`
            : found
              ? `군집 ${found}개를 찾았어요`
              : "묶을 만한 군집이 없었어요"}
        </b>
        <span>
          {steps.toLocaleString()}단계
          {left > 0 && `, ${registry[algorithm].unassignedLabel} ${left}개`}
        </span>
      </p>
      <div>
        {suggestion && (
          <button
            className="primary"
            title="지금 데이터를 그대로 두고 알고리즘만 바꿉니다"
            onClick={() => onSuggestion?.(suggestion)}
          >
            {suggestion}도 해보기
          </button>
        )}
        <button onClick={onAnalyze}>
          <ChartNoAxesCombined size={16} aria-hidden="true" />
          결과 분석
        </button>
        <button onClick={onReplay}>
          <RotateCcw size={16} aria-hidden="true" />
          다시 보기
        </button>
      </div>
    </div>
  );
}
