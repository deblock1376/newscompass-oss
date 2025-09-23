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
        isActive: source.isActive || null,
      };
      this.sources.set(id, newSource);
    });

    // Add sample articles
    const sourceIds = Array.from(this.sources.keys());
    const sampleArticles = [
      {
        title: "Local Community Center Launches Free After-School Program",
        summary: "A new initiative provides educational support and meals for underprivileged children in the neighborhood.",
        sourceUrl: "https://www.propublica.org/article/2024/09/23/community-center-launches-free-after-school-program",
        content: "The Riverside Community Center has announced the launch of a comprehensive after-school program designed to support local children from low-income families. The program offers homework assistance, nutritious meals, and recreational activities at no cost to families.",
        categories: ["Education", "Community", "Food Security"],
        publishedAt: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
        imageUrl: null,
        sourceId: sourceIds[0],
      },
      {
        title: "Urban Farm Initiative Addresses Food Desert Challenges",
        summary: "New vertical farming project brings fresh produce to underserved communities while creating local jobs.",
        sourceUrl: "https://www.themarshallproject.org/2024/09/23/urban-farm-initiative-addresses-food-desert-challenges",
        content: "A groundbreaking urban farming initiative has transformed vacant lots in the city's east side into productive vertical gardens. The project not only provides fresh, affordable produce to residents but also creates sustainable employment opportunities for community members.",
        categories: ["Food Security", "Environment", "Community"],
        publishedAt: new Date(Date.now() - 5 * 60 * 60 * 1000), // 5 hours ago
        imageUrl: null,
        sourceId: sourceIds[1],
      },
      {
        title: "Healthcare Workers Launch Mobile Clinic for Homeless Population",
        summary: "Medical professionals volunteer their time to provide essential healthcare services to those without permanent housing.",
        sourceUrl: "https://revealnews.org/article/healthcare-workers-launch-mobile-clinic-homeless-population/",
        content: "A team of dedicated healthcare workers has launched a mobile medical clinic that visits homeless encampments and shelters throughout the city. The clinic provides basic medical care, mental health support, and connections to social services.",
        categories: ["Healthcare", "Social Justice", "Poverty"],
        publishedAt: new Date(Date.now() - 8 * 60 * 60 * 1000), // 8 hours ago
        imageUrl: null,
        sourceId: sourceIds[2],
      },
      {
        title: "Student-Led Environmental Club Plants 1,000 Trees in City Parks",
        summary: "High school environmental group completes ambitious reforestation project with community volunteers.",
        sourceUrl: "https://www.propublica.org/article/2024/09/22/student-environmental-club-plants-1000-trees-city-parks",
        content: "Students from Lincoln High School's Environmental Action Club have successfully planted over 1,000 trees across five city parks as part of their year-long sustainability project. The initiative involved over 200 community volunteers and has significantly improved air quality in participating neighborhoods.",
        categories: ["Environment", "Education", "Community"],
        publishedAt: new Date(Date.now() - 12 * 60 * 60 * 1000), // 12 hours ago
        imageUrl: null,
        sourceId: sourceIds[0],
      },
      {
        title: "Local Business Owners Create Scholarship Fund for Underprivileged Students",
        summary: "Small business coalition establishes $50,000 annual scholarship program for first-generation college students.",
        sourceUrl: "https://www.themarshallproject.org/2024/09/22/local-business-owners-create-scholarship-fund-underprivileged-students",
        content: "A coalition of local business owners has established the 'First Steps Forward' scholarship fund, which will provide $50,000 annually to support first-generation college students from the community. The program covers tuition, books, and living expenses for qualifying students.",
        categories: ["Education", "Community", "Social Justice"],
        publishedAt: new Date(Date.now() - 18 * 60 * 60 * 1000), // 18 hours ago
        imageUrl: null,
        sourceId: sourceIds[1],
      },
      {
        title: "Neighborhood Watch Program Reduces Crime by 40% in Six Months",
        summary: "Community-led safety initiative shows significant results in improving neighborhood security and unity.",
        sourceUrl: "https://revealnews.org/article/neighborhood-watch-program-reduces-crime-40-percent-six-months/",
        content: "The Maple Street Neighborhood Watch program has achieved remarkable results, with local police reporting a 40% reduction in property crimes since the program's launch six months ago. The initiative has also strengthened community bonds and improved communication between residents and law enforcement.",
        categories: ["Community", "Social Justice"],
        publishedAt: new Date(Date.now() - 24 * 60 * 60 * 1000), // 1 day ago
        imageUrl: null,
        sourceId: sourceIds[2],
      }
    ];

    sampleArticles.forEach(article => {
      const id = randomUUID();
      const newArticle: Article = {
        ...article,
        id,
        scrapedAt: new Date(),
      };
      this.articles.set(id, newArticle);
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
      isActive: insertSource.isActive || null,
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
