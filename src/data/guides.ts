import type { Algorithm } from "../engine/types";
import type { MoreId } from "../engine/more/ids";
import type { nextLessons } from "./lessons/next";
import type { Lesson } from "./lessons/types";
import { algorithmFamilies } from "./algorithmFamilies";
/** Brief introductions; full structured textbook lives in lessons/. */
export interface Guide {
  family: string;
  intro: string;
  steps: string[];
  pros: string;
  cons: string;
}
type Written = Exclude<Algorithm, MoreId | keyof typeof nextLessons>;
/** Later lessons carry their own introduction. */
export const guideOf = (algorithm: Algorithm, lesson: Lesson): Guide =>
  written[algorithm as Written] ?? {
    family: algorithmFamilies[algorithm],
    intro: lesson.purpose,
    steps: lesson.operations.map((op) => op.title),
    pros: lesson.analogy,
    cons: lesson.complexity.cost,
  };
const written: Record<Written, Guide> = {
  "K-Medians": {
    family: "중앙값·L1",
    intro:
      "각 점을 L1 거리가 가장 작은 중심에 배정하고 좌표별 실제 중앙값으로 중심을 갱신합니다.",
    steps: [
      "시드 초기화",
      "Manhattan 할당",
      "좌표별 중앙값",
      "L1 목적함수와 수렴",
    ],
    pros: "평균보다 극단값의 영향을 줄입니다.",
    cons: "거리와 중앙값 정의는 L1 목적함수에 맞춰야 하며 K와 초기값에 민감합니다.",
  },
  "Mini-Batch K-Means": {
    family: "미니배치 중심",
    intro:
      "전체 데이터를 시드로 섞은 뒤 미니배치마다 중심별 누적 방문 수로 실제 학습률을 정해 갱신합니다.",
    steps: [
      "중심 초기화",
      "현재 배치 할당",
      "방문 횟수·중심 갱신",
      "전체 입력 평가와 최종 할당",
    ],
    pros: "한 번의 갱신에서 작은 배치를 사용합니다.",
    cons: "확률적 최적화이며 전체 Lloyd 반복과 같은 경로나 단조 감소를 보장하지 않습니다.",
  },
  CLARA: {
    family: "표본 메도이드",
    intro:
      "여러 표본에서 PAM 대표점을 찾고 모든 입력의 거리 비용을 평가해 최선 대표를 선택합니다.",
    steps: [
      "시드 표본",
      "표본 PAM BUILD/SWAP",
      "전체 데이터 비용",
      "최선 대표·전체 할당",
    ],
    pros: "대표점 탐색 공간을 줄입니다.",
    cons: "표본 밖의 최선 대표를 놓칠 수 있습니다. 탐색은 표본이고 평가와 할당은 전체입니다.",
  },
  CLARANS: {
    family: "무작위 메도이드",
    intro:
      "메도이드 집합의 무작위 이웃 교환을 실제 전체 입력 거리합으로 평가하는 국소 탐색입니다.",
    steps: [
      "무작위 재시작",
      "교환 이웃 제안",
      "전체 비용 감소 시 수용",
      "연속 거절 또는 재시작 한도",
    ],
    pros: "모든 교환의 전수 검사를 줄입니다.",
    cons: "무작위로 일부 이웃을 탐색하므로 전역 최적을 보장하지 않습니다.",
  },

  "Spectral Clustering": {
    family: "그래프·스펙트럴",
    intro:
      "원본 전체 차원에서 유사도 그래프를 만들거나 실제 가중 그래프를 입력받아 라플라시안 고유벡터 공간에서 군집화합니다.",
    steps: [
      "유사도 그래프",
      "라플라시안",
      "고유해 잔차 검증",
      "고유벡터 임베딩과 실제 K-Means",
    ],
    pros: "비볼록 구조를 그래프 연결성으로 표현합니다.",
    cons: "그래프 생성과 K에 민감하며 현재 고유해법은 밀집 행렬을 사용합니다.",
  },
  "Affinity Propagation": {
    family: "메시지·대표점",
    intro:
      "모든 점을 대표점 후보로 두고 실제 responsibility·availability 메시지를 교환합니다.",
    steps: [
      "유사도와 preference",
      "책임 메시지",
      "가용성 메시지",
      "대표점 안정성 검사",
    ],
    pros: "K를 직접 정하지 않고 관측점 대표를 선택합니다.",
    cons: "Preference와 damping에 민감하고 진동·미수렴이 가능합니다.",
  },
  "Density Peaks / CFSFDP": {
    family: "밀도 봉우리",
    intro:
      "밀도 ρ와 상위 밀도 순위 점까지의 거리 δ로 중심을 고르고 부모 경로를 따라 소속을 전파합니다.",
    steps: ["밀도 계산", "상위 밀도 순위 부모", "ρδ 중심 선택", "할당과 halo"],
    pros: "결정 그래프로 실제 중심 후보를 관찰할 수 있습니다.",
    cons: "앱은 명시적 K 선택 변형이며 거리 척도와 동률에 민감합니다.",
  },
  CURE: {
    family: "대표점 계층",
    intro:
      "군집의 흩어진 대표점을 선택하고 평균 쪽으로 축소한 뒤 대표점 간 최근접 거리로 병합합니다.",
    steps: ["대표점 선택", "평균 쪽 축소", "최근접 군집 병합", "대표점 재선택"],
    pros: "하나의 평균보다 군집 모양을 다양하게 표현합니다.",
    cons: "현재 전체 데이터 기본 절차는 큰 입력에서 느립니다. 표본 모드는 구현하지 않았습니다.",
  },
  "Neural Gas": {
    family: "경쟁 프로토타입",
    intro:
      "입력까지의 거리 순위에 따라 모든 뉴런을 갱신하는 실제 경쟁 학습입니다.",
    steps: ["뉴런 초기화", "거리 순위", "순위 이웃 갱신", "양자화 오차와 BMU"],
    pros: "고정 격자 없이 데이터 분포를 양자화합니다.",
    cons: "최종 BMU는 군집 추출 결과와 다르며 뉴런 수와 annealing에 민감합니다.",
  },
  "Growing Neural Gas": {
    family: "성장 프로토타입",
    intro:
      "승자 경쟁, 간선 노화·삭제, 오차 누적과 뉴런 삽입으로 프로토타입 네트워크를 학습합니다.",
    steps: [
      "승자·2등 탐색",
      "오차와 가중치 갱신",
      "간선 생성·노화·삭제",
      "오차 기반 뉴런 삽입",
    ],
    pros: "모델 용량과 연결이 실제 학습 중 변합니다.",
    cons: "뉴런 BMU와 연결 성분의 군집 추출은 다릅니다. 학습 설정에 민감합니다.",
  },

  "Fuzzy C-Means": {
    family: "퍼지 중심 기반",
    intro:
      "각 점의 소속도 합을 1로 유지하며 소속도 갱신과 가중평균을 교대 최적화합니다. 소속도는 사후확률이 아닙니다.",
    steps: [
      "시드 소속도 초기화",
      "u의 m승으로 가중평균",
      "거리로 소속도 갱신",
      "소속도 변화로 수렴 판정",
    ],
    pros: "경계의 모호함을 표현합니다.",
    cons: "K와 m에 민감하고 구형 군집을 선호합니다.",
  },
  "Bisecting K-Means": {
    family: "하향식 중심 기반",
    intro:
      "SSE가 가장 큰 잎을 선택하고 실제 2-Means를 수행해 K개의 잎까지 분할합니다.",
    steps: ["전체 평균", "최대 SSE 잎 선택", "2-Means 반복", "분할 확정"],
    pros: "분할 계층을 관찰할 수 있습니다.",
    cons: "초기값과 분할 순서에 민감합니다. 구분 불가능한 중복점은 분할하지 않습니다.",
  },
  "Mean Shift": {
    family: "밀도 모드 탐색",
    intro:
      "각 원본 점에서 시작한 중심 후보가 Bandwidth 안의 데이터 평균으로 이동합니다. 수렴 후보를 밀도순으로 정리해 가까운 모드를 통합하고 최근접 모드에 데이터를 할당합니다. K는 필요하지 않습니다.",
    steps: [
      "모든 원본 데이터를 고유 ID의 중심 후보로 사용",
      "Flat kernel 반경 안의 원본 데이터 탐색",
      "이웃 평균과 이동 거리 계산",
      "평균으로 이동하며 경로 기록",
      "이동 거리 ≤ 0.001 × Bandwidth 또는 반복 한도에서 종료",
      "밀도 내림차순·좌표 역순으로 정리하고 Bandwidth 이내 중복 모드 제거",
      "최근접 유지 모드에 모든 점 할당 (cluster_all=true)",
    ],
    pros: "K를 지정하지 않고 데이터의 밀도 봉우리를 찾습니다. 후보가 실제 이웃 평균으로 움직이는 과정을 관찰할 수 있습니다.",
    cons: "Bandwidth에 민감하며 모든 점을 초기 후보로 쓰면 계산·이벤트 기록량이 큽니다. 반복 한도 도달은 수렴과 다르게 표시합니다.",
  },
  "K-Means": {
    family: "중심 기반",
    intro:
      "가장 가까운 중심에 점을 할당하고 군집 평균으로 중심을 이동합니다. 두 계산을 반복해 거리 제곱합을 줄입니다.",
    steps: [
      "K-Means++ 또는 무작위 초기화",
      "거리 계산 및 최근접 할당",
      "군집 평균으로 중심 이동",
      "할당 수렴 또는 반복 한도에서 종료",
    ],
    pros: "빠르고 대표 중심을 이해하기 쉽습니다.",
    cons: "K를 지정해야 하고 이상치와 초기값에 민감합니다.",
  },
  DBSCAN: {
    family: "밀도 기반",
    intro:
      "ε 이웃이 MinPts 이상인 핵심점에서 밀도 도달 가능한 점으로 군집을 확장합니다. 자기 자신을 이웃 수에 포함합니다.",
    steps: [
      "ε 이웃 검색",
      "MinPts로 핵심점 판정",
      "큐로 이웃을 연속 확장",
      "핵심점에 연결되지 않은 점은 노이즈",
    ],
    pros: "군집 수 없이 비선형 군집과 노이즈를 찾습니다.",
    cons: "서로 다른 밀도에 하나의 ε를 적용하기 어렵습니다.",
  },
  HDBSCAN: {
    family: "계층적 밀도",
    intro:
      "Core distance와 mutual reachability MST에서 밀도 계층을 만든 뒤 안정적인 가지를 선택합니다.",
    steps: [
      "자기 자신 포함 min_samples번째 거리 계산",
      "Mutual reachability 및 Prim MST",
      "같은 가중치 연결을 함께 제거해 계층 생성",
      "min_cluster_size 미만 가지 축약",
      "안정도 기반 EOM 또는 leaf 선택",
    ],
    pros: "서로 다른 밀도와 노이즈를 함께 다룹니다.",
    cons: "루트 단일 군집을 선택하지 않습니다. 중복 좌표의 λ는 유한 상한을 사용합니다.",
  },
  AGNES: {
    family: "상향식 계층",
    intro:
      "각 점에서 시작해 가장 가까운 두 군집을 병합하고 전체 계층에서 K개 군집을 추출합니다.",
    steps: [
      "단일 점 군집 생성",
      "Linkage로 군집 거리 비교",
      "최소 거리 쌍 병합 및 높이 기록",
      "전체 덴드로그램에서 K로 절단",
    ],
    pros: "여러 군집 수를 하나의 계층으로 설명합니다.",
    cons: "재계산 비용이 크며 Ward는 Euclidean 거리만 가능합니다.",
  },
  DIANA: {
    family: "하향식 계층",
    intro:
      "직경이 가장 큰 군집에서 가장 이질적인 점으로 splinter를 만들고 더 가까운 점들을 이동합니다.",
    steps: [
      "전체를 한 군집으로 시작",
      "최대 직경 군집 선택",
      "평균 비유사도 최대 점으로 splinter 생성",
      "평균 거리 차이가 양수인 점 이동",
      "목표 군집 수에서 종료",
    ],
    pros: "전체에서 세부 구조로 내려가는 해석이 쉽습니다.",
    cons: "직경과 평균 거리 계산이 비쌉니다.",
  },
  SOM: {
    family: "위상 학습",
    intro:
      "최근접 BMU와 격자 이웃 뉴런을 함께 이동시켜 데이터 위상을 학습합니다.",
    steps: [
      "2D 격자 가중치 초기화",
      "BMU 탐색",
      "Gaussian 격자 이웃 함수 계산",
      "학습률·반경 감소 및 가중치 갱신",
      "Quantization Error와 U-Matrix 확인",
    ],
    pros: "그물 변형으로 연속적인 위상을 이해할 수 있습니다.",
    cons: "뉴런 번호가 곧바로 의미 있는 군집은 아닙니다.",
  },
  LVQ: {
    family: "지도 프로토타입",
    intro:
      "정답 클래스를 사용해 최근접 프로토타입을 학습합니다. 맞으면 당기고 틀리면 밀어냅니다.",
    steps: [
      "클래스별 프로토타입 초기화",
      "입력 및 승자 탐색",
      "정답 클래스 비교",
      "일치하면 당김, 불일치하면 밀어냄",
      "학습률 감소 및 훈련 정확도 측정",
    ],
    pros: "프로토타입과 결정경계로 분류 동작을 설명합니다.",
    cons: "라벨이 필수입니다. 훈련 정확도는 일반화 성능을 뜻하지 않습니다.",
  },
  OPTICS: {
    family: "밀도 순서",
    intro:
      "Core distance와 reachability 우선순위로 방문 순서를 만들고 도달 거리 그래프에서 밀도 구조를 읽습니다.",
    steps: [
      "max_eps 이웃과 core distance",
      "최소 reachability 점 우선 방문",
      "이웃 도달 거리 및 predecessor 갱신",
      "Ordering 및 Plot 기록",
      "ε-cut 또는 Xi steep-area 군집 추출",
    ],
    pros: "하나의 ε보다 많은 밀도 구조를 보존합니다.",
    cons: "Xi와 ε-cut은 다른 추출 방법입니다. Xi는 작은 골짜기에도 민감할 수 있습니다.",
  },
  PAM: {
    family: "대표점 기반",
    intro:
      "실제 데이터만 medoid로 사용합니다. BUILD 후 모든 medoid와 비medoid 교환을 평가합니다.",
    steps: [
      "BUILD 또는 무작위 medoid 선택",
      "최근접 medoid 할당",
      "모든 SWAP 후보 비용 평가",
      "가장 유리한 교환 수행",
      "개선이 없으면 종료",
    ],
    pros: "평균보다 이상치에 강하고 실제 관측점을 대표로 보여줍니다.",
    cons: "정확한 SWAP 전수 탐색은 비싸며 기록량이 많습니다.",
  },
  ROCK: {
    family: "범주형 링크",
    intro:
      "범주형 Jaccard 이웃의 공통 이웃 Link로 goodness를 계산해 최대 점수 군집을 병합합니다.",
    steps: [
      "attribute=value 집합 Jaccard 계산",
      "θ 이상 이웃 그래프 생성",
      "공통 이웃 Link 계산",
      "크기 보정 goodness 최대 병합",
      "K 또는 양의 Link 소진 시 종료",
    ],
    pros: "수치 좌표로 표현하기 어려운 범주형 관계를 다룹니다.",
    cons: "θ에 민감합니다. 좌표는 표시용이며 features만 계산에 사용합니다.",
  },
  GMM: {
    family: "확률 모델",
    intro:
      "Gaussian별 확률을 계산하는 E-step과 평균·공분산·혼합비를 갱신하는 M-step을 반복합니다.",
    steps: [
      "Gaussian 파라미터 초기화",
      "Log-sum-exp E-step",
      "평균·공분산·혼합계수 M-step",
      "로그우도 수렴 확인",
      "최종 파라미터로 확률 재계산",
    ],
    pros: "타원형 모양과 경계의 불확실성을 표현합니다.",
    cons: "성분 수와 초기값에 민감하며 특이 공분산에 주의해야 합니다.",
  },
  BIRCH: {
    family: "CF-Tree",
    intro:
      "N·LS·SS 통계로 부분 군집을 요약해 균형 CF-Tree에 삽입합니다. 반경과 노드 용량을 별도로 검사합니다.",
    steps: [
      "최근접 CF를 따라 leaf 탐색",
      "흡수 후 반경 ≤ T면 통계 합산",
      "초과하면 새 CF 항목 생성",
      "용량 초과 시 가장 먼 CF 씨앗으로 분할",
      "선택적 CF 가중 Ward 최종 병합",
    ],
    pros: "원시 데이터보다 작은 통계 요약을 유지합니다.",
    cons: "입력 순서와 threshold에 민감하며 외부 메모리 재구축은 제공하지 않습니다.",
  },
};
