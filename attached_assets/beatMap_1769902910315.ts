import { db } from "@/lib/db";
import { sources, articles } from "@/db/schema";
import { and, gte, eq, sql } from "drizzle-orm";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface NewsroomBeats {
  name: string;
  sourceId: string;
  beats: string[];
  recentArticleCount: number; // last 7 days
  totalArticleCount: number;  // last 30 days
}

export interface SharedBeat {
  beat: string;
  newsrooms: string[];
  recentCoverage: number; // total articles across all newsrooms in last 7 days
  totalCoverage: number;  // total articles across all newsrooms in last 30 days
}

export interface BeatMap {
  newsrooms: NewsroomBeats[];
  sharedBeats: SharedBeat[];
  generatedAt: string;
}

// ─── Query ────────────────────────────────────────────────────────────────────

export async function generateBeatMap(): Promise<BeatMap> {
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  // Pull all active sources with their articles from the last 30 days.
  // articles.categories is a text[] column — we unnest it in the aggregation below.
  const rows = await db
    .select({
      sourceId: sources.id,
      sourceName: sources.name,
      articleId: articles.id,
      articleCategories: articles.categories,
      publishedAt: articles.publishedAt,
    })
    .from(sources)
    .leftJoin(
      articles,
      and(
        eq(articles.sourceId, sources.id),
        gte(articles.publishedAt, thirtyDaysAgo)
      )
    )
    .where(eq(sources.isActive, "true"));

  // ── Aggregate per newsroom ──────────────────────────────────────────────────
  // Group articles by source, flatten categories, count recent vs total.

  const newsroomMap = new Map<string, {
    name: string;
    beatCounts: Map<string, { recent: number; total: number }>;
    recentTotal: number;
    total: number;
  }>();

  for (const row of rows) {
    if (!newsroomMap.has(row.sourceId)) {
      newsroomMap.set(row.sourceId, {
        name: row.sourceName,
        beatCounts: new Map(),
        recentTotal: 0,
        total: 0,
      });
    }

    const newsroom = newsroomMap.get(row.sourceId)!;

    // Skip rows where the LEFT JOIN produced no article (source exists but no articles)
    if (!row.articleId) continue;

    newsroom.total += 1;
    const isRecent = row.publishedAt && row.publishedAt >= sevenDaysAgo;
    if (isRecent) newsroom.recentTotal += 1;

    // Flatten the categories array from this article
    const cats: string[] = row.articleCategories ?? [];
    for (const cat of cats) {
      if (!cat) continue;
      const existing = newsroom.beatCounts.get(cat) ?? { recent: 0, total: 0 };
      existing.total += 1;
      if (isRecent) existing.recent += 1;
      newsroom.beatCounts.set(cat, existing);
    }
  }

  // ── Build newsrooms array ───────────────────────────────────────────────────

  const newsrooms: NewsroomBeats[] = [];
  for (const [sourceId, data] of newsroomMap) {
    newsrooms.push({
      name: data.name,
      sourceId,
      beats: Array.from(data.beatCounts.keys()).sort(),
      recentArticleCount: data.recentTotal,
      totalArticleCount: data.total,
    });
  }

  // ── Build sharedBeats array ─────────────────────────────────────────────────
  // Invert the newsroom→beat map into beat→newsrooms, keeping only beats
  // covered by 2+ newsrooms (the minimum for collaboration to be possible).

  const beatIndex = new Map<string, {
    newsrooms: string[];
    recentCoverage: number;
    totalCoverage: number;
  }>();

  for (const [, data] of newsroomMap) {
    for (const [beat, counts] of data.beatCounts) {
      if (!beatIndex.has(beat)) {
        beatIndex.set(beat, { newsrooms: [], recentCoverage: 0, totalCoverage: 0 });
      }
      const entry = beatIndex.get(beat)!;
      entry.newsrooms.push(data.name);
      entry.recentCoverage += counts.recent;
      entry.totalCoverage += counts.total;
    }
  }

  const sharedBeats: SharedBeat[] = [];
  for (const [beat, data] of beatIndex) {
    // Only include beats where 2+ newsrooms have coverage
    if (data.newsrooms.length < 2) continue;
    sharedBeats.push({
      beat,
      newsrooms: data.newsrooms.sort(),
      recentCoverage: data.recentCoverage,
      totalCoverage: data.totalCoverage,
    });
  }

  // Sort shared beats by recent coverage descending — the most actively
  // covered shared beats float to the top, which aligns with the prompt's
  // recency scoring rules.
  sharedBeats.sort((a, b) => b.recentCoverage - a.recentCoverage);

  return {
    newsrooms,
    sharedBeats,
    generatedAt: now.toISOString(),
  };
}
