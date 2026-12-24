<div align="center">

<a href="https://oyueo-mm.github.io/ClusterLab/">
  <img src="docs/readme/hero.webp" alt="같은 데이터를 K-Means, DBSCAN, GMM, Mean Shift가 동시에 군집화하는 ClusterLab 홈 화면" width="100%" />
</a>

# ClusterLab

**점들이 어떻게 군집이 되는지, 실제 계산을 한 단계씩 되감으며 보는 군집화 알고리즘 백과사전**

[**바로 실행하기 →**](https://oyueo-mm.github.io/ClusterLab/) &nbsp;·&nbsp; [알고리즘 도감](https://oyueo-mm.github.io/ClusterLab/#/catalog) &nbsp;·&nbsp; [K-Means 실험실](https://oyueo-mm.github.io/ClusterLab/#/lab/K-Means) &nbsp;·&nbsp; [개발 문서](#문서)

![실행 엔진 57개](https://img.shields.io/badge/실행_엔진-57개-17392d?style=flat-square)
![React 19](https://img.shields.io/badge/React-19-25a37e?style=flat-square)
![TypeScript 5.9](https://img.shields.io/badge/TypeScript-5.9-1d8ef5?style=flat-square)
![서버 없음](https://img.shields.io/badge/서버-없음-cc7200?style=flat-square)

</div>

화면의 움직임은 미리 만든 애니메이션이 아닙니다. 브라우저의 Web Worker가 알고리즘을 실제로 계산하고, 그 연산 기록(Trace)을 재생합니다. 그래서 어느 단계에서든 멈추고, 뒤로 가고, 파라미터를 바꿔 다시 계산할 수 있습니다.

## 무엇을 할 수 있나요

### 실험실: 계산을 재생하고 되감기

<img src="docs/readme/lab.webp" alt="K-Means 실험실. 가운데 관측판에 세 군집과 중심점, 오른쪽에 파라미터 패널이 있다" width="100%" />

거리 계산, 할당, 중심 이동을 이벤트 하나씩 살펴봅니다. 데이터 점은 캔버스에서 바로 추가하고 옮길 수 있고, CSV와 JSON도 가져올 수 있습니다.

### 도감: 57개 알고리즘을 움직이는 미리보기로

<img src="docs/readme/catalog.webp" alt="알고리즘 도감. 각 카드에 실제 계산 결과 미리보기가 있다" width="100%" />

이름, 한국어 별칭, 입력 유형, 학습 목표로 찾습니다. “군집 수 자동 결정”, “노이즈 지원”처럼 필요한 성질로 거를 수도 있습니다.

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

추가 후보 75개는 도감에 “미구현”으로 구분해 표시합니다. 알고리즘별 정의와 지원 범위는 [등록 현황](docs/ALGORITHM_REGISTRY.md)에 있습니다.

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
  D --> E[Canvas 관측판]
  C --> F[분석·수학 가이드]
```

```
src/engine/       알고리즘, Trace 기록과 복원, Worker
src/animation/    재생 시계, Canvas 렌더러, 미리보기
src/components/   관측판, 재생 컨트롤, 분석, 도감, 가이드
src/lab/          실험실 작업 공간
src/data/         데이터셋, 추천 구성, 교재
src/design.css    색·서체·표면을 정의하는 디자인 시스템
tests/            브라우저 테스트
```

### 디자인 원칙

- **계산하는 곳은 짙은 숲색 관측판, 읽는 곳은 흰 종이.** 어느 화면에서든 알고리즘이 도는 자리를 바로 알 수 있습니다.
- **군집 색은 검증한 8색.** 이웃한 색은 적록 색각 이상을 시뮬레이션해도 구분되고, 관측판과 흰 바탕 모두에서 명암비 3:1을 넘습니다.
- **색 번짐은 장식입니다.** 점 주위의 은은한 빛은 실제 할당 라벨을 따라가지만, 계산된 군집 경계를 뜻하지 않습니다.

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

서체는 Black Han Sans와 Pretendard(SIL OFL 1.1)입니다. 제3자 고지는 [THIRD_PARTY_NOTICES](THIRD_PARTY_NOTICES.md)를 보세요.
