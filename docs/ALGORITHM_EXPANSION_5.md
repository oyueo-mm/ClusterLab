# 5차 확장: 24개 추가, 도감 226개

## 확인한 것

- 알고리즘마다 손으로 푼 작은 예제를 교재에 싣고, 같은 값을 테스트로 확인한다.
- 추천 데이터에서 시드 다섯 개(42, 137, 1, 2, 3)로 결과를 확인했다. 데이터와 기본값 일부는 이 시드의 결과를 보며 정했으므로, 독립된 성능 평가는 아니다.

| 알고리즘                                                       | 비교한 것                                          |
| -------------------------------------------------------------- | -------------------------------------------------- |
| Global K-Means, Sparse K-Means                                 | scikit-learn, SciPy                                |
| Deterministic Annealing, Subtractive Clustering, QT Clustering | 따로 짠 NumPy·Python 구현                          |
| Fuzzy C-Shells                                                 | SciPy 원 맞추기                                    |
| Border-Peeling                                                 | 저자 코드(Python 3에 맞게 고친 것)와 라벨까지 일치 |
| Normalized Cut                                                 | SciPy 고윳값 재귀                                  |
| Correlation Clustering                                         | 작은 그래프의 전수 탐색                            |
| HCS                                                            | NetworkX의 최소 절단                               |
| TICC                                                           | 따로 짠 SciPy 풀이, 경로 전수 탐색                 |
| TRACLUS                                                        | NumPy 거리, scikit-learn DBSCAN                    |
| U-Shapelets, OPSM, COOLCAT, ClusterONE                         | 단순 전수 탐색                                     |
| Blurring Mean Shift, Robust Continuous Clustering              | 정의식과 불변량만                                  |
| HMM Clustering                                                 | hmmlearn 0.3.3, 경로 전수 합                       |
| Mixture of Regressions                                         | 따로 짠 NumPy EM                                   |
| HDDC                                                           | 모든 축을 남길 때 scikit-learn GMM과 일치          |
| GTM                                                            | ugtm 2.3.0의 EM 여덟 단계                          |
| NMF Clustering                                                 | scikit-learn                                       |
| Archetypal Analysis                                            | 최적 조건, Python archetypes 0.12.2의 남은 오차    |

## 확인하지 못한 것

- 원 논문은 대부분 읽지 못했다. TICC·ClusterONE·OPSM·TRACLUS는 원저자 또는 공개 프로그램의 출력과 비교하지 않았다.
- 기억에 의존한 부분: Global K-Means, Normalized Cut의 전체 식, U-Shapelets, TRACLUS의 자르기 규칙, HCS, Blurring Mean Shift의 멈춤 규칙, Robust Continuous Clustering의 μ·λ 일정, HMM Clustering의 절차, NMF의 갱신식.

## 줄이거나 바꾼 것

| 알고리즘                     | 차이                                                                                         |
| ---------------------------- | -------------------------------------------------------------------------------------------- |
| Robust Continuous Clustering | 기억한 일정으로는 조각이 수십 개 남아 λ를 20배로 키우고 μ의 바닥과 합치는 거리를 새로 정했다 |
| Correlation Clustering       | Pivot을 여러 순서로 돌려 가장 나은 것을 고르고, 노드를 하나씩 옮겨 다듬는다                  |
| Normalized Cut               | 히스토그램 안정성 검사 대신 최소 조각 크기                                                   |
| HCS                          | 혼자 남은 노드는 간선이 두 개 이상일 때만 받아들인다                                         |
| Deterministic Annealing      | 임계 온도보다 2% 낮아진 뒤에 나눈다                                                          |
| Subtractive Clustering       | 점을 가까운 중심에 배정하는 단계를 더했다                                                    |
| QT Clustering                | 잭나이프 상관 대신 유클리드 거리                                                             |
| Sparse K-Means               | 한도 s를 순열로 고르는 단계 없음                                                             |
| Fuzzy C-Shells               | 원만 다룬다. 시작 원을 고르는 방법은 직접 정했다                                             |
| TICC                         | 창 길이와 센서 수의 곱은 40까지                                                              |
| U-Shapelets                  | 조각 길이는 하나만                                                                           |
| TRACLUS                      | 자르기에 정밀도 δ와 여유 비트를 더했다                                                       |
| OPSM                         | 찾은 행을 빼고 다시 찾는다                                                                   |
| ClusterONE                   | 가지치기·부풀리기·p값 없음                                                                   |
| HMM Clustering               | 한 채널, 상태마다 정규분포 하나. 우도를 길이로 나누는 것은 직접 정했다                       |
| Mixture of Regressions       | 직선만 다루고 성분을 버리지 않는다                                                           |
| HDDC                         | 제약 없는 모형 하나만, BIC로 고르는 단계 없음                                                |
| GTM                          | 원래 군집을 주지 않는 방법이라, 빈 마디를 지우고 이어진 마디를 묶는 규칙을 직접 정했다       |
| Archetypal Analysis          | 벌점 최소제곱 대신 가장 가까운 점을 정확히 푼다                                              |

## 약한 곳

- COOLCAT은 시작 기록에 흔들려 일치도(ARI)가 0.66–0.97이다. 같은 데이터에서 LIMBO가 더 낫다.
- TRACLUS는 δ와 여유 비트에 민감하고, 다섯 시드 가운데 하나에서 군집을 하나 더 찾는다.
- U-Shapelets는 공통 모양이 없어도 K개로 나눈다.
- Border-Peeling은 추천 데이터를 240점으로 늘리면 군집이 4–5개로 갈라지기도 한다.
- Global K-Means, Deterministic Annealing, Subtractive Clustering의 추천 데이터는 K를 알려 준 K-Means도 풀 수 있다.
- 점 600개에서 오래 걸리는 것: Global K-Means 6초(K=12), HCS 4.3초, Deterministic Annealing 3.3초, TICC 약 3초.
- GTM의 군집은 문턱값과 최소 크기에 크게 좌우된다. 떨어진 네 군집을 하나로 합치기도 한다.
- HDDC는 점이 적으면 1–3점짜리 군집을 만든다.
- 600행 20열의 무작위 값에서 HDDC는 6.9초, NMF는 3.5초 걸린다.
- HMM Clustering은 처음의 합치기 단계에서 배정이 거의 정해지고, 점 600개짜리 입력에서 3.9초 걸린다.
- NMF의 추천 데이터는 행 길이를 맞춘 K-Means도 똑같이 푼다.
