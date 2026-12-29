import { config, fixture, publicError } from "@/lib/config";
import { active } from "@/lib/kb/sources";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  const local = fixture(),
    sha =
      process.env.VERCEL_GIT_COMMIT_SHA || process.env.COMPASS_REVISION || null;
  try {
    if (!local) config();
    const kb = await active(local);
    return Response.json({
      mode: local ? "fixture" : "live",
      hash: kb.hash,
      sha,
      ready: true,
    });
  } catch (e) {
    return Response.json(
      { mode: "setup", sha, ready: false, error: publicError(e) },
      { status: 503 },
    );
  }
}
