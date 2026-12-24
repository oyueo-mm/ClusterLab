import { ArrowRight, Play } from "lucide-react";
import { HomeDemos } from "../components/HomeDemos";
import { HomeDiscovery } from "../components/HomeDiscovery";
import { ShapeFinder } from "../components/ShapeFinder";
import type { HomeSelection } from "../animation/homeCycle";
import type { Page } from "../router";
import { algorithms } from "../engine/types";
export function Home({
  navigate,
  onChoose,
}: {
  navigate: (page: Page) => void;
  onChoose: (selection: HomeSelection) => void;
}) {
  return (
    <div className="home-page">
      <div className="hero">
        <section className="hero-copy">
          <h1>
            <span>군집화 알고리즘</span> <span>도감</span>
          </h1>
          <div className="hero-lead">
            <p className="hero-subtitle">
              알고리즘 {algorithms.length}가지가 점을 나누는 과정을
              시뮬레이션으로 봅니다.
            </p>
            <div className="hero-actions">
              <button className="primary" onClick={() => navigate("catalog")}>
                도감 보기 <ArrowRight size={20} aria-hidden="true" />
              </button>
              <button onClick={() => navigate("lab")}>
                <Play size={18} aria-hidden="true" /> 시뮬레이션 시작
              </button>
            </div>
          </div>
        </section>
        <HomeDemos onChoose={onChoose} />
      </div>
      <HomeDiscovery />
      <ShapeFinder />
      <footer className="site-footer">
        <a href="https://github.com/oyueo-mm/ClusterLab">GitHub</a>
      </footer>
    </div>
  );
}
