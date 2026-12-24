<div align="center">

<a href="https://oyueo-mm.github.io/ClusterLab/">
  <img src="docs/readme/hero.webp" alt="K-Means, DBSCAN, GMM, Mean Shift가 같은 점을 동시에 군집화하는 홈 화면" width="100%" />
</a>

# ClusterLab

**군집화 알고리즘 도감 & 시뮬레이션**

알고리즘 226가지가 점을 나누는 과정을 한 단계씩 재생하고 되감아 봅니다.

[**도감**](https://oyueo-mm.github.io/ClusterLab/#/catalog) &nbsp;·&nbsp; [**시뮬레이션**](https://oyueo-mm.github.io/ClusterLab/#/lab/K-Means) &nbsp;·&nbsp; [비교](https://oyueo-mm.github.io/ClusterLab/#/compare)

</div>

## 도감

<img src="docs/readme/catalog.webp" alt="움직이는 카드로 정리한 알고리즘 도감" width="100%" />

카드마다 실제 계산 결과가 움직입니다. `미니 배치`, `fcm`, `kmns`처럼 줄여 적어도 찾습니다.

## 시뮬레이션

<img src="docs/readme/lab.webp" alt="K-Means가 세 군집을 찾은 시뮬레이션 화면" width="100%" />

미리 만든 애니메이션이 아니라, 브라우저가 계산한 기록을 그대로 재생합니다. 처음 몇 단계는 천천히, 반복은 빠르게 지나갑니다. 빈 화면에 점을 찍거나 파라미터를 바꾸면 결과가 바로 바뀝니다.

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

| 계열                    | 알고리즘                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 중심·대표점 기반        | K-Means · PAM · Bisecting K-Means · K-Medians · Mini-Batch K-Means · CLARA · CLARANS · X-Means · G-Means · Dip-Means · DP-Means · K-Modes · K-Prototypes · Spherical K-Means · Kernel K-Means · Balanced K-Means · K-Means-- · K-Center · Hartigan–Wong K-Means · PAMSIL · PAMMEDSIL · Trimmed K-Means · K-Harmonic Means · ISODATA · PG-Means · Entropy-Weighted K-Means · SubKmeans · LDA-K-Means · Genetic K-Means · Global K-Means · Sparse K-Means · Deterministic Annealing · Subtractive Clustering · QT Clustering · Archetypal Analysis                                               |
| 밀도 기반               | DBSCAN · HDBSCAN · OPTICS · Mean Shift · Density Peaks / CFSFDP · DenStream · SNN Clustering · DENCLUE · LSDBC · DeLiClu · Generalized DBSCAN · GriDBSCAN · ST-DBSCAN · D-Stream · CluStream · Support Vector Clustering · DBSCAN++ · RNN-DBSCAN · Multi Density DBSCAN · FDBSCAN · DBCLASD · Quick Shift · ToMATo · SkinnyDip · STREAM · ClusTree · DBSTREAM · Border-Peeling · Blurring Mean Shift · Robust Continuous Clustering                                                                                                                                                            |
| 계층적 군집화           | AGNES · DIANA · ROCK · BIRCH · CURE · CHAMELEON · FINCH · HACAM · COBWEB · SLINK · CLINK · NN-Chain HAC · Evidence Accumulation Clustering · Genie · Zahn MST Clustering · Minimax Linkage · Bayesian Hierarchical Clustering · Convex Clustering · CSPA · HGPA · MCLA                                                                                                                                                                                                                                                                                                                         |
| 그래프·네트워크 기반    | Spectral Clustering · Affinity Propagation · Louvain · Leiden · Label Propagation · Girvan–Newman · Markov Clustering (MCL) · Greedy Modularity (CNM) · Fluid Communities · Walktrap · Clique Percolation · Chinese Whispers · Infomap · BigCLAM · Stochastic Block Model · OSLOM · Power Iteration Clustering · Self-Tuning Spectral Clustering · SpecialK · SCAN (Structural Clustering) · SLPA · DEMON · Spinglass · Leading Eigenvector · Paris · COPRA · LFM · MCODE · Link Communities · Co-Regularized Spectral Clustering · Normalized Cut · Correlation Clustering · HCS · ClusterONE |
| 퍼지·제약 기반          | Fuzzy C-Means · Possibilistic C-Means · Fuzzy Possibilistic C-Means · COP-KMeans · PCKMeans · MPCKMeans · Constrained Spectral Clustering · Gustafson–Kessel · Gath–Geva · Fuzzy C-Medoids · Kernel Fuzzy C-Means · Noise Clustering · Fuzzy C-Shells                                                                                                                                                                                                                                                                                                                                          |
| 격자·고차원 부분공간    | CLIQUE · PROCLUS · STING · WaveCluster · BANG · ORCLUS · SUBCLU · PreDeCon · DOC · P3C · DiSH · HiSC · 4C · CASH · LMCLUS · COPAC · ERiC · K-Subspaces · Sparse Subspace Clustering · Low-Rank Representation · MAFIA · SCHISM · FIRES · INSCY · NR-Kmeans                                                                                                                                                                                                                                                                                                                                     |
| 확률·혼합모델           | GMM · Bernoulli Mixture · Poisson Mixture · Multinomial Mixture · Bayesian GMM / DP-GMM · Student-t Mixture · Mixture of Factor Analyzers · von Mises–Fisher Mixture · Latent Class Analysis · Gaussian–Uniform Mixture · Beta Mixture · Mixture of Probabilistic PCA · HMM Clustering · Mixture of Regressions · HDDC · GTM                                                                                                                                                                                                                                                                   |
| 신경망·학습 기반        | SOM · LVQ · Neural Gas · Growing Neural Gas · ART1 · Fuzzy ART · SOM-SC · SyncNet · HSyncNet · Sync-SOM · DEC · IDEC · VaDE · DeepCluster · Deep K-Means (DKM) · N2D · DipDECK · DeepECT · DCN · DipEncoder · ACe/DeC · SHADE · DeepDPM · ClusterGAN · Contrastive Clustering                                                                                                                                                                                                                                                                                                                  |
| 시계열·스트림·특수 기법 | Bimax · Cheng–Church Biclustering · K-Shape · BSAS · MBSAS · TTSAS · StreamKM++ · Leader · Canopy · Spectral Co-Clustering · Spectral Biclustering · Plaid Model · xMOTIFs · ISA · FLOC · Information-Theoretic Co-Clustering · Squeezer · CLOPE · CACTUS · LIMBO · Soft-DTW K-Means · NMF Clustering · TICC · U-Shapelets · TRACLUS · OPSM · COOLCAT                                                                                                                                                                                                                                          |

## 개발

Node.js 22

```sh
npm ci
npm run dev
```

```
src/engine/       알고리즘과 계산 기록
src/engine/more/  계열별로 정의 하나에 묶은 알고리즘
src/animation/    재생과 그리기
src/components/   도감, 재생 컨트롤, 분석, 가이드
src/lab/          시뮬레이션 작업 공간
src/data/         데이터셋과 교재
```

[구조](docs/ARCHITECTURE.md) · [데이터 형식](docs/DATA_FORMATS.md) · [검증 범위와 한계](docs/VALIDATION.md) · [변경 이력](docs/README_HISTORY.md)

점 주위의 색 영역은 실제 할당을 따라가지만, 알고리즘이 계산한 경계선은 아닙니다. 군집이 많은 단계에서는 같은 색이 다시 쓰일 수 있습니다.

<sub>서체 Pretendard (SIL OFL 1.1) · <a href="THIRD_PARTY_NOTICES.md">제3자 고지</a></sub>
