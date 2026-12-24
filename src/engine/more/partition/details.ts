import type { MoreDetails } from "../spec";
/** Research record of each engine. Kept out of the page; the lessons tell readers the same. */
export const partitionDetails = {
  "Trimmed K-Means": {
    timeComplexity: "O(R(nKd + n log n) + T(nKd + n log n))",
    spaceComplexity: "O(nd + Rn)",
    traceKinds: [
      "initialize",
      "assign",
      "rank",
      "move",
      "extract",
      "refine",
      "finish",
    ],
    visualizations: ["자르는 반경", "시도별 평균 제곱거리"],
    validation: "analytical-tests",
    limitations:
      "모든 군집에 같은 반경을 쓰므로 군집은 둥글고 크기가 비슷해야 합니다. 이상치가 없어도 정한 비율만큼 잘라 냅니다. R 패키지 tclust와 달리 시작점은 기본 20개이고, 빈 군집은 앞 중심을 그대로 둡니다.",
    references: [
      "https://projecteuclid.org/euclid.aos/1031833664",
      "https://ideas.repec.org/a/eee/csdana/v61y2013icp124-136.html",
      "https://raw.githubusercontent.com/cran/tclust/master/R/tkmeans.R",
    ],
  },
  "K-Harmonic Means": {
    timeComplexity: "O(TnKd)",
    spaceComplexity: "O(nK + Kd)",
    traceKinds: ["initialize", "assign", "expectation", "move", "finish"],
    visualizations: ["중심이 지나온 길", "점마다의 가중치"],
    validation: "analytical-tests",
    limitations:
      "시작점에 덜 흔들릴 뿐 가장 좋은 결과를 보장하지는 않습니다. 중심마다 둥근 군집을 가정하며, 이상치에도 큰 가중치를 주어 중심이 끌려갈 수 있습니다.",
    references: [
      "https://link.springer.com/chapter/10.1007/3-540-45244-3_4",
      "https://escholarship.org/uc/item/6082g6mf",
    ],
  },
  ISODATA: {
    timeComplexity: "O(T(nKd + K²d))",
    spaceComplexity: "O(nd + Kd + K²)",
    traceKinds: [
      "initialize",
      "assign",
      "prune",
      "move",
      "split",
      "merge",
      "finish",
    ],
    visualizations: [
      "가장 넓은 축의 표준편차",
      "합치는 두 중심",
      "군집 상태 표",
    ],
    validation: "analytical-tests",
    limitations:
      "기준값 네 개를 데이터의 단위에 맞추어 정해야 합니다. 나눌 때 떼어 놓는 폭은 표준편차의 절반, 한 회차에 합치는 쌍은 둘까지로 고정했습니다. 없앤 군집의 점은 버리지 않고 이웃 군집에 넣습니다.",
    references: [
      "https://apps.dtic.mil/sti/pdfs/AD0699616.pdf",
      "https://www.cs.umd.edu/~mount/Papers/ijcga07-isodata.pdf",
    ],
  },
  "PG-Means": {
    timeComplexity: "O(K(P n log n + 10·T n K d² + B n K d²))",
    spaceComplexity: "O(nK + Kd² + BP)",
    traceKinds: ["initialize", "test", "insert", "maximization", "finish"],
    visualizations: ["성분 타원", "투영한 직선", "투영별 KS 거리와 기준"],
    validation: "analytical-tests",
    limitations:
      "군집이 정규분포라고 가정하므로 굽은 무리는 여러 성분으로 쪼갭니다. 점이 적으면 차이를 알아채지 못해 성분을 덜 만듭니다. 기준값을 구하는 모의 자료는 200점까지만 만들어 표본 수에 맞게 환산합니다.",
    references: [
      "https://papers.nips.cc/paper/3080-pg-means-learning-the-number-of-clusters-in-data",
      "https://github.com/collinleiber/ClustPy",
    ],
  },
  "Entropy-Weighted K-Means": {
    timeComplexity: "O(RTnKd)",
    spaceComplexity: "O(nd + Kd)",
    traceKinds: ["initialize", "assign", "move", "dimension", "finish"],
    visualizations: ["군집마다의 축 가중치", "군집 타원"],
    validation: "analytical-tests",
    limitations:
      "가중치는 주어진 축에만 줄 수 있어 비스듬한 군집은 잡지 못합니다. λ는 데이터의 단위와 점 수에 따라 다시 정해야 합니다. 원래 방법은 한 번만 계산하지만 여기서는 여러 시작점 가운데 가장 나은 것을 고릅니다.",
    references: [
      "https://dblp1.uni-trier.de/rec/journals/tkde/JingNH07.html",
      "https://raw.githubusercontent.com/cran/wskm/master/src/ewkm.c",
    ],
  },
  SubKmeans: {
    timeComplexity: "O(RT(nKd + nd² + d³))",
    spaceComplexity: "O(nd + d²)",
    traceKinds: ["initialize", "assign", "move", "eigen", "finish"],
    visualizations: ["군집 공간의 처음 두 축", "축마다의 고윳값"],
    validation: "independent-numpy",
    limitations:
      "모든 군집이 같은 부분공간을 나눠 씁니다. 군집 사이의 퍼짐보다 훨씬 넓은 잡음 방향이 있으면 그쪽을 군집 축으로 잘못 고릅니다. 고유분해 비용 때문에 수십 차원까지가 알맞습니다.",
    references: [
      "https://eprints.cs.univie.ac.at/5381",
      "https://github.com/collinleiber/ClustPy",
    ],
  },
  "LDA-K-Means": {
    timeComplexity: "O(T(R·I·nKm + nd² + d³))",
    spaceComplexity: "O(nd + d²)",
    traceKinds: ["initialize", "assign", "move", "eigen", "finish"],
    visualizations: ["줄인 공간", "판별 축마다의 산포 비"],
    validation: "independent-numpy",
    limitations:
      "처음 주성분 공간에서 나눈 결과가 크게 틀리면 그 틀린 답에 맞는 축을 찾고 멈출 수 있습니다. 점이 차원보다 적으면 군집 안 산포가 무너져 어떤 소속도 완벽히 갈리는 것처럼 보입니다.",
    references: [
      "https://icml.cc/imls/conferences/2007/proceedings/abstracts/521.htm",
      "https://github.com/collinleiber/ClustPy",
    ],
  },
  "Genetic K-Means": {
    timeComplexity: "O(G·N·nKd), G는 세대 수, N은 개체 수",
    spaceComplexity: "O(Nn + Kd)",
    traceKinds: ["initialize", "visit", "extract", "swap", "move", "finish"],
    visualizations: ["가장 나은 답안의 군집", "개체마다의 제곱오차"],
    validation: "analytical-tests",
    limitations:
      "모든 개체를 세대마다 다시 평가하므로 K-평균보다 느립니다. 최적에 이른다는 증명은 세대가 끝없이 이어질 때의 이야기입니다. 줄이는 값은 K-평균과 같아 굽은 군집은 나누지 못합니다.",
    references: [
      "https://eprints.iisc.ac.in/2937",
      "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC543472/",
    ],
  },
} satisfies MoreDetails<"partition">;
