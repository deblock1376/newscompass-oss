import { type Source, type InsertSource, type Article, type InsertArticle } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  // Sources
  getSources(): Promise<Source[]>;
  getSource(id: string): Promise<Source | undefined>;
  createSource(source: InsertSource): Promise<Source>;
  updateSource(id: string, updates: Partial<InsertSource>): Promise<Source | undefined>;
  deleteSource(id: string): Promise<boolean>;

  // Articles
  getArticles(filters?: {
    search?: string;
    categories?: string[];
    sourceIds?: string[];
    limit?: number;
    offset?: number;
  }): Promise<Article[]>;
  getArticle(id: string): Promise<Article | undefined>;
  createArticle(article: InsertArticle): Promise<Article>;
  getArticlesBySourceId(sourceId: string): Promise<Article[]>;
  searchArticles(query: string): Promise<Article[]>;
}

export class MemStorage implements IStorage {
  private sources: Map<string, Source>;
  private articles: Map<string, Article>;

  constructor() {
    this.sources = new Map();
    this.articles = new Map();
    this.initializeWithSampleData();
  }

  private initializeWithSampleData() {
    // Add sample sources
    const sampleSources = [
      {
        name: "ProPublica",
        url: "https://www.propublica.org",
        rssUrl: "https://www.propublica.org/feeds/propublica/main",
        categories: ["Investigative", "Social Justice"],
        isActive: "true",
      },
      {
        name: "The Marshall Project",
        url: "https://www.themarshallproject.org",
        rssUrl: "https://www.themarshallproject.org/rss",
        categories: ["Criminal Justice", "Social Justice"],
        isActive: "true",
      },
      {
        name: "Center for Investigative Reporting",
        url: "https://revealnews.org",
        rssUrl: "https://revealnews.org/feed/",
        categories: ["Investigative", "Environment"],
        isActive: "true",
      },
    ];

    sampleSources.forEach(source => {
      const id = randomUUID();
      const newSource: Source = {
        ...source,
        id,
        createdAt: new Date(),
      };
      this.sources.set(id, newSource);
    });
  }

  async getSources(): Promise<Source[]> {
    return Array.from(this.sources.values());
  }

  async getSource(id: string): Promise<Source | undefined> {
    return this.sources.get(id);
  }

  async createSource(insertSource: InsertSource): Promise<Source> {
    const id = randomUUID();
    const source: Source = {
      ...insertSource,
      id,
      createdAt: new Date(),
      rssUrl: insertSource.rssUrl || null,
      categories: (insertSource.categories as string[]) || [],
    };
    this.sources.set(id, source);
    return source;
  }

  async updateSource(id: string, updates: Partial<InsertSource>): Promise<Source | undefined> {
    const existing = this.sources.get(id);
    if (!existing) return undefined;

    const updated: Source = { 
      ...existing, 
      ...updates,
      categories: (updates.categories as string[]) || (existing.categories as string[]) || []
    };
    this.sources.set(id, updated);
    return updated;
  }

  async deleteSource(id: string): Promise<boolean> {
    return this.sources.delete(id);
  }

  async getArticles(filters?: {
    search?: string;
    categories?: string[];
    sourceIds?: string[];
    limit?: number;
    offset?: number;
  }): Promise<Article[]> {
    let articles = Array.from(this.articles.values());

    if (filters?.search) {
      const searchLower = filters.search.toLowerCase();
      articles = articles.filter(article =>
        article.title.toLowerCase().includes(searchLower) ||
        article.summary?.toLowerCase().includes(searchLower)
      );
    }

    if (filters?.categories?.length) {
      articles = articles.filter(article =>
        article.categories && article.categories.some(cat => filters.categories!.includes(cat))
      );
    }

    if (filters?.sourceIds?.length) {
      articles = articles.filter(article =>
        filters.sourceIds!.includes(article.sourceId!)
      );
    }

    // Sort by published date, newest first
    articles.sort((a, b) => {
      const dateA = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
      const dateB = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
      return dateB - dateA;
    });

    if (filters?.offset) {
      articles = articles.slice(filters.offset);
    }

    if (filters?.limit) {
      articles = articles.slice(0, filters.limit);
    }

    return articles;
  }

  async getArticle(id: string): Promise<Article | undefined> {
    return this.articles.get(id);
  }

  async createArticle(insertArticle: InsertArticle): Promise<Article> {
    const id = randomUUID();
    const article: Article = {
      ...insertArticle,
      id,
      scrapedAt: new Date(),
      summary: insertArticle.summary || null,
      content: insertArticle.content || null,
      sourceId: insertArticle.sourceId || null,
      categories: (insertArticle.categories as string[]) || [],
      publishedAt: insertArticle.publishedAt || null,
      imageUrl: insertArticle.imageUrl || null,
    };
    this.articles.set(id, article);
    return article;
  }

  async getArticlesBySourceId(sourceId: string): Promise<Article[]> {
    return Array.from(this.articles.values()).filter(
      article => article.sourceId === sourceId
    );
  }

  async searchArticles(query: string): Promise<Article[]> {
    return this.getArticles({ search: query });
  }
}

export const storage = new MemStorage();
