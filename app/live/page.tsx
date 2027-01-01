import Compass from "@/components/Compass";
import { mode } from "@/lib/mode";
import "./live.css";
export const dynamic = "force-dynamic";
export default function Integration() {
  if (mode() === "portfolio_demo")
    return (
      <main style={{ padding: "10vw", color: "#edf4fa" }}>
        <h1>Self-hosted integration is disabled</h1>
        <p>
          This installation runs the browser demo. A live instance requires
          explicit activation and valid provider settings.
        </p>
        <a style={{ color: "#66eacc" }} href="/demo">
          Try the demo
        </a>
      </main>
    );
  return <Compass />;
}
