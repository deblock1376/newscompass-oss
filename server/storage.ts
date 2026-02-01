import { type Source, type InsertSource, type Author, type InsertAuthor, type Article, type InsertArticle, type ReorderArticles, type Section, type InsertSection, type SourceSection, type InsertSourceSection, type AiPrompt, type InsertAiPrompt, type SiteConfig, type InsertSiteConfig, type Category, type InsertCategory, sources, authors, articles, deletedArticles, sections, sourceSections, sectionArticleOrder, aiPrompts, siteConfig, categories, DEFAULT_AI_PROMPTS } from "@shared/schema";
import { db } from "./db";
import { eq, and, or, ilike, desc, inArray, asc, sql } from "drizzle-orm";

// Helper to parse PostgreSQL array strings like "{foo,bar}" into JS arrays
function parsePgArray(value: any): string[] {
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value === 'string' && value.startsWith('{') && value.endsWith('}')) {
    const inner = value.slice(1, -1);
    if (inner === '') return [];
    return inner.split(',').map(s => s.trim());
  }
  return [];
}

// Helper to interleave articles by source for feed diversity
// This spaces out articles from the same source so they don't appear consecutively
function interleaveArticlesBySource<T extends { sourceId: string | null }>(articles: T[]): T[] {
  if (articles.length <= 2) return articles;
  
  // Group articles by sourceId
  const sourceGroups = new Map<string, T[]>();
  for (const article of articles) {
    const key = article.sourceId || 'unknown';
    if (!sourceGroups.has(key)) {
      sourceGroups.set(key, []);
    }
    sourceGroups.get(key)!.push(article);
  }
  
  // Create result array by round-robin picking from each source
  const result: T[] = [];
  const sources = Array.from(sourceGroups.keys());
  let hasMore = true;
  let index = 0;
  
  while (hasMore) {
    hasMore = false;
    for (const sourceKey of sources) {
      const group = sourceGroups.get(sourceKey)!;
      if (index < group.length) {
        result.push(group[index]);
        if (index + 1 < group.length) hasMore = true;
      }
    }
    index++;
  }
  
  return result;
}

export interface IStorage {
  // Sources
  getSources(): Promise<Source[]>;
  getSource(id: string): Promise<Source | undefined>;
  createSource(source: InsertSource): Promise<Source>;
  updateSource(id: string, updates: Partial<InsertSource>): Promise<Source | undefined>;
  deleteSource(id: string): Promise<boolean>;
  getSourceName(sourceId: string | null): Promise<string>;
  getSourceByName(name: string): Promise<Source | undefined>;

  // Authors
  getAuthors(filters?: { limit?: number; offset?: number; excludeHiddenSections?: boolean }): Promise<(Author & { sourceIds?: string[] })[]>;
  getAuthorsBySection(sectionSlug: string, filters?: { limit?: number; offset?: number }): Promise<(Author & { sourceIds?: string[] })[]>;
  getAuthor(id: string): Promise<Author | undefined>;
  getAuthorBySlug(slug: string): Promise<Author | undefined>;
  getAuthorByName(name: string): Promise<Author | undefined>;
  createAuthor(author: InsertAuthor): Promise<Author>;
  updateAuthor(id: string, updates: Partial<InsertAuthor>): Promise<Author | undefined>;
  findOrCreateAuthor(name: string): Promise<Author>;
  getAuthorArticles(authorId: string, filters?: { limit?: number; offset?: number; daysBack?: number }): Promise<Article[]>;
  updateAuthorCategories(authorId: string): Promise<void>;

  // Articles
  getArticles(filters?: {
    search?: string;
    categories?: string[];
    sourceIds?: string[];
    limit?: number;
    offset?: number;
    daysBack?: number;
    sourceDiversity?: boolean;
  }): Promise<Article[]>;
  getArticle(id: string): Promise<Article | undefined>;
  getArticleBySourceUrl(sourceUrl: string): Promise<Article | undefined>;
  getSharedReportingArticles(limit?: number): Promise<Article[]>;
  createArticle(article: InsertArticle): Promise<Article>;
  getArticlesBySourceId(sourceId: string): Promise<Article[]>;
  searchArticles(query: string): Promise<Article[]>;
  
  // Admin functions
  reorderArticles(reorderData: ReorderArticles): Promise<boolean>;
  getArticlesOrderedByDisplay(): Promise<Article[]>;
  updateArticleImageVisibility(articleId: string, showImage: boolean): Promise<boolean>;
  updateArticleCategories(articleId: string, categories: string[]): Promise<boolean>;
  updateArticleCustomTitle(articleId: string, customTitle: string | null): Promise<boolean>;
  deleteArticle(id: string): Promise<boolean>;
  
  // Deleted articles tracking
  isArticleDeleted(sourceUrl: string): Promise<boolean>;

  // Sections
  getSections(): Promise<Section[]>;
  getSection(id: string): Promise<Section | undefined>;
  getSectionBySlug(slug: string): Promise<Section | undefined>;
  createSection(section: InsertSection): Promise<Section>;
  updateSection(id: string, updates: Partial<InsertSection>): Promise<Section | undefined>;
  deleteSection(id: string): Promise<boolean>;
  getSectionArticles(sectionId: string, filters?: {
    search?: string;
    categories?: string[];
    limit?: number;
    offset?: number;
    daysBack?: number;
  }): Promise<Article[]>;

  // Source-Section associations
  assignSourceToSection(sourceId: string, sectionId: string): Promise<SourceSection>;
  removeSourceFromSection(sourceId: string, sectionId: string): Promise<boolean>;
  getSourcesBySection(sectionId: string): Promise<Source[]>;
  getSectionsBySource(sourceId: string): Promise<Section[]>;

  // Section Article Ordering
  setSectionArticleOrder(sectionId: string, articleOrders: Array<{ articleId: string; displayOrder: number }>): Promise<boolean>;
  getSectionArticleOrder(sectionId: string): Promise<Array<{ articleId: string; displayOrder: number }>>;
  clearSectionArticleOrder(sectionId: string): Promise<boolean>;

  // AI Prompts
  getPrompt(promptKey: string): Promise<string>;
  updatePrompt(promptKey: string, promptText: string): Promise<AiPrompt | undefined>;
  listPrompts(): Promise<AiPrompt[]>;
  initializePrompts(): Promise<void>;

  // Site Configuration
  getSiteConfig(): Promise<SiteConfig | undefined>;
  updateSiteConfig(updates: Partial<InsertSiteConfig>): Promise<SiteConfig>;
  initializeSiteConfig(): Promise<SiteConfig>;

  // Categories
  getCategories(): Promise<Category[]>;
  getCategory(id: string): Promise<Category | undefined>;
  getCategoryBySlug(slug: string): Promise<Category | undefined>;
  createCategory(category: InsertCategory): Promise<Category>;
  updateCategory(id: string, updates: Partial<InsertCategory>): Promise<Category | undefined>;
  deleteCategory(id: string): Promise<boolean>;
  initializeDefaultCategories(): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // Simple in-memory cache for AI prompts
  private promptCache: Map<string, { text: string; cachedAt: number }> = new Map();
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5 minutes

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

  // Authors
  async getAuthors(filters?: { limit?: number; offset?: number; excludeHiddenSections?: boolean }): Promise<(Author & { sourceIds?: string[] })[]> {
    const limit = filters?.limit ?? 1000;
    const offset = filters?.offset ?? 0;
    
    if (filters?.excludeHiddenSections) {
      // Get authors who have articles from sources NOT exclusively in hidden sections
      // This means: authors whose articles come from sources that are either:
      // - Not in any section (legacy sources)
      // - In at least one non-hidden section
      const result = await db.execute(sql`
        SELECT DISTINCT
          a.id,
          a.name,
          a.slug,
          a.categories,
          COALESCE((
            SELECT COUNT(*) FROM articles art
            WHERE art.author_id = a.id
            AND (
              -- Source not in any section (legacy)
              art.source_id NOT IN (SELECT source_id FROM source_sections)
              OR
              -- Source is in at least one non-hidden section
              art.source_id IN (
                SELECT ss.source_id FROM source_sections ss
                JOIN sections sec ON ss.section_id = sec.id
                WHERE sec.hidden = false
              )
            )
          ), 0)::int as "articleCount",
          COALESCE(ARRAY(
            SELECT DISTINCT art.source_id FROM articles art
            WHERE art.author_id = a.id AND art.source_id IS NOT NULL
          ), '{}') as "sourceIds",
          a.created_at as "createdAt",
          a.updated_at as "updatedAt"
        FROM authors a
        WHERE EXISTS (
          SELECT 1 FROM articles art
          WHERE art.author_id = a.id
          AND (
            art.source_id NOT IN (SELECT source_id FROM source_sections)
            OR
            art.source_id IN (
              SELECT ss.source_id FROM source_sections ss
              JOIN sections sec ON ss.section_id = sec.id
              WHERE sec.hidden = false
            )
          )
        )
        ORDER BY "articleCount" DESC
        LIMIT ${limit}
        OFFSET ${offset}
      `);
      
      return (result.rows as any[]).map(row => ({
        ...row,
        categories: parsePgArray(row.categories),
        sourceIds: parsePgArray(row.sourceIds),
      })) as (Author & { sourceIds?: string[] })[];
    }
    
    // Default: get all authors with article counts and source IDs
    const result = await db.execute(sql`
      SELECT 
        a.id,
        a.name,
        a.slug,
        a.categories,
        COALESCE((SELECT COUNT(*) FROM articles WHERE author_id = a.id), 0)::int as "articleCount",
        COALESCE(ARRAY(
          SELECT DISTINCT source_id FROM articles 
          WHERE author_id = a.id AND source_id IS NOT NULL
        ), '{}') as "sourceIds",
        a.created_at as "createdAt",
        a.updated_at as "updatedAt"
      FROM authors a
      ORDER BY (SELECT COUNT(*) FROM articles WHERE author_id = a.id) DESC
      LIMIT ${limit}
      OFFSET ${offset}
    `);
    
    return (result.rows as any[]).map(row => ({
      ...row,
      categories: parsePgArray(row.categories),
      sourceIds: parsePgArray(row.sourceIds),
    })) as (Author & { sourceIds?: string[] })[];
  }

  async getAuthorsBySection(sectionSlug: string, filters?: { limit?: number; offset?: number }): Promise<(Author & { sourceIds?: string[] })[]> {
    const limit = filters?.limit ?? 1000;
    const offset = filters?.offset ?? 0;
    
    // Get authors who have articles from sources in the specified section
    const result = await db.execute(sql`
      SELECT DISTINCT
        a.id,
        a.name,
        a.slug,
        a.categories,
        COALESCE((
          SELECT COUNT(*) FROM articles art
          WHERE art.author_id = a.id
          AND art.source_id IN (
            SELECT ss.source_id FROM source_sections ss
            JOIN sections sec ON ss.section_id = sec.id
            WHERE sec.slug = ${sectionSlug}
          )
        ), 0)::int as "articleCount",
        COALESCE(ARRAY(
          SELECT DISTINCT art.source_id FROM articles art
          WHERE art.author_id = a.id AND art.source_id IS NOT NULL
        ), '{}') as "sourceIds",
        a.created_at as "createdAt",
        a.updated_at as "updatedAt"
      FROM authors a
      WHERE EXISTS (
        SELECT 1 FROM articles art
        WHERE art.author_id = a.id
        AND art.source_id IN (
          SELECT ss.source_id FROM source_sections ss
          JOIN sections sec ON ss.section_id = sec.id
          WHERE sec.slug = ${sectionSlug}
        )
      )
      ORDER BY "articleCount" DESC
      LIMIT ${limit}
      OFFSET ${offset}
    `);
    
    return (result.rows as any[]).map(row => ({
      ...row,
      categories: parsePgArray(row.categories),
      sourceIds: parsePgArray(row.sourceIds),
    })) as (Author & { sourceIds?: string[] })[];
  }

  async getAuthor(id: string): Promise<Author | undefined> {
    const result = await db.select().from(authors).where(eq(authors.id, id));
    return result[0] || undefined;
  }

  async getAuthorBySlug(slug: string): Promise<Author | undefined> {
    const result = await db.select().from(authors).where(eq(authors.slug, slug));
    return result[0] || undefined;
  }

  async getAuthorByName(name: string): Promise<Author | undefined> {
    const result = await db.select().from(authors).where(eq(authors.name, name));
    return result[0] || undefined;
  }

  async createAuthor(insertAuthor: InsertAuthor): Promise<Author> {
    const result = await db.insert(authors).values(insertAuthor).returning();
    return result[0];
  }

  async updateAuthor(id: string, updates: Partial<InsertAuthor>): Promise<Author | undefined> {
    const result = await db
      .update(authors)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(authors.id, id))
      .returning();
    return result[0] || undefined;
  }

  private createSlug(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim();
  }

  async findOrCreateAuthor(name: string): Promise<Author> {
    const trimmedName = name.trim();
    
    // Try to find existing author by name
    const existing = await this.getAuthorByName(trimmedName);
    if (existing) {
      return existing;
    }

    // Create new author with slug
    const slug = this.createSlug(trimmedName);
    
    // Check for slug conflicts
    let finalSlug = slug;
    let counter = 1;
    while (await this.getAuthorBySlug(finalSlug)) {
      finalSlug = `${slug}-${counter}`;
      counter++;
    }

    return await this.createAuthor({
      name: trimmedName,
      slug: finalSlug,
      categories: [],
      articleCount: 0,
    });
  }

  async getAuthorArticles(authorId: string, filters?: { limit?: number; offset?: number; daysBack?: number }): Promise<Article[]> {
    const conditions = [eq(articles.authorId, authorId)];
    
    if (filters?.daysBack) {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - filters.daysBack);
      conditions.push(
        or(
          sql`${articles.publishedAt} >= ${cutoffDate.toISOString()}`,
          sql`${articles.scrapedAt} >= ${cutoffDate.toISOString()}`
        )!
      );
    }
    
    let query = db
      .select()
      .from(articles)
      .where(and(...conditions))
      .orderBy(desc(articles.publishedAt))
      .$dynamic();
    
    if (filters?.limit) {
      query = query.limit(filters.limit);
    }
    if (filters?.offset) {
      query = query.offset(filters.offset);
    }
    
    return await query;
  }

  async updateAuthorCategories(authorId: string): Promise<void> {
    // Get all articles by this author
    const authorArticles = await this.getAuthorArticles(authorId);
    
    // Collect all categories from their articles
    const categoryCount = new Map<string, number>();
    for (const article of authorArticles) {
      if (article.categories) {
        for (const cat of article.categories) {
          categoryCount.set(cat, (categoryCount.get(cat) || 0) + 1);
        }
      }
    }

    // Sort by frequency and take top categories
    const sortedCategories = Array.from(categoryCount.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([cat]) => cat);

    // Update author with categories and article count
    await this.updateAuthor(authorId, {
      categories: sortedCategories,
      articleCount: authorArticles.length,
    });
  }

  // Articles
  async getArticles(filters?: {
    search?: string;
    categories?: string[];
    sourceIds?: string[];
    limit?: number;
    offset?: number;
    daysBack?: number;
    sourceDiversity?: boolean;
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

    const result = await query;
    
    // Apply source diversity interleaving if enabled (defaults to true if not specified)
    if (filters?.sourceDiversity !== false) {
      return interleaveArticlesBySource(result);
    }
    
    return result;
  }

  async getArticle(id: string): Promise<Article | undefined> {
    const result = await db.select().from(articles).where(eq(articles.id, id));
    return result[0] || undefined;
  }

  async getArticleBySourceUrl(sourceUrl: string): Promise<Article | undefined> {
    const result = await db.select().from(articles).where(eq(articles.sourceUrl, sourceUrl));
    return result[0] || undefined;
  }

  async getSharedReportingArticles(limit: number = 5): Promise<Article[]> {
    const result = await db.select()
      .from(articles)
      .where(sql`${articles.sourceUrl} LIKE '/shared-reporting/%'`)
      .orderBy(desc(articles.publishedAt))
      .limit(limit);
    return result;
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

  async getSourceByName(name: string): Promise<Source | undefined> {
    const result = await db.select().from(sources).where(eq(sources.name, name));
    return result[0] || undefined;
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
    // Get all articles first
    const allArticles = await db
      .select()
      .from(articles)
      .orderBy(asc(articles.displayOrder), desc(articles.publishedAt));
    
    // Find the AJP section
    const allSections = await this.getSections();
    const ajpSection = allSections.find(s => s.slug === 'ajp');
    
    if (!ajpSection) {
      // No AJP section exists, return all articles
      return allArticles;
    }
    
    // Get sources assigned to the AJP section
    const ajpSources = await this.getSourcesBySection(ajpSection.id);
    const ajpSourceIds = new Set(ajpSources.map(s => s.id));
    
    // Filter out articles from AJP sources
    return allArticles.filter(article => {
      if (!article.sourceId) return true; // Keep articles without a source
      return !ajpSourceIds.has(article.sourceId);
    });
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

  async updateArticleCustomTitle(articleId: string, customTitle: string | null): Promise<boolean> {
    try {
      const result = await db
        .update(articles)
        .set({ customTitle })
        .where(eq(articles.id, articleId))
        .returning();
      return result.length > 0;
    } catch (error) {
      console.error('Error updating article custom title:', error);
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

  // Sections
  async getSections(): Promise<Section[]> {
    return await db.select().from(sections);
  }

  async getSection(id: string): Promise<Section | undefined> {
    const result = await db.select().from(sections).where(eq(sections.id, id));
    return result[0] || undefined;
  }

  async getSectionBySlug(slug: string): Promise<Section | undefined> {
    const result = await db.select().from(sections).where(eq(sections.slug, slug));
    return result[0] || undefined;
  }

  async createSection(insertSection: InsertSection): Promise<Section> {
    const result = await db.insert(sections).values(insertSection).returning();
    return result[0];
  }

  async updateSection(id: string, updates: Partial<InsertSection>): Promise<Section | undefined> {
    const result = await db
      .update(sections)
      .set(updates)
      .where(eq(sections.id, id))
      .returning();
    return result[0] || undefined;
  }

  async deleteSection(id: string): Promise<boolean> {
    const result = await db.delete(sections).where(eq(sections.id, id));
    return (result.rowCount || 0) > 0;
  }

  async getSectionArticles(sectionId: string, filters?: {
    search?: string;
    categories?: string[];
    limit?: number;
    offset?: number;
    daysBack?: number;
  }): Promise<Article[]> {
    // Get the current section
    const currentSection = await this.getSection(sectionId);
    if (!currentSection) {
      return [];
    }

    // Get sources for this section
    const sectionSources = await this.getSourcesBySection(sectionId);
    let sourceIds = sectionSources.map(s => s.id);

    // EXCLUSIVE RULE: If this is NOT the AJP section, exclude sources that are in AJP
    if (currentSection.slug !== 'ajp') {
      const allSections = await this.getSections();
      const ajpSection = allSections.find(s => s.slug === 'ajp');
      
      if (ajpSection) {
        const ajpSources = await this.getSourcesBySection(ajpSection.id);
        const ajpSourceIds = ajpSources.map(s => s.id);
        sourceIds = sourceIds.filter(id => !ajpSourceIds.includes(id));
      }
    }

    if (sourceIds.length === 0) {
      return [];
    }

    // Check if custom ordering exists for this section
    const customOrder = await this.getSectionArticleOrder(sectionId);

    // Build base query conditions
    const conditions = [];
    const daysBack = filters?.daysBack || 7;
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysBack);
    const cutoff = cutoffDate.toISOString();
    
    conditions.push(
      sql`(${articles.publishedAt} >= ${cutoff} OR ${articles.scrapedAt} >= ${cutoff})`
    );
    conditions.push(inArray(articles.sourceId, sourceIds));

    if (filters?.search) {
      const searchLower = `%${filters.search.toLowerCase()}%`;
      conditions.push(
        or(
          ilike(articles.title, searchLower),
          ilike(articles.summary, searchLower)
        )
      );
    }

    if (filters?.categories && filters.categories.length > 0) {
      conditions.push(
        sql`${articles.categories} && ARRAY[${sql.join(filters.categories.map(c => sql`${c}`), sql`, `)}]::text[]`
      );
    }

    // If custom ordering exists, join with section_article_order and order by displayOrder
    if (customOrder.length > 0) {
      const query = db
        .select({
          id: articles.id,
          title: articles.title,
          customTitle: articles.customTitle,
          summary: articles.summary,
          content: articles.content,
          sourceId: articles.sourceId,
          authorId: articles.authorId,
          authorName: articles.authorName,
          sourceUrl: articles.sourceUrl,
          publishedAt: articles.publishedAt,
          categories: articles.categories,
          imageUrl: articles.imageUrl,
          showImage: articles.showImage,
          scrapedAt: articles.scrapedAt,
          displayOrder: articles.displayOrder,
        })
        .from(articles)
        .leftJoin(
          sectionArticleOrder,
          and(
            eq(sectionArticleOrder.articleId, articles.id),
            eq(sectionArticleOrder.sectionId, sectionId)
          )
        )
        .where(and(...conditions))
        .orderBy(
          sql`CASE WHEN ${sectionArticleOrder.displayOrder} IS NOT NULL THEN 0 ELSE 1 END`,
          sql`COALESCE(${sectionArticleOrder.displayOrder}, 9999999)`,
          desc(articles.publishedAt)
        );

      if (filters?.limit) {
        query.limit(filters.limit);
      }
      if (filters?.offset) {
        query.offset(filters.offset);
      }

      return await query;
    } else {
      // No custom ordering, use default publishedAt ordering
      let query = db
        .select()
        .from(articles)
        .where(and(...conditions))
        .orderBy(desc(articles.publishedAt), desc(articles.scrapedAt));

      if (filters?.limit) {
        query.limit(filters.limit);
      }
      if (filters?.offset) {
        query.offset(filters.offset);
      }

      return await query;
    }
  }

  // Source-Section associations
  async assignSourceToSection(sourceId: string, sectionId: string): Promise<SourceSection> {
    const result = await db
      .insert(sourceSections)
      .values({ sourceId, sectionId })
      .returning();
    return result[0];
  }

  async removeSourceFromSection(sourceId: string, sectionId: string): Promise<boolean> {
    const result = await db
      .delete(sourceSections)
      .where(and(eq(sourceSections.sourceId, sourceId), eq(sourceSections.sectionId, sectionId)));
    return (result.rowCount || 0) > 0;
  }

  async getSourcesBySection(sectionId: string): Promise<Source[]> {
    const result = await db
      .select({ 
        id: sources.id,
        name: sources.name,
        url: sources.url,
        rssUrl: sources.rssUrl,
        categories: sources.categories,
        isActive: sources.isActive,
        createdAt: sources.createdAt,
      })
      .from(sourceSections)
      .innerJoin(sources, eq(sourceSections.sourceId, sources.id))
      .where(eq(sourceSections.sectionId, sectionId));
    return result;
  }

  async getSectionsBySource(sourceId: string): Promise<Section[]> {
    const result = await db
      .select({
        id: sections.id,
        name: sections.name,
        slug: sections.slug,
        description: sections.description,
        hidden: sections.hidden,
        showImages: sections.showImages,
        createdAt: sections.createdAt,
      })
      .from(sourceSections)
      .innerJoin(sections, eq(sourceSections.sectionId, sections.id))
      .where(eq(sourceSections.sourceId, sourceId));
    return result;
  }

  // Section Article Ordering
  async setSectionArticleOrder(
    sectionId: string,
    articleOrders: Array<{ articleId: string; displayOrder: number }>
  ): Promise<boolean> {
    try {
      // Transactional: delete existing orders and insert new ones
      await db.delete(sectionArticleOrder).where(eq(sectionArticleOrder.sectionId, sectionId));
      
      if (articleOrders.length > 0) {
        await db.insert(sectionArticleOrder).values(
          articleOrders.map(({ articleId, displayOrder }) => ({
            sectionId,
            articleId,
            displayOrder,
          }))
        );
      }
      
      return true;
    } catch (error) {
      console.error('Error setting section article order:', error);
      return false;
    }
  }

  async getSectionArticleOrder(sectionId: string): Promise<Array<{ articleId: string; displayOrder: number }>> {
    const result = await db
      .select({
        articleId: sectionArticleOrder.articleId,
        displayOrder: sectionArticleOrder.displayOrder,
      })
      .from(sectionArticleOrder)
      .where(eq(sectionArticleOrder.sectionId, sectionId))
      .orderBy(asc(sectionArticleOrder.displayOrder));
    
    return result;
  }

  async clearSectionArticleOrder(sectionId: string): Promise<boolean> {
    try {
      await db.delete(sectionArticleOrder).where(eq(sectionArticleOrder.sectionId, sectionId));
      return true;
    } catch (error) {
      console.error('Error clearing section article order:', error);
      return false;
    }
  }

  // AI Prompts with caching
  async getPrompt(promptKey: string): Promise<string> {
    // Check cache first
    const cached = this.promptCache.get(promptKey);
    if (cached && Date.now() - cached.cachedAt < this.CACHE_TTL) {
      return cached.text;
    }

    // Try to fetch from database
    const result = await db.select().from(aiPrompts).where(eq(aiPrompts.promptKey, promptKey));
    
    if (result[0]) {
      // Cache and return
      this.promptCache.set(promptKey, { text: result[0].promptText, cachedAt: Date.now() });
      return result[0].promptText;
    }

    // Fall back to default if not in DB
    const defaultPrompt = DEFAULT_AI_PROMPTS[promptKey];
    if (defaultPrompt) {
      return defaultPrompt.text;
    }

    throw new Error(`Prompt not found: ${promptKey}`);
  }

  async updatePrompt(promptKey: string, promptText: string): Promise<AiPrompt | undefined> {
    // Validate prompt
    if (!promptText || promptText.trim().length === 0) {
      throw new Error('Prompt text cannot be empty');
    }
    if (promptText.length > 10000) {
      throw new Error('Prompt text is too long (max 10000 characters)');
    }

    // Update or insert
    const existing = await db.select().from(aiPrompts).where(eq(aiPrompts.promptKey, promptKey));
    
    let result;
    if (existing[0]) {
      // Update existing
      result = await db
        .update(aiPrompts)
        .set({ promptText, updatedAt: new Date() })
        .where(eq(aiPrompts.promptKey, promptKey))
        .returning();
    } else {
      // Insert new
      const description = DEFAULT_AI_PROMPTS[promptKey]?.description || `AI prompt for ${promptKey}`;
      result = await db.insert(aiPrompts).values({ promptKey, promptText, description }).returning();
    }

    // Invalidate cache
    this.promptCache.delete(promptKey);

    return result[0];
  }

  async listPrompts(): Promise<AiPrompt[]> {
    return await db.select().from(aiPrompts);
  }

  async initializePrompts(): Promise<void> {
    // Seed database with default prompts if they don't exist
    for (const [key, { text, description }] of Object.entries(DEFAULT_AI_PROMPTS)) {
      const existing = await db.select().from(aiPrompts).where(eq(aiPrompts.promptKey, key));
      if (existing.length === 0) {
        await db.insert(aiPrompts).values({ promptKey: key, promptText: text, description });
        console.log(`[Storage] Seeded default AI prompt: ${key}`);
      }
    }
  }

  // Site Configuration
  async getSiteConfig(): Promise<SiteConfig | undefined> {
    const result = await db.select().from(siteConfig);
    return result[0] || undefined;
  }

  async updateSiteConfig(updates: Partial<InsertSiteConfig>): Promise<SiteConfig> {
    const existing = await this.getSiteConfig();
    
    if (existing) {
      const result = await db
        .update(siteConfig)
        .set({ ...updates, updatedAt: new Date() })
        .where(eq(siteConfig.id, existing.id))
        .returning();
      return result[0];
    } else {
      const result = await db.insert(siteConfig).values(updates).returning();
      return result[0];
    }
  }

  async initializeSiteConfig(): Promise<SiteConfig> {
    const existing = await this.getSiteConfig();
    if (existing) {
      return existing;
    }
    const result = await db.insert(siteConfig).values({}).returning();
    return result[0];
  }

  // Categories
  async getCategories(): Promise<Category[]> {
    return await db.select().from(categories).orderBy(asc(categories.displayOrder));
  }

  async getCategory(id: string): Promise<Category | undefined> {
    const result = await db.select().from(categories).where(eq(categories.id, id));
    return result[0] || undefined;
  }

  async getCategoryBySlug(slug: string): Promise<Category | undefined> {
    const result = await db.select().from(categories).where(eq(categories.slug, slug));
    return result[0] || undefined;
  }

  async createCategory(category: InsertCategory): Promise<Category> {
    const result = await db.insert(categories).values(category).returning();
    return result[0];
  }

  async updateCategory(id: string, updates: Partial<InsertCategory>): Promise<Category | undefined> {
    const result = await db
      .update(categories)
      .set(updates)
      .where(eq(categories.id, id))
      .returning();
    return result[0] || undefined;
  }

  async deleteCategory(id: string): Promise<boolean> {
    const result = await db.delete(categories).where(eq(categories.id, id)).returning();
    return result.length > 0;
  }

  async initializeDefaultCategories(): Promise<void> {
    const existing = await this.getCategories();
    if (existing.length > 0) {
      return; // Already initialized
    }

    const defaultCategories: InsertCategory[] = [
      { name: "Data Centers", slug: "data-centers", emoji: "🖥️", color: "#6366f1", displayOrder: 1 },
      { name: "Climate", slug: "climate", emoji: "🌡️", color: "#3b82f6", displayOrder: 2 },
      { name: "Energy", slug: "energy", emoji: "⚡", color: "#eab308", displayOrder: 3 },
      { name: "Water", slug: "water", emoji: "💧", color: "#06b6d4", displayOrder: 4 },
      { name: "Public Lands", slug: "public-lands", emoji: "🏔️", color: "#84cc16", displayOrder: 5 },
      { name: "Wildlife", slug: "wildlife", emoji: "🦁", color: "#a855f7", displayOrder: 6 },
      { name: "Environment", slug: "environment", emoji: "🌿", color: "#22c55e", displayOrder: 7 },
      { name: "Extinction", slug: "extinction", emoji: "🦤", color: "#f59e0b", displayOrder: 8 },
    ];

    for (const cat of defaultCategories) {
      await this.createCategory(cat);
    }
    console.log('[Storage] Seeded default categories');
  }
}

export const storage = new DatabaseStorage();