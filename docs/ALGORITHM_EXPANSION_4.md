# 4차 확장: 70개 추가, 도감 202개

정의는 `src/engine/more/<묶음>/specs.ts`, 연구 기록(복잡도·한계·출처)은 옆의 `details.ts`에 있다. 연구 기록은 화면에서 쓰지 않아 첫 로딩에서 빠진다.

## 확인한 것

- 알고리즘마다 손으로 푼 작은 예제를 교재에 싣고, 같은 값을 테스트로 확인한다.
- 추천 데이터에서 군집 수와 결과를 여러 시드로 확인했다. 추천 데이터 상당수는 알고리즘의 특징이 드러나도록 직접 만든 것이라, 점수가 다른 방법보다 낫다는 증거는 아니다.
- 비교 대상은 아래와 같다.

| 묶음             | 비교한 것                                                                                                             |
| ---------------- | --------------------------------------------------------------------------------------------------------------------- |
| 중심 기반        | tclust·wskm·ClustPy 코드, SciPy, 전수 탐색                                                                            |
| 밀도·봉우리      | scikit-learn, sklearn-ann, ClustPy, GUDHI. DBCLASD는 비교할 구현을 찾지 못함                                          |
| 연결·스펙트럼    | 전수 탐색과 해석적으로 아는 값뿐. 외부 구현과 비교하지 않음                                                           |
| 퍼지·이중 군집화 | 정의식, 최적 조건, 전수 탐색                                                                                          |
| 커뮤니티         | igraph, scikit-network, cdlib, linkcomm, scikit-learn                                                                 |
| 합의·다중 시점   | pymetis·KaHyPar(자른 간선 수), ClustPy, mvlearn                                                                       |
| 범주형·스트림    | tslearn(Soft-DTW 일부), stream의 C++ 코드(DBSTREAM), 전수 탐색                                                        |
| 부분공간         | scikit-learn, NumPy, OpenSubspace 출력, 전수 탐색. MAFIA는 원 프로그램과 비교하지 못함                                |
| 딥러닝           | 손실마다 수치 미분, ClustPy, SciPy, scikit-learn HDBSCAN. ClusterGAN과 Contrastive Clustering은 수치 미분과 손 예제뿐 |

## 확인하지 못한 것

- GPU-INSCY 논문을 빼면 원 논문 본문을 읽지 못했다. 공개 구현이 없는 곳은 일반적으로 알려진 식을 기억에 의존해 옮겼다. 참고 문헌 주소는 검색으로만 확인했다.
- 기억에 의존한 부분: Zahn의 끊는 기준, Self-Tuning의 정렬 점수, FDBSCAN의 확률식, DBCLASD 세부, ISODATA 규칙, K-Harmonic Means, Genetic K-Means의 상수, Kernel FCM, Noise Clustering의 거리 규칙, Information-Theoretic Co-Clustering, COPRA, K-Subspaces, Sparse Subspace Clustering, Low-Rank Representation, MAFIA의 상수, ClusterGAN의 잡음 크기.

## 줄여서 구현한 것

| 알고리즘                    | 차이                                                                |
| --------------------------- | ------------------------------------------------------------------- |
| CSPA·HGPA·MCLA              | METIS/hMETIS 대신 자체 다단계 분할                                  |
| NR-Kmeans                   | 나누기 두 가지까지                                                  |
| SCAN·MCODE·Link Communities | 간선 가중치를 쓰지 않음                                             |
| Soft-DTW K-Means            | 한 채널 시계열만                                                    |
| K-Subspaces                 | 2차원 직선과 점만                                                   |
| Sparse Subspace Clustering  | ADMM 대신 같은 최솟값을 찾는 부호 탐색. 큰 오차 항과 아핀 제약 없음 |
| Low-Rank Representation     | 2010년 논문의 유사도. 후속 논문의 후처리 없음                       |
| MAFIA                       | 창 수가 논문보다 훨씬 적고 병렬 처리 없음                           |
| SCHISM                      | 저자 코드의 마지막 다듬기 단계 없음                                 |
| INSCY                       | SCY-트리 대신 점 목록. 결과는 같고 속도 이점은 없음                 |
| Trimmed K-Means             | 시작점 500번 대신 20번                                              |
| SubKmeans                   | ClustPy의 MDL·이상치 확장 없음                                      |
| DeepDPM                     | 특징을 고정하고 군집만 학습(번갈아 학습하지 않음)                   |
| ClusterGAN                  | 판별기 3회, 군집 손실 가중치 1                                      |
| Contrastive Clustering      | 이미지 증강 대신 세기 조절·특징 교환·잡음                           |
| 딥러닝 일곱 가지            | 표 데이터용 작은 신경망                                             |

## 약한 곳

- DBCLASD는 시드에 따라 군집 수가 달라진다. SkinnyDip은 기울어진 군집을, RNN-DBSCAN은 초승달을 잘 나누지 못한다.
- FLOC은 시드에 따라 가짜 블록을 하나 더 찾고, ISA는 잡음에서도 모듈을 찾는다.
- SLPA는 겹친 노드 8개 가운데 5개를 찾는다. DEMON은 시드에 흔들린다.
- CLOPE는 심은 군집 3개에 작은 군집 2개를 더 남긴다. CACTUS는 한 속성 쌍만 약해도 군집을 놓친다. LIMBO는 φ가 크면 무너진다.
- ClusTree는 속도 1·높이 4처럼 요약이 얕을 때 나빠진다. STREAM은 아주 작은 입력에서 최적 비용의 2.4배까지 나왔다.
- Co-Regularized Spectral Clustering은 λ와 대역폭에, ISODATA는 문턱값과 처음 K에, MAFIA는 창 수에 민감하다.
- PG-Means는 점이 120–160개일 때 가끔 군집을 하나 덜 찾는다.
- DCN·DipEncoder·ACe/DeC가 K-Means보다 나은 것은 대부분 사전 학습한 오토인코더 덕이다. SHADE는 원본 특징에 바로 밀도 나무를 써도 결과가 비슷하다. ClusterGAN은 추천 데이터에서 K-Means보다 뚜렷이 낫지 않다.
- 점 600개에서 오래 걸리는 것: Leading Eigenvector 5.1초, Convex Clustering 4.3초, PG-Means 최대 4.1초. ClusterGAN은 추천 데이터에서 2초, 바쁜 컴퓨터에서는 4.6초까지 걸렸다.
