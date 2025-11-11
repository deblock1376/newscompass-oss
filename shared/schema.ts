import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, json, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const sources = pgTable("sources", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  url: text("url").notNull(),
  rssUrl: text("rss_url"),
  categories: text("categories").array().default([]),
  isActive: varchar("is_active").default("true"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const articles = pgTable("articles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  summary: text("summary"),
  content: text("content"),
  sourceId: varchar("source_id").references(() => sources.id, { onDelete: "cascade" }),
  sourceUrl: text("source_url").notNull(),
  publishedAt: timestamp("published_at"),
  categories: text("categories").array().default([]),
  imageUrl: text("image_url"),
  showImage: boolean("show_image").default(false),
  scrapedAt: timestamp("scraped_at").defaultNow(),
  displayOrder: integer("display_order").default(0),
});

export const deletedArticles = pgTable("deleted_articles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sourceUrl: text("source_url").notNull().unique(),
  deletedAt: timestamp("deleted_at").defaultNow(),
});

export const sections = pgTable("sections", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  hidden: boolean("hidden").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const sourceSections = pgTable("source_sections", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sourceId: varchar("source_id").references(() => sources.id, { onDelete: "cascade" }).notNull(),
  sectionId: varchar("section_id").references(() => sections.id, { onDelete: "cascade" }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSourceSchema = createInsertSchema(sources).omit({
  id: true,
  createdAt: true,
});

export const insertArticleSchema = createInsertSchema(articles).omit({
  id: true,
  scrapedAt: true,
});

export const insertDeletedArticleSchema = createInsertSchema(deletedArticles).omit({
  id: true,
  deletedAt: true,
});

export const insertSectionSchema = createInsertSchema(sections).omit({
  id: true,
  createdAt: true,
});

export const insertSourceSectionSchema = createInsertSchema(sourceSections).omit({
  id: true,
  createdAt: true,
});

export type InsertSource = z.infer<typeof insertSourceSchema>;
export type Source = typeof sources.$inferSelect;
export type InsertArticle = z.infer<typeof insertArticleSchema>;
export type Article = typeof articles.$inferSelect;
export type InsertDeletedArticle = z.infer<typeof insertDeletedArticleSchema>;
export type DeletedArticle = typeof deletedArticles.$inferSelect;
export type InsertSection = z.infer<typeof insertSectionSchema>;
export type Section = typeof sections.$inferSelect;
export type InsertSourceSection = z.infer<typeof insertSourceSectionSchema>;
export type SourceSection = typeof sourceSections.$inferSelect;

// Chat interface schemas
export const chatQuerySchema = z.object({
  query: z.string().min(1, "Query cannot be empty"),
  mode: z.enum(["list", "summarize", "generate"]).default("list"),
  conversationId: z.string().optional(),
  previousQueries: z.array(z.string()).default([]),
  maxResults: z.number().min(1).max(50).default(10),
});

export const chatMessageSchema = z.object({
  id: z.string(),
  type: z.enum(["user", "assistant"]),
  content: z.string(),
  timestamp: z.string(), // ISO string for JSON compatibility
  articleReferences: z.array(z.string()).default([]), // Article IDs referenced in response
});

export const chatResponseSchema = z.object({
  conversationId: z.string(),
  response: z.string(),
  articleReferences: z.array(z.object({
    id: z.string(),
    title: z.string(),
    sourceName: z.string(),
    relevanceScore: z.number(),
  })).default([]),
  suggestedQueries: z.array(z.string()).default([]),
  mode: z.enum(["list", "summarize", "generate"]),
  processingTime: z.number().optional(),
});

export type ChatQuery = z.infer<typeof chatQuerySchema>;
export type ChatMessage = z.infer<typeof chatMessageSchema>;
export type ChatResponse = z.infer<typeof chatResponseSchema>;

// Admin interface schemas
export const adminAuthSchema = z.object({
  password: z.string().min(1, "Password is required"),
});

export const updateArticleOrderSchema = z.object({
  articleId: z.string(),
  newOrder: z.number(),
});

export const reorderArticlesSchema = z.object({
  articleOrders: z.array(z.object({
    id: z.string(),
    displayOrder: z.number(),
  })),
});

export const updateArticleImageSchema = z.object({
  articleId: z.string(),
  showImage: z.boolean(),
});

export const updateArticleCategoriesSchema = z.object({
  articleId: z.string(),
  categories: z.array(z.string()),
});

export type AdminAuth = z.infer<typeof adminAuthSchema>;
export type UpdateArticleOrder = z.infer<typeof updateArticleOrderSchema>;
export type ReorderArticles = z.infer<typeof reorderArticlesSchema>;
export type UpdateArticleImage = z.infer<typeof updateArticleImageSchema>;
export type UpdateArticleCategories = z.infer<typeof updateArticleCategoriesSchema>;
