<div align="center">

<a href="https://oyueo-mm.github.io/ClusterLab/">
  <img src="docs/readme/hero.webp" alt="K-Means, DBSCAN, GMM, Mean Shift가 같은 점을 동시에 군집화하는 홈 화면" width="100%" />
</a>

# ClusterLab

**군집화 알고리즘 도감 & 시뮬레이션**

알고리즘 57가지가 점을 나누는 과정을 한 단계씩 재생하고 되감아 봅니다.

[**도감**](https://oyueo-mm.github.io/ClusterLab/#/catalog) &nbsp;·&nbsp; [**시뮬레이션**](https://oyueo-mm.github.io/ClusterLab/#/lab/K-Means) &nbsp;·&nbsp; [비교](https://oyueo-mm.github.io/ClusterLab/#/compare)

</div>

## 도감

<img src="docs/readme/catalog.webp" alt="움직이는 카드로 정리한 알고리즘 도감" width="100%" />

카드마다 실제 계산 결과가 움직입니다. `미니 배치`, `fcm`, `kmns`처럼 줄여 적어도 찾습니다.

## 시뮬레이션

<img src="docs/readme/lab.webp" alt="K-Means가 세 군집을 찾은 시뮬레이션 화면" width="100%" />

미리 만든 애니메이션이 아니라, 브라우저가 계산한 기록을 그대로 재생합니다. 처음 몇 단계는 천천히, 반복은 빠르게 지나갑니다. 점과 파라미터를 바꾸면 바로 다시 계산합니다.

<kbd>Space</kbd> 재생 &nbsp; <kbd>←</kbd> <kbd>→</kbd> 한 단계 &nbsp; <kbd>/</kbd> 알고리즘 찾기

<table>
<tr>
<td width="50%"><img src="docs/readme/compare.webp" alt="K-Means와 DBSCAN 비교" /></td>
<td width="50%"><img src="docs/readme/guide.webp" alt="K-Means 수학 가이드" /></td>
</tr>
<tr>
<td align="center"><b>비교</b></td>
<td align="center"><b>수학 가이드</b></td>
</tr>
</table>

## 수록 알고리즘

| 계열 | 알고리즘 |
| --- | --- |
| 중심·대표점 | K-Means · PAM · Bisecting K-Means · K-Medians · Mini-Batch K-Means · CLARA · CLARANS · X-Means · G-Means · Dip-Means · DP-Means · K-Modes · K-Prototypes |
| 밀도 | DBSCAN · HDBSCAN · OPTICS · Mean Shift · Density Peaks · DenStream |
| 계층 | AGNES · DIANA · ROCK · BIRCH · CURE |
| 그래프·네트워크 | Spectral Clustering · Affinity Propagation · Louvain · Leiden · Label Propagation · Girvan–Newman · Markov Clustering · Greedy Modularity (CNM) · Fluid Communities · Walktrap · Clique Percolation |
| 퍼지·제약 | Fuzzy C-Means · Possibilistic C-Means · Fuzzy Possibilistic C-Means · COP-KMeans · PCKMeans · MPCKMeans |
| 격자·부분공간 | CLIQUE · PROCLUS |
| 확률·혼합모델 | GMM · Bernoulli Mixture · Poisson Mixture · Multinomial Mixture |
| 신경망·경쟁 학습 | SOM · LVQ · Neural Gas · Growing Neural Gas |
| 시계열·행렬·순차 | K-Shape · Bimax · Cheng–Church Biclustering · BSAS · MBSAS · TTSAS |

## 개발

Node.js 22

```sh
npm ci
npm run dev
```

```
src/engine/       알고리즘과 계산 기록
src/animation/    재생과 그리기
src/components/   도감, 재생 컨트롤, 분석, 가이드
src/lab/          시뮬레이션 작업 공간
src/data/         데이터셋과 교재
```

[구조](docs/ARCHITECTURE.md) · [데이터 형식](docs/DATA_FORMATS.md) · [검증 범위와 한계](docs/VALIDATION.md) · [변경 이력](docs/README_HISTORY.md)

점 주위의 색 영역은 실제 할당을 따라가지만, 알고리즘이 계산한 경계선은 아닙니다. 군집이 많은 단계에서는 같은 색이 다시 쓰일 수 있습니다.

<sub>서체 Pretendard (SIL OFL 1.1) · <a href="THIRD_PARTY_NOTICES.md">제3자 고지</a></sub>
