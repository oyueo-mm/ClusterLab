import { ArrowRight } from "lucide-react";
import { HomeDemos } from "../components/HomeDemos";
import { HomeDiscovery } from "../components/HomeDiscovery";
import { ShapeFinder } from "../components/ShapeFinder";
import type { HomeSelection } from "../animation/homeCycle";
import type { Page } from "../router";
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
            <span>같은 점,</span> <span>다른 답.</span>
          </h1>
          <div>
            <p className="hero-subtitle">
              군집화 알고리즘 57가지가 같은 데이터를 어떻게 나누는지, 실제
              계산을 한 단계씩 되감아 보세요.
            </p>
            <div className="hero-actions">
              <button className="primary" onClick={() => navigate("lab")}>
                실험 시작하기 <ArrowRight size={20} />
              </button>
              <button onClick={() => navigate("catalog")}>
                알고리즘 둘러보기
              </button>
            </div>
          </div>
        </section>
        <HomeDemos onChoose={onChoose} />
      </div>
      <ShapeFinder />
      <HomeDiscovery />
      <footer className="site-footer">
        <span>
          모든 계산은 이 브라우저 안에서 실행됩니다. 데이터를 서버로 보내지
          않습니다.
        </span>
        <a href="https://github.com/oyueo-mm/ClusterLab">
          GitHub에서 코드 보기
        </a>
      </footer>
    </div>
  );
}
