import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import type { Algorithm } from "../engine/types";
import { registry } from "../engine/registry";
import { previewInput } from "../animation/previewRuntime";
import { labHref } from "../router";
import { AlgorithmPreview } from "./AlgorithmPreview";
import { DatasetPreview } from "./DatasetPreview";

/** One recommendation per shape: the choice among 57 becomes a choice among six. */
const shapes: {
  shape: string;
  algorithm: Algorithm;
  why: string;
  next: Algorithm;
}[] = [
  {
    shape: "둥글게 모여 있다",
    algorithm: "K-Means",
    why: "덩어리마다 중심을 하나 두고, 가장 가까운 중심으로 점을 보냅니다. 군집 수를 미리 정해야 합니다.",
    next: "PAM",
  },
  {
    shape: "휘거나 길게 이어진다",
    algorithm: "DBSCAN",
    why: "가까운 이웃을 따라 번져 나가므로 모양을 가리지 않습니다. 외딴 점은 노이즈로 남깁니다.",
    next: "OPTICS",
  },
  {
    shape: "빽빽한 곳과 성긴 곳이 섞였다",
    algorithm: "HDBSCAN",
    why: "밀도 기준을 하나로 고정하지 않고 여러 밀도를 훑어, 오래 살아남는 군집을 고릅니다.",
    next: "OPTICS",
  },
  {
    shape: "경계가 겹쳐 흐릿하다",
    algorithm: "Fuzzy C-Means",
    why: "점 하나가 여러 군집에 조금씩 속할 수 있게 둡니다. 어디에 얼마나 가까운지 숫자로 남습니다.",
    next: "GMM",
  },
  {
    shape: "점보다 연결이 중요하다",
    algorithm: "Louvain",
    why: "서로 촘촘히 이어진 노드끼리 묶습니다. 친구 관계나 인용망 같은 네트워크에 씁니다.",
    next: "Leiden",
  },
  {
    shape: "시간에 따라 움직인다",
    algorithm: "K-Shape",
    why: "크기나 시작 시점이 달라도 파형이 닮았으면 같은 군집으로 봅니다.",
    next: "DenStream",
  },
];
function Thumbnail({ algorithm }: { algorithm: Algorithm }) {
  const data = useMemo(() => previewInput(algorithm), [algorithm]);
  return <DatasetPreview data={data} />;
}
export function ShapeFinder() {
  const [selected, setSelected] = useState(0);
  const { algorithm, why, next } = shapes[selected];
  return (
    <section className="finder" aria-labelledby="finder-title">
      <h2 id="finder-title">내 데이터는 어떻게 생겼나요?</h2>
      <div className="finder-body">
        <div
          className="finder-shapes"
          role="radiogroup"
          aria-labelledby="finder-title"
        >
          {shapes.map((entry, i) => (
            <button
              key={entry.shape}
              role="radio"
              aria-checked={i === selected}
              tabIndex={i === selected ? 0 : -1}
              onClick={() => setSelected(i)}
              onKeyDown={(event) => {
                const step = ["ArrowDown", "ArrowRight"].includes(event.key)
                  ? 1
                  : ["ArrowUp", "ArrowLeft"].includes(event.key)
                    ? shapes.length - 1
                    : 0;
                if (!step) return;
                event.preventDefault();
                const index = (i + step) % shapes.length;
                setSelected(index);
                (
                  event.currentTarget.parentElement!.children[
                    index
                  ] as HTMLElement
                ).focus();
              }}
            >
              <span aria-hidden="true">
                <Thumbnail algorithm={entry.algorithm} />
              </span>
              {entry.shape}
            </button>
          ))}
        </div>
        <div className="finder-answer" aria-live="polite">
          <AlgorithmPreview key={algorithm} algorithm={algorithm} />
          <div>
            <h3>
              {algorithm}
              <small>{registry[algorithm].koreanName}</small>
            </h3>
            <p>{why}</p>
            <div className="finder-actions">
              <a className="button primary" href={labHref(algorithm)}>
                {algorithm} 실험하기 <ArrowRight size={18} />
              </a>
              <a className="button" href={labHref(next)}>
                {next}도 볼래요
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
