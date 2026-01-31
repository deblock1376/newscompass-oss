import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { articles, sources } from "@/db/schema";
import { and, gte, eq, desc, orderBy } from "drizzle-orm";
import { generateBeatMap } from "@/lib/beatMap";
import { runCollaborationAnalysis } from "@/lib/collaboration";

// ─── GET /api/collaboration ───────────────────────────────────────────────────
//
// Orchestrates the full collaboration analysis pipeline:
//   1. Generate the beat map from current DB state
//   2. Fetch the last 30 days of articles
//   3. Build a sourceId → name lookup
//   4. Call the collaboration prompt with both inputs
//   5. Return the result
//
// Query params:
//   ?debug=true   → also returns the raw beatMap in the response (useful during dev)
//
// This is a potentially slow endpoint (DB query + LLM call). In production you
// may want to cache results or run this on a schedule and serve cached output.
// For now it runs synchronously on each request.

export async function GET(req: NextRequest) {
  try {
    const debug = req.nextUrl.searchParams.get("debug") === "true";

    // ── 1. Generate beat map ──────────────────────────────────────────────────
    const beatMap = await generateBeatMap();

    // If there are no shared beats at all, bail early — nothing to collaborate on
    if (beatMap.sharedBeats.length === 0) {
      return NextResponse.json({
        opportunities: [],
        summary: "No shared beats detected across active newsrooms. Add more categorized articles or activate additional sources to enable collaboration analysis.",
        generatedAt: new Date().toISOString(),
        ...(debug && { beatMap }),
      });
    }

    // ── 2. Fetch articles from the last 30 days ───────────────────────────────
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const recentArticles = await db
      .select()
      .from(articles)
      .where(
        and(
          gte(articles.publishedAt, thirtyDaysAgo),
          eq(articles.sourceId, articles.sourceId) // ensure sourceId is not null implicitly
        )
      )
      .orderBy(desc(articles.publishedAt))
      .limit(200); // cap to keep prompt size reasonable

    // ── 3. Build sourceId → name lookup ───────────────────────────────────────
    const activeSources = await db
      .select({ id: sources.id, name: sources.name })
      .from(sources)
      .where(eq(sources.isActive, "true"));

    const sourceNames = new Map(activeSources.map((s) => [s.id, s.name]));

    // ── 4. Run collaboration analysis ─────────────────────────────────────────
    const result = await runCollaborationAnalysis(beatMap, recentArticles, sourceNames);

    // ── 5. Return ─────────────────────────────────────────────────────────────
    return NextResponse.json({
      ...result,
      ...(debug && {
        beatMap,
        articleCount: recentArticles.length,
        sharedBeatCount: beatMap.sharedBeats.length,
      }),
    });
  } catch (error) {
    console.error("Collaboration analysis failed:", error);

    const message =
      error instanceof Error ? error.message : "Unknown error during collaboration analysis";

    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
