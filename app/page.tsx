import Demo from "./demo/page";
import { mode } from "@/lib/mode";
import { redirect } from "next/navigation";
export const dynamic = "force-dynamic";
export default function Home() {
  if (mode() !== "portfolio_demo") redirect("/live");
  return <Demo />;
}
