import { useEffect, useRef, useState } from "react";
import {
  algorithmDefaults,
  type Algorithm,
  type EventKind,
  type Params,
} from "../../engine/types";
import type { PresetId } from "../../data/presets";
import { presets } from "../../data/presets";
import { searchAlgorithms } from "../../data/search";
import { categories, categoryOf } from "../../navigation/categories";
import { guideOf } from "../../data/guides";
import { lessonNow, loadLesson } from "../../data/lessons/load";
import type { Lesson } from "../../data/lessons/types";
import { Formula } from "./Formula";
import { TraceLesson } from "./TraceLesson";
import type { Dataset } from "../../engine/dataset";
import { supportsLegacyPoints } from "../../engine/registry";
const sections = [
  ["overview", "개요"],
  ["intuition", "직관적인 작동 원리"],
  ["computation", "자세한 연산 과정"],
  ["mathematics", "수학적 원리"],
  ["numerical", "수치 계산 예제"],
  ["parameters", "하이퍼파라미터"],
  ["complexity", "시간·공간 복잡도"],
  ["limitations", "장점과 한계"],
  ["comparison", "다른 알고리즘과 비교"],
  ["references", "참고 문헌"],
] as const;
interface Props {
  algorithm: Algorithm;
  onSelect: (a: Algorithm) => void;
  onExperiment: (
    a: Algorithm,
    preset: PresetId,
    event?: EventKind,
    params?: Params,
    data?: Dataset,
  ) => void;
  onCompare: (pair: [Algorithm, Algorithm], preset: PresetId) => void;
}
/** Keeps the page being read until the next lesson has arrived. */
export default function GuidePage(props: Props) {
  const { algorithm } = props;
  const [loaded, setLoaded] = useState<{
    algorithm: Algorithm;
    lesson: Lesson;
  } | null>(null);
  const [failed, setFailed] = useState(false);
  const now = lessonNow(algorithm);
  useEffect(() => {
    if (lessonNow(algorithm)) return;
    let current = true;
    setFailed(false);
    loadLesson(algorithm).then(
      (lesson) => current && setLoaded({ algorithm, lesson }),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [algorithm]);
  if (now) return <Guide {...props} lesson={now} />;
  if (failed)
    return <p role="alert">가이드를 불러오지 못했습니다. 새로고침해 주세요.</p>;
  if (!loaded) return <p role="status">가이드를 불러오는 중입니다.</p>;
  return (
    <Guide {...props} algorithm={loaded.algorithm} lesson={loaded.lesson} />
  );
}
function Guide({
  algorithm,
  lesson,
  onSelect,
  onExperiment,
  onCompare,
}: Props & { lesson: Lesson }) {
  const [advanced, setAdvanced] = useState(false),
    [active, setActive] = useState("overview");
  const [query, setQuery] = useState("");
  const found = searchAlgorithms(query);
  const article = useRef<HTMLElement>(null);
  const guide = guideOf(algorithm, lesson);
  useEffect(() => {
    setActive("overview");
    const observer = new IntersectionObserver(
      (entries) => {
        const top = entries
          .filter((e) => e.isIntersecting)
          .sort(
            (a, b) => a.boundingClientRect.top - b.boundingClientRect.top,
          )[0];
        if (top) setActive(top.target.id.replace("lesson-", ""));
      },
      { rootMargin: "-84px 0px -55% 0px", threshold: 0 },
    );
    article.current
      ?.querySelectorAll("section[id]")
      .forEach((n) => observer.observe(n));
    return () => observer.disconnect();
  }, [algorithm, advanced]);
  const toc = (
    <nav aria-label="학습 목차">
      {sections.map(([id, title], i) => (
        <a
          key={id}
          href={`#lesson-${id}`}
          aria-current={active === id ? "location" : undefined}
          onClick={(e) => {
            e.preventDefault();
            document
              .getElementById(`lesson-${id}`)
              ?.scrollIntoView({ behavior: "instant", block: "start" });
            document
              .getElementById(`lesson-${id}`)
              ?.focus({ preventScroll: true });
            setActive(id);
          }}
        >
          <span>{String(i + 1).padStart(2, "0")}</span> {title}
        </a>
      ))}
    </nav>
  );
  return (
    <div className="guide-page textbook">
      <div className="guide-layout">
        <nav className="guide-nav" aria-label="알고리즘 가이드 목록">
          <input
            type="search"
            aria-label="가이드 검색"
            placeholder="가이드 찾기"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <div>
            {categories.map((category) => {
              const members = found.filter(
                (a) => categoryOf(a) === category.id,
              );
              return (
                members.length > 0 && (
                  <section key={category.id} aria-label={category.name}>
                    <p>{category.name}</p>
                    {members.map((a) => (
                      <button
                        key={a}
                        aria-current={algorithm === a ? "page" : undefined}
                        onClick={() => {
                          onSelect(a);
                          window.scrollTo({ top: 0 });
                        }}
                      >
                        {a}
                      </button>
                    ))}
                  </section>
                )
              );
            })}
            {!found.length && <p>맞는 가이드가 없습니다.</p>}
          </div>
        </nav>
        <article ref={article} className="guide-article" key={algorithm}>
          <header className="lesson-header">
            <span className="family-tag">{guide.family}</span>
            <h1>{algorithm}</h1>
            <div className="lesson-actions">
              <div role="group" aria-label="설명 수준">
                <button
                  aria-pressed={!advanced}
                  onClick={() => setAdvanced(false)}
                >
                  기초
                </button>
                <button
                  aria-pressed={advanced}
                  onClick={() => setAdvanced(true)}
                >
                  심화
                </button>
              </div>
              <button
                className="primary"
                onClick={() =>
                  onExperiment(
                    algorithm,
                    lesson.preset,
                    undefined,
                    {
                      ...algorithmDefaults(algorithm),
                      ...lesson.experimentParams,
                    },
                    lesson.experimentDataset,
                  )
                }
              >
                시뮬레이션 보기
              </button>
            </div>
          </header>
          <details className="mobile-toc">
            <summary>학습 목차</summary>
            {toc}
          </details>
          <section id="lesson-overview" tabIndex={-1}>
            <h2>01 · 개요</h2>
            <p>{lesson.purpose}</p>
            <p className="lesson-summary">{guide.intro}</p>
            <p>
              권장 데이터: {presets.find((p) => p[0] === lesson.preset)?.[1]}
            </p>
          </section>
          <section id="lesson-intuition" tabIndex={-1}>
            <h2>02 · 직관적인 작동 원리</h2>
            <p>{lesson.analogy}</p>
            <ol className="guide-steps">
              {guide.steps.map((s, i) => (
                <li key={s}>
                  <span>{i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
          </section>
          <section id="lesson-computation" tabIndex={-1}>
            <h2>03 · 자세한 연산 과정</h2>
            {lesson.operations.map((s, i) => (
              <div className="operation" key={s.title}>
                <h3>
                  {i + 1}. {s.title}
                </h3>
                <dl>
                  <dt>입력</dt>
                  <dd>{s.input}</dd>
                  <dt>계산</dt>
                  <dd>{s.calculation}</dd>
                  <dt>출력·상태</dt>
                  <dd>{s.output}</dd>
                </dl>
              </div>
            ))}
            <h3>연산을 직접 관찰하기</h3>
            <TraceLesson
              key={algorithm}
              algorithm={algorithm}
              lesson={lesson}
              onOpen={(event, params) =>
                onExperiment(
                  algorithm,
                  lesson.preset,
                  event,
                  params,
                  lesson.experimentDataset,
                )
              }
            />
          </section>
          <section id="lesson-mathematics" tabIndex={-1}>
            <h2>04 · 수학적 원리</h2>
            {lesson.equations.map((equation) => (
              <Formula
                key={equation.title}
                equation={equation}
                advanced={advanced}
              />
            ))}
          </section>
          <section id="lesson-numerical" tabIndex={-1}>
            <h2>05 · 수치 계산 예제</h2>
            <h3>{lesson.numerical.title}</h3>
            <ol>
              {lesson.numerical.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            <p className="small">
              손계산 예제는 가정한 좌표·초깃값을 사용합니다. 위 미니 실험은 권장
              프리셋으로 별도 실행하며 두 결과를 같은 Trace로 표시하지 않습니다.
            </p>
          </section>
          <section id="lesson-parameters" tabIndex={-1}>
            <h2>06 · 하이퍼파라미터</h2>
            <p>
              아래 기본값은 실험실의 기본값입니다. 위 12점 미니 실험은 관찰을
              위해 반복·격자·최소 크기를 줄였습니다.
            </p>
            <div className="table-scroll" tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    <th>파라미터 · 기본값</th>
                    <th>크기·조건에 따른 변화</th>
                    <th>추천 실험</th>
                  </tr>
                </thead>
                <tbody>
                  {lesson.parameters.map((p) => (
                    <tr key={p.key}>
                      <th>
                        {p.key}
                        <small>
                          {String(algorithmDefaults(algorithm)[p.key])}
                          {algorithm === "ROCK" && p.key === "threshold"
                            ? " (ROCK 선택 시 0.5)"
                            : ""}
                          {algorithm === "PAM" && p.key === "initialization"
                            ? " (PAM 선택 시 build)"
                            : ""}
                        </small>
                      </th>
                      <td>{p.effect}</td>
                      <td>{p.experiment}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section id="lesson-complexity" tabIndex={-1}>
            <h2>07 · 시간·공간 복잡도</h2>
            <p>
              n: 표본 수, d: 차원(앱은 2), K: 대표·성분·군집 수, T: 반복 수, E:
              epoch, g: 격자 한 변, B: 노드 용량, h: 트리 높이, M: 요약 수.
              LVQ의 K는 클래스별 수입니다.
            </p>
            <p>{lesson.complexity.theory}</p>
            {advanced && (
              <dl>
                <dt>ClusterLab 수치 구현</dt>
                <dd>{lesson.complexity.implementation}</dd>
                <dt>공간과 Trace</dt>
                <dd>{lesson.complexity.space}</dd>
                <dt>비용이 커지는 조건</dt>
                <dd>{lesson.complexity.cost}</dd>
              </dl>
            )}
            <p className="small">
              일반 알고리즘의 작업 메모리와 학습용 Trace의 저장량은 다릅니다.
              앱은 연산 후 전체 Trace를 Worker에서 전달하며 입력은 2점 이상이며
              실행별 메모리 예산을 검사합니다.
            </p>
          </section>
          <section id="lesson-limitations" tabIndex={-1}>
            <h2>08 · 장점과 한계</h2>
            <h3>장점</h3>
            <p>{guide.pros}</p>
            <h3>한계</h3>
            <p>{guide.cons}</p>
            {advanced && (
              <>
                <h3>이론과 현재 구현의 경계</h3>
                {[...lesson.implementation, ...lesson.advanced].map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </>
            )}
          </section>
          <section id="lesson-comparison" tabIndex={-1}>
            <h2>09 · 다른 알고리즘과 비교</h2>
            {lesson.comparison.map((c) => (
              <div key={c.other}>
                <h3>
                  {algorithm} vs {c.other}
                </h3>
                <p>{c.difference}</p>
                <div className="lesson-actions">
                  <button onClick={() => onSelect(c.other)}>
                    {c.other} 가이드 읽기
                  </button>
                  <button
                    disabled={
                      !supportsLegacyPoints(algorithm) ||
                      !supportsLegacyPoints(c.other)
                    }
                    onClick={() =>
                      onCompare([algorithm, c.other], lesson.preset)
                    }
                  >
                    두 알고리즘 비교 ↗
                  </button>
                  {(!supportsLegacyPoints(algorithm) ||
                    !supportsLegacyPoints(c.other)) && (
                    <p className="small">
                      행렬·시계열 원본의 동시 비교는 준비 중입니다. 각 가이드의
                      원본 실험에서 실행할 수 있습니다.
                    </p>
                  )}
                </div>
              </div>
            ))}
          </section>
          <section id="lesson-references" tabIndex={-1}>
            <h2>10 · 참고 문헌</h2>
            <p>
              정의·수식은 아래 원문·저자 자료·공식 문서를 기준으로 검토하고,
              구현 범위는 현재 엔진 코드와 독립 기준 테스트에 대조했습니다.
            </p>
            <ol>
              {lesson.references.map((r) => (
                <li key={r.url}>
                  <a href={r.url} target="_blank" rel="noreferrer">
                    {r.title} ↗
                  </a>
                  <p>{r.note}</p>
                </li>
              ))}
            </ol>
          </section>
        </article>
        <aside className="desktop-toc">
          <p>이 알고리즘 학습 목차</p>
          {toc}
        </aside>
      </div>
    </div>
  );
}
