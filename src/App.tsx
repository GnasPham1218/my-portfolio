import { lazy, Suspense, useState } from "react";
import Portfolio from "./Portfolio";
import Boundary from "./space/Boundary";
import { canUseWebGL } from "./space/support";

// The 3D view (Three.js + React Three Fiber) is its own chunk, so the 2D page never downloads it
const SpacePortfolio = lazy(() => import("./space/SpacePortfolio"));
const WorldPortfolio = lazy(() => import("./world/WorldPortfolio"));
const WEBGL = canUseWebGL();

type View = "space" | "world" | "classic";

/** The 3D view visitors see first: "space" (solar system) or "world" (town). Both stay in the project. */
const DEFAULT_3D: "space" | "world" = "world";

function initialView(): View {
  // ?view=world, ?view=space and ?view=classic open one view directly
  const asked = new URLSearchParams(location.search).get("view");
  if (asked === "classic" || !WEBGL) return "classic";
  if (asked === "world" || asked === "space") return asked;
  try {
    if (localStorage.getItem("view") === "classic") return "classic";
  } catch {
    /* localStorage unavailable */
  }
  return DEFAULT_3D;
}

export default function App() {
  const [view, setView] = useState<View>(initialView);

  const switchTo = (next: View) => {
    try {
      localStorage.setItem("view", next);
    } catch {
      /* ignore */
    }
    window.scrollTo(0, 0);
    setView(next);
  };

  const classic = <Portfolio onSpace={WEBGL ? () => switchTo(DEFAULT_3D) : undefined} />;
  if (view === "classic" || !WEBGL) return classic;

  return (
    <Boundary fallback={classic}>
      <Suspense fallback={<div className="space-boot">Launching…</div>}>
        {view === "world" ? <WorldPortfolio onClassic={() => switchTo("classic")} /> : <SpacePortfolio onClassic={() => switchTo("classic")} />}
      </Suspense>
    </Boundary>
  );
}
