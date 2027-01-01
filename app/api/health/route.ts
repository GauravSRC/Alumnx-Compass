import { mode, revision } from "@/lib/mode";
import { publicError } from "@/lib/config";
import { edition } from "@/lib/demo/knowledge";
import { active } from "@/lib/kb/sources";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const current = new URL(request.url).searchParams.has("demo")
      ? "portfolio_demo"
      : mode(),
    sha = revision();
  if (current === "portfolio_demo")
    return Response.json({
      mode: current,
      sha,
      ready: true,
      storage: "browser",
      externalProviders: false,
      demoData: true,
      source: edition,
    });
  try {
    const kb = await active(current === "fixture_test");
    return Response.json({
      mode: current,
      sha,
      hash: kb.hash,
      ready: true,
      externalProviders: current === "live",
      demoData: current === "fixture_test",
      storage: current === "live" ? "supabase" : "local_fixture",
      providerVerification: "separate",
    });
  } catch (e) {
    return Response.json(
      { mode: "setup", sha, ready: false, error: publicError(e) },
      { status: 503 },
    );
  }
}
