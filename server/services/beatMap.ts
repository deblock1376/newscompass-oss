import { storage } from "../storage";

export interface NewsroomBeats {
  name: string;
  sourceId: string;
  beats: string[];
  recentArticleCount: number;
  totalArticleCount: number;
}

export interface SharedBeat {
  beat: string;
  newsrooms: string[];
  recentCoverage: number;
  totalCoverage: number;
}

export interface BeatMap {
  newsrooms: NewsroomBeats[];
  sharedBeats: SharedBeat[];
  generatedAt: string;
}

export interface BeatMapFilters {
  sourceIds?: string[];
  daysBack?: number;
  limit?: number;
}

export async function generateBeatMap(filters?: BeatMapFilters): Promise<BeatMap> {
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const daysBack = filters?.daysBack || 30;

  const sources = await storage.getSources();
  
  // Use provided sourceIds filter, or default to all active sources
  const allowedSourceIds = filters?.sourceIds || sources.filter(s => s.isActive === "true").map(s => s.id);
  const activeSources = sources.filter(s => allowedSourceIds.includes(s.id));
  
  const articles = await storage.getArticles({ 
    limit: filters?.limit || 1000,
    daysBack: daysBack,
    sourceIds: allowedSourceIds
  });

  const newsroomMap = new Map<string, {
    name: string;
    beatCounts: Map<string, { recent: number; total: number }>;
    recentTotal: number;
    total: number;
  }>();

  for (const source of activeSources) {
    newsroomMap.set(source.id, {
      name: source.name,
      beatCounts: new Map(),
      recentTotal: 0,
      total: 0,
    });
  }

  for (const article of articles) {
    if (!article.sourceId) continue;
    
    const newsroom = newsroomMap.get(article.sourceId);
    if (!newsroom) continue;

    newsroom.total += 1;
    const publishedAt = article.publishedAt ? new Date(article.publishedAt) : null;
    const isRecent = publishedAt && publishedAt >= sevenDaysAgo;
    if (isRecent) newsroom.recentTotal += 1;

    const cats: string[] = article.categories ?? [];
    for (const cat of cats) {
      if (!cat) continue;
      const existing = newsroom.beatCounts.get(cat) ?? { recent: 0, total: 0 };
      existing.total += 1;
      if (isRecent) existing.recent += 1;
      newsroom.beatCounts.set(cat, existing);
    }
  }

  const newsrooms: NewsroomBeats[] = [];
  Array.from(newsroomMap.entries()).forEach(([sourceId, data]) => {
    if (data.total === 0) return;
    newsrooms.push({
      name: data.name,
      sourceId,
      beats: Array.from(data.beatCounts.keys()).sort() as string[],
      recentArticleCount: data.recentTotal,
      totalArticleCount: data.total,
    });
  });

  const beatIndex = new Map<string, {
    newsrooms: string[];
    recentCoverage: number;
    totalCoverage: number;
  }>();

  Array.from(newsroomMap.values()).forEach((data) => {
    Array.from(data.beatCounts.entries()).forEach(([beat, counts]) => {
      if (!beatIndex.has(beat)) {
        beatIndex.set(beat, { newsrooms: [], recentCoverage: 0, totalCoverage: 0 });
      }
      const entry = beatIndex.get(beat)!;
      entry.newsrooms.push(data.name);
      entry.recentCoverage += counts.recent;
      entry.totalCoverage += counts.total;
    });
  });

  const sharedBeats: SharedBeat[] = [];
  Array.from(beatIndex.entries()).forEach(([beat, data]) => {
    if (data.newsrooms.length < 2) return;
    sharedBeats.push({
      beat,
      newsrooms: data.newsrooms.sort(),
      recentCoverage: data.recentCoverage,
      totalCoverage: data.totalCoverage,
    });
  });

  sharedBeats.sort((a, b) => b.recentCoverage - a.recentCoverage);

  return {
    newsrooms,
    sharedBeats,
    generatedAt: now.toISOString(),
  };
}
