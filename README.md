<div align="center">

<a href="https://oyueo-mm.github.io/ClusterLab/">
  <img src="docs/readme/hero.webp" alt="같은 데이터를 K-Means, DBSCAN, GMM, Mean Shift가 동시에 군집화하는 ClusterLab 홈 화면" width="100%" />
</a>

# ClusterLab

**같은 점, 다른 답. 군집화 알고리즘 57가지의 실제 계산을 한 단계씩 되감아 보는 지도책**

[**바로 실행하기 →**](https://oyueo-mm.github.io/ClusterLab/) &nbsp;·&nbsp; [알고리즘 도감](https://oyueo-mm.github.io/ClusterLab/#/catalog) &nbsp;·&nbsp; [K-Means 실험실](https://oyueo-mm.github.io/ClusterLab/#/lab/K-Means) &nbsp;·&nbsp; [개발 문서](#문서)

![실행 엔진 57개](https://img.shields.io/badge/실행_엔진-57개-14171f?style=flat-square)
![React 19](https://img.shields.io/badge/React-19-12946d?style=flat-square)
![TypeScript 5.9](https://img.shields.io/badge/TypeScript-5.9-1677e0?style=flat-square)
![서버 없음](https://img.shields.io/badge/서버-없음-d06200?style=flat-square)

</div>

화면의 움직임은 미리 만든 애니메이션이 아닙니다. 브라우저의 Web Worker가 알고리즘을 실제로 계산하고, 그 연산 기록(Trace)을 재생합니다. 그래서 어느 단계에서든 멈추고, 뒤로 가고, 파라미터를 바꿔 다시 계산할 수 있습니다.

## 무엇을 할 수 있나요

### 실험실: 계산을 재생하고 되감기

<img src="docs/readme/lab.webp" alt="K-Means 실험실. 옅은 도면 위에 세 군집의 영역과 중심점이 그려져 있고 오른쪽에 설정 패널이 있다" width="100%" />

거리 계산, 할당, 중심 이동을 이벤트 하나씩 살펴봅니다. 타임라인의 막대는 그 단계에서 소속이 바뀐 점의 수라서, 어디로 건너뛰어야 할지 먼저 보입니다. 끝까지 재생하면 찾은 군집 수를 알려 주고, 같은 점으로 다음 알고리즘을 이어서 해볼 수 있습니다. 데이터 점은 캔버스에서 바로 추가하고 옮길 수 있고, CSV와 JSON도 가져올 수 있습니다.

### 도감: 57개 알고리즘을 움직이는 미리보기로

<img src="docs/readme/catalog.webp" alt="알고리즘 도감. 각 카드에 실제 계산 결과 미리보기가 있다" width="100%" />

아홉 계열로 나뉜 선반에서 고르거나 이름으로 찾습니다. `미니 배치`, `fcm`, `kmns`처럼 한국어나 줄임말로 적어도 됩니다. “군집 수 자동 결정”, “노이즈 지원”처럼 필요한 성질로 거를 수도 있습니다.

### 찾기: 데이터의 생김새에서 시작

알고리즘 이름을 몰라도 됩니다. 홈에서 “휘거나 길게 이어진다”처럼 데이터 모양을 고르면 어울리는 알고리즘을 실제 계산과 함께 보여 줍니다. 어느 화면에서든 <kbd>/</kbd> 를 누르면 검색이 열립니다.

| 키 (실험실) | 동작 |
| --- | --- |
| <kbd>Space</kbd> | 재생·일시정지 |
| <kbd>←</kbd> <kbd>→</kbd> | 한 단계 뒤로·앞으로 |

<table>
<tr>
<td width="50%"><img src="docs/readme/compare.webp" alt="K-Means와 DBSCAN을 나란히 비교하는 화면" /></td>
<td width="50%"><img src="docs/readme/guide.webp" alt="K-Means 수학 가이드 화면" /></td>
</tr>
<tr>
<td><b>비교</b><br/>같은 데이터에 최대 4개 알고리즘을 나란히 실행합니다.</td>
<td><b>수학 가이드</b><br/>직관, 수식, 손계산 예제, 복잡도, 한계와 참고 문헌을 기초·심화로 나눠 읽습니다.</td>
</tr>
</table>

## 수록 알고리즘

| 계열 | 수 | 알고리즘 |
| --- | ---: | --- |
| 중심·대표점 | 13 | K-Means · PAM · Bisecting K-Means · K-Medians · Mini-Batch K-Means · CLARA · CLARANS · X-Means · G-Means · Dip-Means · DP-Means · K-Modes · K-Prototypes |
| 밀도 | 6 | DBSCAN · HDBSCAN · OPTICS · Mean Shift · Density Peaks · DenStream |
| 계층 | 5 | AGNES · DIANA · ROCK · BIRCH · CURE |
| 그래프·네트워크 | 11 | Spectral Clustering · Affinity Propagation · Louvain · Leiden · Label Propagation · Girvan–Newman · Markov Clustering · Greedy Modularity (CNM) · Fluid Communities · Walktrap · Clique Percolation |
| 퍼지·제약 | 6 | Fuzzy C-Means · Possibilistic C-Means · Fuzzy Possibilistic C-Means · COP-KMeans · PCKMeans · MPCKMeans |
| 격자·부분공간 | 2 | CLIQUE · PROCLUS |
| 확률·혼합모델 | 4 | GMM · Bernoulli Mixture · Poisson Mixture · Multinomial Mixture |
| 신경망·경쟁 학습 | 4 | SOM · LVQ · Neural Gas · Growing Neural Gas |
| 시계열·행렬·순차 | 6 | K-Shape · Bimax · Cheng–Church Biclustering · BSAS · MBSAS · TTSAS |

아직 실행할 수 없는 후보 75개는 도감 맨 아래에 따로 접어 두었습니다. 알고리즘별 정의와 지원 범위는 [등록 현황](docs/ALGORITHM_REGISTRY.md)에 있습니다.

## 로컬에서 실행하기

Node.js 22가 필요합니다. CI도 같은 버전을 씁니다.

```sh
npm ci
npm run dev
```

브라우저에서 <http://127.0.0.1:5173/ClusterLab/> 을 엽니다.

| 명령 | 하는 일 |
| --- | --- |
| `npm run build` | 타입 검사 후 프로덕션 빌드 |
| `npm test` | 단위 테스트와 독립 수치 검산 (Vitest) |
| `npm run test:e2e` | 데스크톱·모바일 브라우저 테스트 (Playwright). 처음 한 번 `npx playwright install chromium`이 필요합니다 |
| `npm run lint` | ESLint |

## 어떻게 동작하나요

```mermaid
flowchart LR
  A[데이터·파라미터] --> B[Web Worker<br/>알고리즘 엔진]
  B --> C[Trace<br/>연산 이벤트 기록]
  C --> D[재생 시계]
  D --> E[Canvas 도면]
  C --> F[분석·수학 가이드]
```

```
src/engine/       알고리즘, Trace 기록과 복원, Worker
src/animation/    재생 시계, Canvas 렌더러, 미리보기
src/components/   도면, 재생 컨트롤, 분석, 도감, 가이드
src/lab/          실험실 작업 공간
src/data/         데이터셋, 추천 구성, 교재
src/styles/       색·서체·간격과 화면별 스타일
tests/            브라우저 테스트
```

## 디자인

화면은 흰 종이와 먹색뿐이고, **색은 군집에만 씁니다.** 색이 보이면 그것은 알고리즘이 낸 답입니다. 군집은 지도의 나라처럼 영역으로 칠합니다.

조작 방식은 존 야블론스키의 『UX/UI의 10가지 심리학 법칙』(*Laws of UX*)을 기준으로 정했습니다.

| 법칙 | ClusterLab에서 |
| --- | --- |
| 제이콥 | 상단 메뉴와 휴대전화 하단 탭, 영상 플레이어와 같은 재생 조작과 단축키 |
| 피츠 | 주요 조작은 44px 이상, 카드 전체가 클릭 영역, 숫자 입력 옆에 슬라이더 |
| 힉 | 메뉴는 도감·비교·데이터 셋, 첫 질문은 57개 이름 대신 여섯 가지 모양 |
| 밀러 | 도감과 가이드 목차를 아홉 계열로 묶어 한 번에 볼 양을 줄임 |
| 포스텔 | 한국어, 줄임말, 글자를 건너뛴 검색어도 받아들임 |
| 피크엔드 | 재생이 끝나면 결과를 요약하고 다음 실험을 제안 |
| 심미적 사용성 | 서체 하나, 정해진 색과 간격을 모든 화면에 적용 |
| 폰 레스토프 | 가장 중요한 행동 하나만 검게 채움 |
| 테슬러 | 데이터와 파라미터 추천값을 앱이 먼저 채우고, 고급 설정은 접어 둠 |
| 도허티 | 누르는 즉시 반응하고, 무거운 계산은 Worker로 분리 |

군집 색 8개는 적록 색각 이상을 시뮬레이션해도 이웃한 색이 구분되고, 도면 위에서 명암비 3:1을 넘습니다. 점 주위에 칠한 영역은 실제 할당 라벨을 따라가지만, 알고리즘이 계산한 경계선은 아닙니다.

## 알아둘 한계

- 사용자 데이터는 브라우저에만 저장됩니다. 서버로 보내지 않습니다.
- 큰 데이터에서는 이벤트 기록 간격을 넓히거나 화면에 일부 점만 그릴 수 있습니다. 계산은 항상 전체 입력으로 합니다.
- 이 프로젝트의 엄격한 기준으로 “완전 구현 인증”을 받은 알고리즘은 아직 없습니다. 현재 검증 범위는 [검증 기록](docs/VALIDATION.md)에 있습니다.
- 자동 브라우저 테스트의 결과이며, 실제 휴대전화의 성능을 보장하지 않습니다.

## 문서

| 읽고 싶은 것 | 문서 |
| --- | --- |
| 구조와 Trace 설계 | [ARCHITECTURE](docs/ARCHITECTURE.md) |
| 지원하는 데이터와 파일 형식 | [DATA_FORMATS](docs/DATA_FORMATS.md) |
| 알고리즘별 추천 데이터셋 | [DATASET_RECOMMENDATIONS](docs/DATASET_RECOMMENDATIONS.md) |
| 성능 측정 | [PERFORMANCE](docs/PERFORMANCE.md) |
| 앞으로의 계획 | [MASTER_PLAN](docs/MASTER_PLAN.md) |
| 버전별 변경과 검증 이력 | [이전 README](docs/README_HISTORY.md) · [PROGRESS](docs/PROGRESS.md) |

서체는 Pretendard(SIL OFL 1.1)입니다. 제3자 고지는 [THIRD_PARTY_NOTICES](THIRD_PARTY_NOTICES.md)를 보세요.
