import { type Source, type InsertSource, type Article, type InsertArticle, type ReorderArticles, sources, articles, deletedArticles } from "@shared/schema";
import { db } from "./db";
import { eq, and, or, ilike, desc, inArray, asc, sql } from "drizzle-orm";

export interface IStorage {
  // Sources
  getSources(): Promise<Source[]>;
  getSource(id: string): Promise<Source | undefined>;
  createSource(source: InsertSource): Promise<Source>;
  updateSource(id: string, updates: Partial<InsertSource>): Promise<Source | undefined>;
  deleteSource(id: string): Promise<boolean>;
  getSourceName(sourceId: string | null): Promise<string>;

  // Articles
  getArticles(filters?: {
    search?: string;
    categories?: string[];
    sourceIds?: string[];
    limit?: number;
    offset?: number;
    daysBack?: number;
  }): Promise<Article[]>;
  getArticle(id: string): Promise<Article | undefined>;
  createArticle(article: InsertArticle): Promise<Article>;
  getArticlesBySourceId(sourceId: string): Promise<Article[]>;
  searchArticles(query: string): Promise<Article[]>;
  
  // Admin functions
  reorderArticles(reorderData: ReorderArticles): Promise<boolean>;
  getArticlesOrderedByDisplay(): Promise<Article[]>;
  updateArticleImageVisibility(articleId: string, showImage: boolean): Promise<boolean>;
  updateArticleCategories(articleId: string, categories: string[]): Promise<boolean>;
  deleteArticle(id: string): Promise<boolean>;
  
  // Deleted articles tracking
  isArticleDeleted(sourceUrl: string): Promise<boolean>;
}

export class DatabaseStorage implements IStorage {
  // Sources
  async getSources(): Promise<Source[]> {
    return await db.select().from(sources);
  }

  async getSource(id: string): Promise<Source | undefined> {
    const result = await db.select().from(sources).where(eq(sources.id, id));
    return result[0] || undefined;
  }

  async createSource(insertSource: InsertSource): Promise<Source> {
    const result = await db.insert(sources).values(insertSource).returning();
    return result[0];
  }

  async updateSource(id: string, updates: Partial<InsertSource>): Promise<Source | undefined> {
    const result = await db
      .update(sources)
      .set(updates)
      .where(eq(sources.id, id))
      .returning();
    return result[0] || undefined;
  }

  async deleteSource(id: string): Promise<boolean> {
    const result = await db.delete(sources).where(eq(sources.id, id));
    return (result.rowCount || 0) > 0;
  }

  // Articles
  async getArticles(filters?: {
    search?: string;
    categories?: string[];
    sourceIds?: string[];
    limit?: number;
    offset?: number;
    daysBack?: number;
  }): Promise<Article[]> {
    console.log('[DEBUG] getArticles called with filters:', JSON.stringify(filters, null, 2));
    let query = db.select().from(articles);
    
    const conditions = [];

    // Filter articles based on daysBack parameter (default 7 days)
    const daysBack = filters?.daysBack || 7;
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysBack);
    const cutoff = cutoffDate.toISOString();
    conditions.push(
      sql`(${articles.publishedAt} >= ${cutoff} OR ${articles.scrapedAt} >= ${cutoff})`
    );

    if (filters?.search) {
      const searchLower = `%${filters.search.toLowerCase()}%`;
      conditions.push(
        or(
          ilike(articles.title, searchLower),
          ilike(articles.summary, searchLower)
        )
      );
    }

    if (filters?.sourceIds?.length) {
      // Only filter if there are valid sourceIds, excluding null/undefined values
      const validSourceIds = filters.sourceIds.filter(id => id);
      if (validSourceIds.length > 0) {
        conditions.push(inArray(articles.sourceId, validSourceIds));
      }
    }

    if (filters?.categories?.length) {
      // Filter articles by categories - check if article's categories array overlaps with requested categories
      // Use PostgreSQL's && operator to check array overlap
      // Cast the JavaScript array to a PostgreSQL array using ARRAY constructor
      conditions.push(
        sql`${articles.categories} && ARRAY[${sql.join(filters.categories.map(cat => sql`${cat}`), sql`, `)}]`
      );
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }

    // Sort by display order first, then by published date, newest first, then by scraped date
    query = query.orderBy(asc(articles.displayOrder), desc(articles.publishedAt), desc(articles.scrapedAt)) as any;

    if (filters?.offset) {
      query = query.offset(filters.offset) as any;
    }

    if (filters?.limit) {
      query = query.limit(filters.limit) as any;
    }

    return await query;
  }

  async getArticle(id: string): Promise<Article | undefined> {
    const result = await db.select().from(articles).where(eq(articles.id, id));
    return result[0] || undefined;
  }

  async createArticle(insertArticle: InsertArticle): Promise<Article> {
    const result = await db.insert(articles).values(insertArticle).returning();
    return result[0];
  }

  async getArticlesBySourceId(sourceId: string): Promise<Article[]> {
    return await db.select().from(articles).where(eq(articles.sourceId, sourceId));
  }

  async searchArticles(query: string): Promise<Article[]> {
    return this.getArticles({ search: query });
  }

  async getSourceName(sourceId: string | null): Promise<string> {
    if (!sourceId) return 'Unknown Source';
    const source = await this.getSource(sourceId);
    return source?.name || 'Unknown Source';
  }

  // Admin functions
  async reorderArticles(reorderData: ReorderArticles): Promise<boolean> {
    try {
      // Update display order for each article
      for (const item of reorderData.articleOrders) {
        await db
          .update(articles)
          .set({ displayOrder: item.displayOrder })
          .where(eq(articles.id, item.id));
      }
      return true;
    } catch (error) {
      console.error('Error reordering articles:', error);
      return false;
    }
  }

  async getArticlesOrderedByDisplay(): Promise<Article[]> {
    return await db
      .select()
      .from(articles)
      .orderBy(asc(articles.displayOrder), desc(articles.publishedAt));
  }

  async updateArticleImageVisibility(articleId: string, showImage: boolean): Promise<boolean> {
    try {
      const result = await db
        .update(articles)
        .set({ showImage })
        .where(eq(articles.id, articleId))
        .returning();
      return result.length > 0;
    } catch (error) {
      console.error('Error updating article image visibility:', error);
      return false;
    }
  }

  async updateArticleCategories(articleId: string, categories: string[]): Promise<boolean> {
    try {
      const result = await db
        .update(articles)
        .set({ categories })
        .where(eq(articles.id, articleId))
        .returning();
      return result.length > 0;
    } catch (error) {
      console.error('Error updating article categories:', error);
      return false;
    }
  }

  async deleteArticle(id: string): Promise<boolean> {
    try {
      // First get the article to retrieve its sourceUrl
      const article = await this.getArticle(id);
      if (!article) {
        return false;
      }

      // Save the sourceUrl to deletedArticles table
      await db.insert(deletedArticles).values({ sourceUrl: article.sourceUrl }).onConflictDoNothing();

      // Delete the article
      const result = await db.delete(articles).where(eq(articles.id, id));
      return (result.rowCount || 0) > 0;
    } catch (error) {
      console.error('Error deleting article:', error);
      return false;
    }
  }

  async isArticleDeleted(sourceUrl: string): Promise<boolean> {
    try {
      const result = await db.select().from(deletedArticles).where(eq(deletedArticles.sourceUrl, sourceUrl)).limit(1);
      return result.length > 0;
    } catch (error) {
      console.error('Error checking if article is deleted:', error);
      return false;
    }
  }
}

export const storage = new DatabaseStorage();