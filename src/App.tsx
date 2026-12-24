import { LabWorkspace } from "./lab/LabWorkspace";
import { LabTabs } from "./lab/LabTabs";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  Download,
  Hand,
  MousePointer2,
  Move,
  Plus,
  RefreshCw,
  Undo2,
  Redo2,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  algorithmDefaults,
  isPrototypeAlgorithm,
  clusterCount,
  emptyState,
  type Algorithm,
  type Params,
  type Point,
} from "./engine/types";
import { stateAt } from "./engine/trace";
import { playOnArrival, useExperiment } from "./animation/useExperiment";
import { palette, field } from "./animation/renderer";
import { legacyDataset, type Dataset } from "./engine/dataset";
import {
  dataset,
  dataDefaults,
  presets,
  presetAliases,
  exportData,
  importData,
  type DataOptions,
} from "./data/presets";
import {
  registry,
  supportsLegacyPoints,
  supportsDataset,
  structuredAlgorithms,
} from "./engine/registry";
import type { EventKind } from "./engine/types";
const GuidePage = lazy(() => import("./components/guide/GuidePage"));
const Catalog = lazy(() => import("./components/Catalog"));
const StructuredLab = lazy(() => import("./components/StructuredLab"));
const CompareWorkbench = lazy(() => import("./compare/CompareWorkbench"));
import { Canvas } from "./components/Canvas";
import { Playback } from "./components/Playback";
import { PhaseRail } from "./components/PhaseRail";
import { Settings } from "./components/Settings";
import { Analysis } from "./components/Analysis";
import { Home } from "./pages/Home";
import { CompareCard } from "./compare/LegacyCompareCard";
import { useEditorHistory } from "./editor/useEditorHistory";
import { historyShortcut, type EditorSnapshot } from "./editor/history";
import { TopBar } from "./components/TopBar";
import { CommandSearch } from "./components/CommandSearch";
import { NumberField } from "./components/NumberField";
import { StepCaption } from "./components/StepCaption";
import { RunResult } from "./components/RunResult";
import { metadata } from "./data/metadata";
import { Recommendations } from "./components/Recommendations";
import { LabDetails } from "./components/LabDetails";
import { parseHash, useRoute, labHref, type Page } from "./router";
import {
  datasetRegistry,
  generateRecommended,
  generateForRecommendation,
  recommendations,
} from "./data/recommendations";
import { readPreference, writePreference } from "./lab/storage";
import { recommendedParams, restoreParams } from "./lab/parameters";
import {
  canRunOn,
  isPlanar,
  ownData,
  ownDataShown,
  rememberOwnData,
  showOwnData,
} from "./lab/ownData";
import { OwnDataButton } from "./components/OwnDataButton";
function download(name: string, content: string) {
  const url = URL.createObjectURL(
      new Blob([content], {
        type: name.endsWith(".json")
          ? "application/json"
          : "text/csv;charset=utf-8",
      }),
    ),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function App() {
  const route = useRoute();
  const initialPage = () => parseHash(location.hash).page;
  const [page, setPage] = useState<Page>(initialPage),
    [searching, setSearching] = useState(false),
    [algorithm, setAlgorithm] = useState<Algorithm>(
      route.algorithm ?? "K-Means",
    ),
    [params, setParams] = useState<Params>(() =>
      restoreParams(route.algorithm ?? "K-Means"),
    ),
    [dataOptions, setDataOptions] = useState<DataOptions>(dataDefaults),
    [tool, setTool] = useState("move"),
    [selection, setSelection] = useState<number[]>([]),
    [label, setLabel] = useState(0),
    [query, setQuery] = useState(""),
    [notice, setNotice] = useState(""),
    [offerOwn, setOfferOwn] = useState(false),
    [guideAlgorithm, setGuideAlgorithm] = useState<Algorithm>("K-Means"),
    [guideEvent, setGuideEvent] = useState<EventKind | null>(null),
    [compareAlgorithms, setCompareAlgorithms] = useState<Algorithm[]>([
      "K-Means",
      "DBSCAN",
      "GMM",
      "AGNES",
    ]),
    [compareCount, setCompareCount] = useState(2),
    [compareStart, setCompareStart] = useState(0);
  const algorithmRef = useRef(algorithm);
  const pointsOwned = useRef(readPreference("points-owned", false));
  /** The algorithm the stored points were last used with. */
  const storedFor = useRef(readPreference("points-algorithm", ""));
  const ownPoints = () => {
    pointsOwned.current = true;
    writePreference("points-owned", true);
  };
  useEffect(() => {
    window.scrollTo({ top: 0 });
    document.title =
      page === "home"
        ? "ClusterLab · 군집화 알고리즘 도감과 시뮬레이션"
        : `${page === "lab" || page === "structured" ? `${algorithm} 시뮬레이션` : page === "guide" ? `${guideAlgorithm} 가이드` : page === "catalog" ? "군집화 알고리즘 도감" : page === "compare" ? "알고리즘 비교" : "데이터 편집"} · ClusterLab`;
  }, [page, algorithm, guideAlgorithm]);
  useEffect(() => {
    writePreference(`params:${algorithm}`, params);
  }, [algorithm, params]);
  const [labTab, setLabTab] = useState(() =>
    readPreference<string>("panel-tab", "settings") === "analysis"
      ? "analysis"
      : "settings",
  );
  useEffect(() => {
    writePreference("panel-tab", labTab);
  }, [labTab]);
  const [dataEditing, setDataEditing] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [focused, setFocused] = useState(false);
  const isLab = page === "lab" || page === "structured";
  useEffect(() => {
    const focus = (e: Event) => setFocused((e as CustomEvent<boolean>).detail);
    window.addEventListener("clusterlab:focus", focus);
    return () => window.removeEventListener("clusterlab:focus", focus);
  }, []);
  const [modernCompare, setModernCompare] = useState(
    () => location.hash !== "#compare",
  );
  const [compareRequest, setCompareRequest] = useState<{
    algorithms: Algorithm[];
    data: Dataset;
  }>();
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const shortcut =
        event.key === "/" ||
        ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k");
      if (
        !shortcut ||
        event.defaultPrevented ||
        (event.key === "/" &&
          (event.target as HTMLElement).closest?.(
            "input,select,textarea,[contenteditable=true]",
          )) ||
        document.querySelector("[aria-modal=true]")
      )
        return;
      event.preventDefault();
      setSearching(true);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const [structuredRequest, setStructuredRequest] = useState<{
    algorithm: Algorithm;
    data?: Dataset;
    params?: Params;
    event?: EventKind;
  }>();
  const editor = useEditorHistory(() => {
    const id = recommendations[algorithm][0].datasetId;
    const data = generateForRecommendation(algorithm);
    const points =
      data.kind === "numeric" && data.display
        ? data.display
        : dataset("blobs", dataDefaults);
    return {
      points,
      preset: id in presetAliases ? id : "blobs",
      options: {
        ...dataDefaults,
        seed: datasetRegistry[id].seed,
        count: points.length,
      },
    };
  }, pointsOwned);
  const { points, preset } = editor.value;
  useEffect(() => {
    if (!editor.ready) return;
    const a = algorithmRef.current;
    if (
      route.algorithm &&
      route.page === "lab" &&
      storedFor.current &&
      storedFor.current !== a
    )
      recommendFor(a);
    else if (!editor.value.preset) ownPoints();
    else if (!pointsOwned.current) initializePoints(a);
  }, [editor.ready]);
  useEffect(() => {
    if (editor.ready && page === "lab")
      writePreference("points-algorithm", algorithm);
  }, [editor.ready, page, algorithm]);
  useEffect(() => {
    if (editor.ready) setDataOptions({ ...editor.value.options });
  }, [editor.ready, editor.value.options]);
  const { undo, redo } = editor;
  const restoreEditor = (snapshot: EditorSnapshot) => {
    ownPoints();
    showOwnData(false);
    setDataOptions({ ...snapshot.options });
    setSelection([]);
  };
  useEffect(() => {
    if (page !== "data" && !(page === "lab" && dataEditing)) return;
    const handler = (e: KeyboardEvent) => {
      const target = e.target;
      if (
        e.defaultPrevented ||
        (target instanceof HTMLElement &&
          (target.isContentEditable ||
            target.closest("input, textarea, select")))
      )
        return;
      const command = historyShortcut(e);
      if (!command) return;
      e.preventDefault();
      ownPoints();
      const snapshot = command === "undo" ? undo() : redo();
      setDataOptions({ ...snapshot.options });
      setSelection([]);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [page, dataEditing, undo, redo]);
  const setPoints = (next: Point[]) => {
    ownPoints();
    showOwnData(false);
    editor.commit({ ...editor.value, points: next, preset: "" });
    setSelection([]);
  };
  const file = useRef<HTMLInputElement>(null),
    lab = useExperiment(algorithm, points, params, {
      active: page === "lab" && editor.ready,
      responsive: true,
      live: drawing,
    }),
    stepIndex = Math.floor(lab.position),
    state = useMemo(
      () =>
        lab.trace ? stateAt(lab.trace, stepIndex) : emptyState(points.length),
      [lab.trace, stepIndex, points.length],
    ),
    nextState = useMemo(
      () => (lab.trace ? stateAt(lab.trace, stepIndex + 1) : state),
      [lab.trace, stepIndex, state],
    );
  useEffect(() => {
    setPage(route.page);
    if (route.page === "compare")
      setModernCompare(location.hash !== "#compare");
    if (route.algorithm && algorithmRef.current !== route.algorithm) {
      algorithmRef.current = route.algorithm;
      setStructuredRequest(undefined);
      recommendFor(route.algorithm);
      setAlgorithm(route.algorithm);
      setParams(recommendedParams(route.algorithm));
    }
  }, [route]);
  const go = (next: Page) => {
    location.hash =
      next === "lab" || next === "structured"
        ? labHref(algorithmRef.current) +
          (next === "lab" &&
          structuredAlgorithms.some((a) => a === algorithmRef.current)
            ? "?input=points"
            : "")
        : `#/${next === "home" ? "" : next}`;
    setPage(next);
  };
  const choose = (id: string, options = dataOptions) => {
    if (!id) return;
    try {
      const recommended = presetAliases[id]
        ? undefined
        : generateRecommended(id, { seed: options.seed, count: options.count });
      const nextPoints =
        recommended?.kind === "numeric" && recommended.display
          ? recommended.display
          : dataset(id, options);
      editor.commit({ points: nextPoints, preset: id, options });
      showOwnData(false);
      ownPoints();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : String(e));
      return;
    }
    setDataOptions({ ...options });
    setSelection([]);
  };
  function initializePoints(a: Algorithm) {
    if (pointsOwned.current) return false;
    const id = recommendations[a][0].datasetId,
      data = generateForRecommendation(a);
    if (data.kind !== "numeric" || !data.display || !isPlanar(data))
      return false;
    const options = {
      ...dataDefaults,
      seed: datasetRegistry[id].seed,
      count: data.display.length,
    };
    editor.commit({ points: data.display, preset: id, options });
    setDataOptions(options);
    setSelection([]);
    return true;
  }
  /** Every algorithm opens on its own recommended data; a person's data stays one press away. */
  function recommendFor(a: Algorithm) {
    const current = editor.value;
    const custom = !current.preset && current.points.length > 2;
    if (custom && !ownDataShown())
      rememberOwnData(legacyDataset(current.points));
    const leaving = ownDataShown();
    showOwnData(false);
    pointsOwned.current = false;
    writePreference("points-owned", false);
    const own = ownData();
    setOfferOwn(leaving && !!own && canRunOn(a, own));
    setNotice("");
    return initializePoints(a);
  }
  const bringOwnData = () => {
    const own = ownData();
    const a = algorithmRef.current;
    setOfferOwn(false);
    if (!own || !canRunOn(a, own)) return;
    showOwnData(true);
    if (
      own.kind === "numeric" &&
      isPlanar(own) &&
      (page === "lab" || !structuredAlgorithms.some((id) => id === a))
    ) {
      const next = own.values.map((row, i) => ({
        x: row[0],
        y: row[1],
        ...(own.labels?.[i] === undefined ? {} : { label: own.labels[i] }),
      }));
      ownPoints();
      editor.commit({
        points: next,
        preset: "",
        options: { ...dataOptions, count: next.length },
      });
      setSelection([]);
    } else setStructuredRequest({ algorithm: a, data: { ...own } });
  };
  const changeAlgorithm = (a: Algorithm, keepData = false) => {
    playOnArrival();
    writePreference(
      "recent-algorithms",
      [
        a,
        ...readPreference<string[]>("recent-algorithms", []).filter(
          (id) => id !== a,
        ),
      ].slice(0, 5),
    );
    const same = a === algorithmRef.current;
    const initialized = keepData
      ? false
      : same
        ? initializePoints(a)
        : recommendFor(a);
    algorithmRef.current = a;
    setAlgorithm(a);
    const onPoints =
      page === "lab" &&
      supportsLegacyPoints(a) &&
      (keepData || same || initialized);
    location.hash = labHref(a) + (onPoints ? "?input=points" : "");
    if (!onPoints && structuredAlgorithms.some((id) => id === a)) {
      setParams(same || keepData ? restoreParams(a) : recommendedParams(a));
      setStructuredRequest(
        page === "lab" &&
          (keepData || (same && pointsOwned.current)) &&
          supportsDataset(a, "numeric")
          ? { algorithm: a, data: legacyDataset(points) }
          : undefined,
      );
      go("structured");
      return;
    }
    if (!same) setParams(keepData ? restoreParams(a) : recommendedParams(a));
  };
  useEffect(() => {
    if (!drawing) return;
    const stop = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawing(false);
    };
    window.addEventListener("keydown", stop);
    return () => window.removeEventListener("keydown", stop);
  }, [drawing]);
  useEffect(() => {
    if (page !== "lab") setDrawing(false);
  }, [page]);
  /** Too few dots to cluster yet is a starting point here, not a mistake. */
  const sketching = drawing && !!lab.error && points.length < 12;
  const activeStep =
      lab.trace?.steps[
        Math.min(
          Math.max(0, Math.ceil(lab.position) - 1),
          lab.trace.steps.length - 1,
        )
      ],
    clusters = clusterCount(state);
  const classValues = [
    ...new Set(points.flatMap((p) => (p.label === undefined ? [] : [p.label]))),
  ]
    .sort((a, b) => a - b)
    .slice(0, 8);
  useEffect(() => {
    if (
      !guideEvent ||
      !lab.trace ||
      !lab.traceIsCurrent ||
      lab.busy ||
      page !== "lab"
    )
      return;
    const index = lab.trace.steps.findIndex((step) => step.kind === guideEvent);
    if (index >= 0) {
      lab.setPlaying(false);
      lab.seek(index + 1);
      setNotice(
        `${algorithm} · ${guideEvent} 실제 이벤트 ${index + 1}로 이동했습니다.`,
      );
    } else
      setNotice(
        `이 데이터에는 ${guideEvent} 이벤트가 없습니다. 가이드의 권장 프리셋을 사용하세요.`,
      );
    setGuideEvent(null);
  }, [
    guideEvent,
    lab.trace,
    lab.traceIsCurrent,
    lab.busy,
    page,
    algorithm,
    lab.seek,
    lab.setPlaying,
  ]);
  const tools = [
    { id: "move", label: "점 이동", icon: Move },
    { id: "add", label: "점 추가", icon: Plus },
    { id: "delete", label: "점 삭제", icon: Trash2 },
    { id: "select", label: "영역 선택", icon: MousePointer2 },
    { id: "pan", label: "화면 이동", icon: Hand },
  ];
  const presetOptions = (
    <>
      {!preset && (
        <option value="" disabled>
          사용자 데이터
        </option>
      )}
      {preset && !presetAliases[preset] && (
        <option value={preset}>
          {datasetRegistry[preset]?.name ?? preset}
        </option>
      )}
      {presets.map((p) => (
        <option key={p[0]} value={p[0]}>
          {p[1]}
        </option>
      ))}
    </>
  );
  const generatorFields = (
    <>
      {(
        [
          { key: "count", label: "데이터 수", min: 10, step: 10 },
          { key: "noise", label: "노이즈", min: 0, max: 0.1, step: 0.005 },
          {
            key: "spread",
            label: "분산 (표준편차)",
            min: 0.01,
            max: 0.2,
            step: 0.005,
          },
          {
            key: "separation",
            label: "군집 간 거리",
            min: 0.05,
            max: 0.4,
            step: 0.01,
          },
          { key: "seed", label: "난수 시드", min: 0, max: 999999, step: 1 },
        ] as {
          key: "count" | "noise" | "spread" | "separation" | "seed";
          label: string;
          min: number;
          max?: number;
          step: number;
        }[]
      ).map(({ key, ...field }) => (
        <NumberField
          key={key}
          {...field}
          value={dataOptions[key]}
          onChange={(n) => setDataOptions({ ...dataOptions, [key]: n })}
        />
      ))}
      <button
        className="full"
        disabled={!preset}
        onClick={() => choose(preset)}
      >
        <RefreshCw size={16} />
        현재 프리셋 다시 생성
      </button>
    </>
  );
  // A notice reports what already happened, so it leaves on its own.
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!offerOwn) return;
    const timer = setTimeout(() => setOfferOwn(false), 10000);
    return () => clearTimeout(timer);
  }, [offerOwn, algorithm]);
  const share = async () => {
    const link = { title: document.title, url: location.href };
    try {
      if (matchMedia("(pointer: coarse)").matches && navigator.share)
        await navigator.share(link);
      else {
        await navigator.clipboard.writeText(link.url);
        setNotice("링크를 복사했습니다.");
      }
    } catch (error) {
      if ((error as Error).name !== "AbortError")
        setNotice(`이 주소를 복사해 주세요: ${link.url}`);
    }
  };
  const fileActions = (
    <>
      <div className="file-actions">
        <button onClick={() => file.current?.click()}>
          <Upload size={16} />
          가져오기
        </button>
        <button
          onClick={() =>
            download("clusterlab-data.csv", exportData(points, "csv"))
          }
        >
          <Download size={16} />
          CSV
        </button>
        <button
          onClick={() =>
            download("clusterlab-data.json", exportData(points, "json"))
          }
        >
          <Download size={16} />
          JSON
        </button>
      </div>
      <p className="small">
        CSV 열: x, y, label, features. 데이터는 이 브라우저에만 저장됩니다.
      </p>
    </>
  );
  const finished =
    lab.traceIsCurrent && !!lab.trace && lab.position >= lab.trace.steps.length;
  const suggestion = metadata[algorithm].related.find(supportsLegacyPoints);
  return (
    <div
      className={`app ${isLab ? "workspace-app" : ""} ${isLab && focused ? "nav-hidden" : ""}`}
    >
      <a
        className="skip-link"
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("main")?.focus();
        }}
      >
        본문으로 이동
      </a>
      <TopBar
        page={page}
        go={go}
        onSearch={() => setSearching(true)}
        onShare={share}
      />
      {searching && (
        <CommandSearch
          onClose={() => setSearching(false)}
          onChoose={(id) => {
            setSearching(false);
            changeAlgorithm(id);
          }}
        />
      )}
      <div className="workspace">
        <main id="main" tabIndex={-1}>
          {editor.storageError && <p role="status">{editor.storageError}</p>}
          {route.unknown && (
            <p role="alert">
              알고리즘 ‘{route.unknown}’을 찾을 수 없습니다. 도감에서 선택해
              주세요.
            </p>
          )}
          {page === "structured" && (
            <Suspense
              fallback={
                <p role="status">다중 데이터 실험을 불러오는 중입니다.</p>
              }
            >
              <StructuredLab
                onAlgorithmChange={changeAlgorithm}
                onOwnData={bringOwnData}
                onCompare={(pair, data) => {
                  setCompareRequest({ algorithms: pair, data });
                  go("compare");
                }}
                initialAlgorithm={algorithm}
                initialData={
                  structuredRequest?.algorithm === algorithm
                    ? structuredRequest.data
                    : undefined
                }
                initialParams={
                  structuredRequest?.algorithm === algorithm
                    ? structuredRequest.params
                    : undefined
                }
                initialEvent={
                  structuredRequest?.algorithm === algorithm
                    ? structuredRequest.event
                    : undefined
                }
              />
            </Suspense>
          )}
          {page === "catalog" && (
            <Suspense fallback={<p role="status">도감을 불러오는 중입니다.</p>}>
              <Catalog
                filters={route.filters}
                onFilter={(filters, replace) => {
                  const query = new URLSearchParams(
                    Object.entries(filters).filter(([, value]) => value),
                  );
                  const href = `#/catalog${query.size ? `?${query}` : ""}`;
                  if (replace) {
                    history.replaceState(null, "", href);
                    window.dispatchEvent(new HashChangeEvent("hashchange"));
                  } else {
                    history.pushState(null, "", href);
                    window.dispatchEvent(new HashChangeEvent("hashchange"));
                  }
                }}
                onRun={changeAlgorithm}
                onGuide={(a) => {
                  setGuideAlgorithm(a);
                  go("guide");
                }}
              />
            </Suspense>
          )}
          {page === "home" && (
            <Home
              navigate={(next) => {
                if (next === "lab") playOnArrival();
                go(next);
              }}
              onChoose={(selection) => {
                ownPoints();
                changeAlgorithm(selection.algorithm);
                editor.commit({
                  points: selection.points,
                  preset: selection.preset,
                  options: selection.dataOptions,
                });
                setSelection([]);
                setParams(selection.params);
                setDataOptions(selection.dataOptions);
                go("lab");
              }}
            />
          )}
          <div hidden={page !== "lab"} className="lab-page">
            <LabWorkspace
              active={page === "lab"}
              algorithm={algorithm}
              onAlgorithmChange={changeAlgorithm}
              onDataOpen={setDataEditing}
              data={
                <>
                  <section className="panel-section">
                    <h3>데이터 고르기</h3>
                    <OwnDataButton
                      algorithm={algorithm}
                      shown={!preset}
                      onUse={bringOwnData}
                    />
                    <div className="preset-row">
                      <select
                        aria-label="실험 프리셋"
                        value={preset}
                        onChange={(e) => choose(e.target.value)}
                      >
                        {presetOptions}
                      </select>
                      <button
                        title="시드로 데이터 재생성"
                        aria-label="데이터 재생성"
                        disabled={!preset}
                        onClick={() => choose(preset)}
                      >
                        <RefreshCw size={18} />
                      </button>
                    </div>
                  </section>
                  <section className="panel-section">
                    <h3>캔버스에서 직접 고치기</h3>
                    <div className="tool-grid">
                      {tools.map((t) => (
                        <button
                          key={t.id}
                          aria-pressed={tool === t.id}
                          onClick={() => setTool(t.id)}
                        >
                          <t.icon size={18} aria-hidden="true" />
                          {t.label}
                        </button>
                      ))}
                      <button
                        disabled={!selection.length}
                        onClick={() =>
                          setPoints(
                            points.filter((_, i) => !selection.includes(i)),
                          )
                        }
                      >
                        선택 삭제
                      </button>
                    </div>
                    <div className="lab-panel-links">
                      <button
                        aria-label="실험실 실행 취소"
                        disabled={!editor.canUndo}
                        onClick={() => restoreEditor(undo())}
                      >
                        <Undo2 size={16} />
                        실행 취소
                      </button>
                      <button
                        aria-label="실험실 다시 실행"
                        disabled={!editor.canRedo}
                        onClick={() => restoreEditor(redo())}
                      >
                        <Redo2 size={16} />
                        다시 실행
                      </button>
                      <button onClick={() => setPoints([])}>전체 지우기</button>
                    </div>
                    <NumberField
                      label="새 점 클래스"
                      min={0}
                      max={9}
                      value={label}
                      onChange={setLabel}
                    />
                  </section>
                  <Recommendations
                    key={algorithm}
                    algorithm={algorithm}
                    onApply={(id, data, suggested) => {
                      if (data.kind !== "numeric" || !data.display) return;
                      ownPoints();
                      const options = {
                        ...dataDefaults,
                        seed: datasetRegistry[id].seed,
                        count: data.display.length,
                      };
                      editor.commit({
                        points: data.display,
                        preset: id,
                        options,
                      });
                      setDataOptions(options);
                      if (suggested) setParams(suggested);
                      setNotice(
                        `${id} 데이터셋을 적용했습니다. 데이터 편집에서 실행 취소할 수 있습니다.`,
                      );
                    }}
                  />
                  <details className="panel-section">
                    <summary>생성 옵션</summary>
                    {generatorFields}
                  </details>
                  <details className="panel-section">
                    <summary>파일로 주고받기</summary>
                    {fileActions}
                    <button onClick={() => go("data")}>고급 데이터 편집</button>
                  </details>
                </>
              }
              settings={
                <>
                  <LabTabs
                    value={labTab}
                    onChange={setLabTab}
                    tabs={[
                      ["settings", "설정"],
                      ["analysis", "분석"],
                    ]}
                  />
                  <button
                    onClick={() => setParams(algorithmDefaults(algorithm))}
                  >
                    알고리즘 초기화
                  </button>{" "}
                  <div hidden={labTab !== "settings"}>
                    <Settings
                      algorithm={algorithm}
                      value={params}
                      onChange={setParams}
                    />
                  </div>
                  {labTab === "analysis" && (
                    <>
                      <div className="stat-row">
                        <div>
                          <small>
                            {isPrototypeAlgorithm(algorithm)
                              ? "사용된 BMU"
                              : "현재 군집"}
                          </small>
                          <b>{clusters}</b>
                        </div>
                        <div>
                          <small>{registry[algorithm].unassignedLabel}</small>
                          <b>
                            {
                              state.labels.filter((value) => value === -1)
                                .length
                            }
                            <em>/{points.length}</em>
                          </b>
                        </div>
                        <div>
                          <small>기록된 이벤트</small>
                          <b>{lab.trace?.steps.length ?? 0}</b>
                        </div>
                      </div>
                      <p className="small">
                        연산 {lab.trace?.elapsed.toFixed(1) ?? "—"} ms
                      </p>
                      {lab.trace?.recording && (
                        <p className="small">
                          기록: {lab.trace.recording.policy} · 추정 저장량{" "}
                          {(
                            lab.trace.recording.estimatedBytes / 1048576
                          ).toFixed(2)}{" "}
                          MiB
                        </p>
                      )}
                      <Analysis
                        algorithm={algorithm}
                        state={state}
                        points={points}
                        next={nextState}
                        progress={lab.position - stepIndex}
                      />
                    </>
                  )}
                </>
              }
              details={
                <>
                  {" "}
                  <LabDetails
                    algorithm={algorithm}
                    onSelect={changeAlgorithm}
                    onExperiment={(
                      a,
                      presetId,
                      event,
                      experimentParams,
                      input,
                    ) => {
                      changeAlgorithm(a);
                      playOnArrival(!event);
                      if (input) {
                        showOwnData(false);
                        setStructuredRequest({
                          algorithm: a,
                          data: input,
                          params: experimentParams,
                          event,
                        });
                        go("structured");
                        return;
                      }
                      if (experimentParams) setParams(experimentParams);
                      if (presetId) choose(presetId);
                      setGuideEvent(event ?? null);
                    }}
                    onCompare={(pair, presetId) => {
                      setCompareAlgorithms([...pair, "GMM", "AGNES"]);
                      setCompareCount(2);
                      choose(presetId);
                      location.hash = "#compare";
                      setPage("compare");
                    }}
                  />
                </>
              }
            >
              <section className="stage">
                {" "}
                {lab.error && !sketching && (
                  <div className="error" role="alert">
                    {lab.error}
                  </div>
                )}
                <Canvas
                  active={page === "lab"}
                  algorithm={algorithm}
                  points={points}
                  trace={lab.drawn}
                  position={lab.position}
                  clock={lab.clock}
                  edit={dataEditing || drawing}
                  tool={drawing ? "add" : tool}
                  hold={lab.holding}
                  drawing={drawing}
                  onDraw={(on) => {
                    setDrawing(on);
                    // Show the answer, so every new dot changes something visible.
                    if (on && lab.trace) {
                      lab.setPlaying(false);
                      lab.seek(lab.trace.steps.length);
                    }
                  }}
                  selected={selection}
                  onSelect={setSelection}
                  onChange={setPoints}
                  label={drawing && algorithm !== "LVQ" ? undefined : label}
                />
                <div className="stage-bar">
                  <div className="canvas-legend">
                    <span className="point-count">{points.length} points</span>
                    <span className="status">
                      {lab.busy
                        ? "계산 중"
                        : lab.playing
                          ? "재생 중"
                          : lab.position >=
                              (lab.trace?.steps.length ?? Infinity)
                            ? "완료"
                            : "준비됨"}
                    </span>
                    {algorithm === "LVQ"
                      ? classValues.map((value) => (
                          <span key={value}>
                            <i
                              style={{
                                background: palette[value % palette.length],
                              }}
                            />
                            클래스 {value}
                          </span>
                        ))
                      : !finished &&
                        clusters > 0 && (
                          <span>
                            {isPrototypeAlgorithm(algorithm) ? "뉴런" : "군집"}{" "}
                            <b>{clusters}</b>
                          </span>
                        )}
                  </div>
                  {!finished && <PhaseRail lab={lab} />}
                  {finished && (
                    <RunResult
                      algorithm={algorithm}
                      state={state}
                      suggestion={suggestion}
                      onSuggestion={(next) => {
                        ownPoints();
                        changeAlgorithm(next, true);
                      }}
                      onAnalyze={() => {
                        setLabTab("analysis");
                        window.dispatchEvent(new Event("clusterlab:analysis"));
                      }}
                      onReplay={() => {
                        lab.seek(0);
                        lab.setPlaying(true);
                      }}
                    />
                  )}
                </div>
                <div className="playback-dock">
                  <Playback lab={lab} shortcuts quiet={sketching} />
                </div>
                <StepCaption
                  playing={lab.playing}
                  kind={activeStep?.kind}
                  text={
                    lab.busy && !drawing
                      ? lab.progress
                      : drawing
                        ? "캔버스를 누르거나 끌어서 점을 찍어 보세요."
                        : lab.error ||
                          activeStep?.description ||
                          "재생을 눌러 시작하세요."
                  }
                />
              </section>
            </LabWorkspace>
          </div>
          {page === "data" && (
            <div className="data-page">
              <header className="page-intro">
                <h1>데이터</h1>
              </header>
              <div className="data-editor-layout">
                <section className="editor-stage">
                  <div className="editor-toolbar">
                    <button
                      className="primary editor-experiment"
                      onClick={() => go("lab")}
                    >
                      시뮬레이션 시작 <ArrowRight size={16} />
                    </button>
                    <div
                      className="editor-history"
                      role="group"
                      aria-label="편집 기록"
                    >
                      <button
                        aria-label="실행 취소"
                        title="실행 취소 (Ctrl/Cmd+Z)"
                        disabled={!editor.canUndo}
                        onClick={() => restoreEditor(undo())}
                      >
                        <Undo2 size={17} />
                      </button>
                      <button
                        aria-label="다시 실행"
                        title="다시 실행 (Ctrl+Y / Ctrl/Cmd+Shift+Z)"
                        disabled={!editor.canRedo}
                        onClick={() => restoreEditor(redo())}
                      >
                        <Redo2 size={17} />
                      </button>
                    </div>
                    {tools.map((t) => (
                      <button
                        key={t.id}
                        title={t.label}
                        aria-label={t.label}
                        aria-pressed={tool === t.id}
                        className={tool === t.id ? "active" : ""}
                        onClick={() => setTool(t.id)}
                      >
                        <t.icon size={17} />
                        <span>{t.label}</span>
                      </button>
                    ))}
                    <span className="spacer" />
                    <button
                      title="선택된 점 삭제"
                      aria-label="선택된 점 삭제"
                      disabled={!selection.length}
                      onClick={() => {
                        setPoints(
                          points.filter((_, i) => !selection.includes(i)),
                        );
                        setSelection([]);
                      }}
                    >
                      <Trash2 size={17} />
                      {selection.length > 0 && selection.length}
                    </button>
                  </div>
                  <Canvas
                    algorithm={algorithm}
                    points={points}
                    trace={null}
                    position={0}
                    edit
                    tool={tool}
                    selected={selection}
                    onSelect={setSelection}
                    onChange={(p) => {
                      setPoints(p);
                    }}
                    label={label}
                  />
                  <div className="editor-bottom">
                    <span>
                      {points.length}개 데이터 · {selection.length}개 선택됨
                    </span>
                    <button onClick={() => setPoints([])}>전체 지우기</button>
                    <label>
                      새 점 클래스{" "}
                      <input
                        aria-label="새 점 클래스"
                        type="number"
                        min="0"
                        max="9"
                        value={label}
                        onChange={(e) =>
                          setLabel(Math.max(0, Math.min(9, +e.target.value)))
                        }
                      />
                    </label>
                  </div>
                </section>
                <aside className="generator">
                  <h2>새로 만들기</h2>
                  {generatorFields}
                  {fileActions}
                </aside>
              </div>
              <div className="section-heading">
                <div>
                  <h2>
                    프리셋 갤러리{" "}
                    <span className="count-badge">{presets.length}</span>
                  </h2>
                </div>
                <label className="search">
                  <Search size={16} />
                  <input
                    aria-label="프리셋 검색"
                    placeholder="데이터셋 검색"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </label>
              </div>
              <div className="preset-grid">
                {presets
                  .filter((p) =>
                    `${p[1]} ${p[2]} ${presetAliases[p[0]]}`
                      .toLowerCase()
                      .includes(query.toLowerCase()),
                  )
                  .map((p) => (
                    <button
                      className={`preset-card ${preset === p[0] ? "selected" : ""}`}
                      key={p[0]}
                      onClick={() => choose(p[0])}
                    >
                      <MiniPlot id={p[0]} />
                      <div>
                        <h3>
                          {p[1]}
                          {preset === p[0] && <Check size={15} />}
                        </h3>
                        <p>{p[2]}</p>
                      </div>
                    </button>
                  ))}
              </div>
            </div>
          )}
          {page === "compare" && (
            <div className="compare-page">
              <header className="page-intro">
                <h1>비교</h1>
                <div className="segmented">
                  <button
                    aria-pressed={modernCompare}
                    onClick={() => setModernCompare(true)}
                  >
                    추천 조합으로 비교
                  </button>
                  <button
                    aria-pressed={!modernCompare}
                    onClick={() => setModernCompare(false)}
                  >
                    내 2D 데이터로 비교
                  </button>
                </div>
              </header>
              {modernCompare ? (
                <Suspense
                  fallback={<p role="status">비교 화면을 불러오는 중입니다.</p>}
                >
                  <CompareWorkbench
                    initialAlgorithms={compareRequest?.algorithms}
                    initialData={compareRequest?.data}
                  />
                </Suspense>
              ) : (
                <>
                  <div className="compare-controls">
                    <button
                      className="primary"
                      onClick={() => setCompareStart((s) => s + 1)}
                    >
                      모두 처음부터 재생
                    </button>

                    <label>
                      비교 개수{" "}
                      <select
                        value={compareCount}
                        onChange={(e) => setCompareCount(+e.target.value)}
                      >
                        {[2, 3, 4].map((n) => (
                          <option key={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      공통 데이터셋{" "}
                      <select
                        value={preset}
                        onChange={(e) => choose(e.target.value)}
                      >
                        {presetOptions}
                      </select>
                    </label>
                    <span>{points.length} points</span>
                  </div>
                  <div className="compare-grid">
                    {Array.from({ length: compareCount }, (_, i) => (
                      <CompareCard
                        key={`${i}-${compareAlgorithms[i]}`}
                        points={points}
                        initial={compareAlgorithms[i]}
                        start={compareStart}
                      />
                    ))}
                  </div>
                  <p className="muted small">
                    Euclidean Silhouette는 수치형 군집에 표시하며 노이즈를
                    제외합니다. SOM·Neural Gas·Growing Neural Gas는 뉴런 BMU,
                    LVQ는 지도 분류이므로 공통 군집 지표를 적용하지 않습니다.
                  </p>
                </>
              )}
            </div>
          )}
          {page === "guide" && (
            <Suspense
              fallback={<p role="status">학습 자료를 불러오는 중입니다.</p>}
            >
              <GuidePage
                algorithm={guideAlgorithm}
                onSelect={setGuideAlgorithm}
                onExperiment={(a, presetId, event, experimentParams, input) => {
                  changeAlgorithm(a);
                  playOnArrival(!event);
                  if (input) {
                    showOwnData(false);
                    setStructuredRequest({
                      algorithm: a,
                      data: input,
                      params: experimentParams,
                      event,
                    });
                    go("structured");
                    return;
                  }
                  if (experimentParams) setParams(experimentParams);
                  if (presetId) choose(presetId);
                  setGuideEvent(event ?? null);
                  go("lab");
                }}
                onCompare={(pair, presetId) => {
                  setCompareAlgorithms([...pair, "GMM", "AGNES"]);
                  setCompareCount(2);
                  choose(presetId);
                  location.hash = "#compare";
                  setPage("compare");
                }}
              />
            </Suspense>
          )}
          <input
            ref={file}
            type="file"
            hidden
            accept=".json,.csv"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                const imported = importData(await f.text());
                ownPoints();
                showOwnData(false);
                editor.commit({
                  points: imported,
                  preset: "",
                  options: editor.value.options,
                });
                setDataOptions({ ...editor.value.options });
                setSelection([]);
                setNotice("데이터를 가져왔습니다.");
              } catch (error) {
                setNotice(
                  error instanceof Error ? error.message : String(error),
                );
              }
              e.target.value = "";
            }}
          />
          {offerOwn && !notice && isLab && (
            <div className="toast" role="status">
              추천 데이터로 바꿨어요
              <button onClick={bringOwnData}>내 데이터로 보기</button>
              <button aria-label="알림 닫기" onClick={() => setOfferOwn(false)}>
                <X size={16} />
              </button>
            </div>
          )}
          {notice && (
            <div className="toast" role="status">
              {notice}
              <button aria-label="알림 닫기" onClick={() => setNotice("")}>
                <X size={16} />
              </button>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
function MiniPlot({ id }: { id: string }) {
  const points = useMemo(
    () => dataset(id, { ...dataDefaults, count: 60 }),
    [id],
  );
  return (
    <svg className="mini-plot" viewBox="0 0 240 125" aria-hidden="true">
      <defs>
        <pattern
          id={`grid-${id}`}
          width="24"
          height="24"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M24 0H0V24"
            fill="none"
            stroke={field.grid}
            strokeWidth=".7"
          />
        </pattern>
      </defs>
      <rect width="240" height="125" fill={`url(#grid-${id})`} />
      {points.map((p, i) => (
        <circle
          key={i}
          cx={20 + p.x * 200}
          cy={5 + (1 - p.y) * 115}
          r="2.6"
          fill={palette[(p.label ?? i % 3) % 8]}
          opacity=".85"
        />
      ))}
    </svg>
  );
}
