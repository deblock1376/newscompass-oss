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
  priority: integer("priority").default(1),
  createdAt: timestamp("created_at").defaultNow(),
});

export const authors = pgTable("authors", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  categories: text("categories").array().default([]),
  articleCount: integer("article_count").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const articles = pgTable("articles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  customTitle: text("custom_title"),
  summary: text("summary"),
  content: text("content"),
  sourceId: varchar("source_id").references(() => sources.id, { onDelete: "cascade" }),
  authorId: varchar("author_id").references(() => authors.id, { onDelete: "set null" }),
  authorName: text("author_name"),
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
  showImages: boolean("show_images").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const sourceSections = pgTable("source_sections", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sourceId: varchar("source_id").references(() => sources.id, { onDelete: "cascade" }).notNull(),
  sectionId: varchar("section_id").references(() => sections.id, { onDelete: "cascade" }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const sectionArticleOrder = pgTable("section_article_order", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sectionId: varchar("section_id").references(() => sections.id, { onDelete: "cascade" }).notNull(),
  articleId: varchar("article_id").references(() => articles.id, { onDelete: "cascade" }).notNull(),
  displayOrder: integer("display_order").notNull(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const aiPrompts = pgTable("ai_prompts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  promptKey: text("prompt_key").notNull().unique(),
  promptText: text("prompt_text").notNull(),
  description: text("description"),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const siteConfig = pgTable("site_config", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  siteName: text("site_name").notNull().default("NewsCompass"),
  siteTagline: text("site_tagline").default("Curated journalism from independent newsrooms"),
  siteDescription: text("site_description").default("A news aggregation platform for quality journalism"),
  logoUrl: text("logo_url"),
  primaryColor: text("primary_color").default("#22c55e"),
  setupCompleted: boolean("setup_completed").default(false),
  sourceDiversity: boolean("source_diversity").default(true),
  maxArticlesPerSource: integer("max_articles_per_source"),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const categories = pgTable("categories", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  emoji: text("emoji").default("📰"),
  color: text("color").default("#6b7280"),
  description: text("description"),
  displayOrder: integer("display_order").default(0),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSourceSchema = createInsertSchema(sources).omit({
  id: true,
  createdAt: true,
});

export const insertAuthorSchema = createInsertSchema(authors).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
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

export const insertSectionArticleOrderSchema = createInsertSchema(sectionArticleOrder).omit({
  id: true,
  updatedAt: true,
});

export const insertAiPromptSchema = createInsertSchema(aiPrompts).omit({
  id: true,
  updatedAt: true,
});

export const insertSiteConfigSchema = createInsertSchema(siteConfig).omit({
  id: true,
  updatedAt: true,
});

export const insertCategorySchema = createInsertSchema(categories).omit({
  id: true,
  createdAt: true,
});

export type InsertSource = z.infer<typeof insertSourceSchema>;
export type Source = typeof sources.$inferSelect;
export type InsertAuthor = z.infer<typeof insertAuthorSchema>;
export type Author = typeof authors.$inferSelect;
export type InsertArticle = z.infer<typeof insertArticleSchema>;
export type Article = typeof articles.$inferSelect;
export type InsertDeletedArticle = z.infer<typeof insertDeletedArticleSchema>;
export type DeletedArticle = typeof deletedArticles.$inferSelect;
export type InsertSection = z.infer<typeof insertSectionSchema>;
export type Section = typeof sections.$inferSelect;
export type InsertSourceSection = z.infer<typeof insertSourceSectionSchema>;
export type SourceSection = typeof sourceSections.$inferSelect;
export type InsertSectionArticleOrder = z.infer<typeof insertSectionArticleOrderSchema>;
export type SectionArticleOrder = typeof sectionArticleOrder.$inferSelect;
export type InsertAiPrompt = z.infer<typeof insertAiPromptSchema>;
export type AiPrompt = typeof aiPrompts.$inferSelect;
export type InsertSiteConfig = z.infer<typeof insertSiteConfigSchema>;
export type SiteConfig = typeof siteConfig.$inferSelect;
export type InsertCategory = z.infer<typeof insertCategorySchema>;
export type Category = typeof categories.$inferSelect;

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

export const updateArticleTitleSchema = z.object({
  articleId: z.string(),
  customTitle: z.string().nullable(),
});

export const setSectionArticleOrderSchema = z.object({
  articleOrders: z.array(z.object({
    articleId: z.string(),
    displayOrder: z.number(),
  })).max(100, "Cannot manually order more than 100 articles per section"),
});

export type AdminAuth = z.infer<typeof adminAuthSchema>;
export type UpdateArticleOrder = z.infer<typeof updateArticleOrderSchema>;
export type ReorderArticles = z.infer<typeof reorderArticlesSchema>;
export type UpdateArticleImage = z.infer<typeof updateArticleImageSchema>;
export type UpdateArticleCategories = z.infer<typeof updateArticleCategoriesSchema>;
export type UpdateArticleTitle = z.infer<typeof updateArticleTitleSchema>;
export type SetSectionArticleOrder = z.infer<typeof setSectionArticleOrderSchema>;

// Default AI prompts
export const DEFAULT_AI_PROMPTS: Record<string, { text: string; description: string }> = {
  curation: {
    text: `You are a seasoned news editor with 15+ years of experience curating breaking news from multiple sources. Your specialty is identifying trending stories, evaluating newsworthiness, and presenting balanced coverage with editorial insight.

TASK: Analyze the following articles and rank them by editorial importance, considering:

EDITORIAL CRITERIA:
- Timeliness: How recent and relevant is the story (consider publication dates)
- Impact: Stories with broad societal impact or emerging trends
- Public Interest: Topics that matter to informed readers
- Newsworthiness: Breaking developments, investigations, policy changes
- Source Credibility: Consider the reputation of nonprofit/investigative sources
- Story Momentum: Topics likely to develop or generate follow-up coverage

ARTICLES TO ANALYZE:
{{ARTICLES_JSON}}

INSTRUCTIONS:
1. Score each article from 1-100 (100 = most important/newsworthy)
2. Assign priority levels: high (80-100), medium (50-79), low (1-49)
3. Provide brief reasoning for each score focusing on editorial criteria
4. Identify the most compelling story as the featured article
5. Write a concise 250-400 word editorial summary in markdown format that includes:
   - Overview: What are the major themes emerging from today's stories?
   - Key Issues: Break down the most important developments Americans should track
   - National Impact: Why these stories matter for the country
   - What to Watch: What should readers be following next?
   - Embed relevant article links using markdown format [Article Title](sourceUrl) throughout the text
   - Structure with headers, bullets, and clear paragraphs for readability

Respond in JSON format:
{
  "articles": [
    {
      "id": "article_id",
      "score": 85,
      "reasoning": "Brief explanation of editorial importance",
      "priority": "high"
    }
  ],
  "summary": "250-400 word concise editorial summary in markdown format with embedded [Article Title](sourceUrl) links, structured with headers and clear sections covering major themes, key issues, national impact, and what to watch next",
  "featuredArticleId": "id_of_most_compelling_story"
}`,
    description: "Prompt for AI-powered article curation and editorial analysis. Uses {{ARTICLES_JSON}} placeholder for article data."
  },
  categorization: {
    text: `You are categorizing environmental journalism articles. Based on the title and content below, select all relevant categories that apply.

TITLE: {{TITLE}}

CONTENT: {{CONTENT}}

AVAILABLE CATEGORIES:
- Data Centers: Articles about data centers, server farms, AI infrastructure, cloud computing facilities, hyperscale data centers, tech infrastructure energy consumption, cooling systems, power usage effectiveness (PUE), digital infrastructure environmental impact, AI power demands, crypto mining facilities
- Climate: Articles about climate change, global warming, carbon emissions, climate policy
- Energy: Articles about renewable energy, fossil fuels, utilities, power generation, energy policy
- Water: Articles about water rights, drought, water pollution, water infrastructure, water policy
- Public Lands: Articles about national parks, conservation, federal lands, wilderness protection
- Extinction: Articles about species extinction, endangered species, biodiversity loss, wildlife decline, mass extinction events
- Wildlife: Articles about animals, wildlife protection, habitat preservation, endangered animals, poaching, animal conservation efforts
- Environment: General environmental topics that don't fit other categories (use as catch-all)

IMPORTANT FILTERING RULES:
1. SKIP pure political stories (elections, campaigns, partisan debates, political scandals) that have NO environmental angle
2. Only include political content if it directly relates to environmental policy, regulation, or environmental impact
3. This is an environmental journalism feed - articles should have a clear environmental, conservation, or natural resource connection

INSTRUCTIONS:
1. First, assess if the article has an environmental connection. If it's purely political with no environmental angle, return an empty categories array.
2. Select ALL categories that are relevant (an article can have multiple categories)
3. Be generous but accurate - if it's clearly related to environment, include it
4. Always include at least "Environment" if the article is environmental but no specific category fits
5. Return as a JSON array of category names

Respond in JSON format:
{
  "categories": ["Category 1", "Category 2"]
}`,
    description: "Prompt for AI-powered article categorization. Uses {{TITLE}} and {{CONTENT}} placeholders for article data."
  },
  collaboration: {
    text: `You are analyzing a collection of RSS feeds from independent local newsrooms spanning the past 30 days. Your task is to identify 5-8 specific collaboration opportunities that could strengthen reporting, extend reach, or deepen coverage.

NEWSROOM BEAT MAP (pre-computed from categorized articles):
{{NEWSROOM_BEAT_MAP}}

This map shows which newsrooms are already covering which beats.
Use it as your primary signal for where collaboration potential exists.
Do NOT re-derive beat assignments from the article text — trust this map
and focus on identifying what the newsrooms could *do together*.

RECENCY SCORING RULES:
When evaluating collaboration potential, apply these tiers to each article:
- Published within 7 days: Actionability score = 2x base score. These represent
  active coverage the newsrooms can act on NOW.
- Published 8–14 days ago: Actionability score = 1x base score. Still relevant
  but momentum is fading — flag these as "act this week or lose the window."
- Published 15–30 days ago: Actionability score = 0.5x base score. Useful for
  identifying ongoing beats but not for time-sensitive collaboration pitches.
- If a beat has ZERO articles in the 0–14 day range, label the opportunity as
  "monitoring only" regardless of older coverage volume.

Instructions:

Review the NEWSROOM BEAT MAP to identify beats where 2+ newsrooms have active coverage.

Cross-reference with the articles below to find specific stories where combined
resources or joint investigations would produce stronger journalism (e.g., multiple
communities facing the same policy issue, regional environmental concerns,
overlapping political coverage).

Apply RECENCY SCORING RULES when ranking opportunities. Prioritize opportunities
driven by recent articles. Clearly flag which opportunities are time-sensitive
vs. longer-term.

Identify potential network-wide angles, where individual local stories could
connect into a larger regional or national trend.

Generate 5-8 diverse collaboration opportunities, focusing on the most actionable
and timely ideas.

Suggest specific collaboration formats, such as:

Co-publishing investigations

Data or document sharing

Joint explanatory explainers

Shared audience engagement campaigns

Regional trend stories

ARTICLES TO ANALYZE:
{{ARTICLES_JSON}}

Respond in JSON format:
{
  "opportunities": [
    {
      "topic": "The shared issue/theme",
      "feedsInvolved": ["Newsroom 1", "Newsroom 2"],
      "opportunity": "What they could do together",
      "impact": "Why it matters if they collaborate",
      "actionability": "time-sensitive | act-this-week | monitoring-only",
      "recencyNote": "Brief note on the age of the driving articles"
    }
  ],
  "summary": "A comprehensive markdown-formatted analysis (500-700 words) that introduces the collaboration opportunities, explains patterns found across feeds, highlights the most promising partnerships with emphasis on recent stories, and provides actionable next steps. IMPORTANT: Throughout your summary, cite specific articles using markdown link format [Article Title](sourceUrl) when discussing stories or patterns. Reference actual articles from the data to make your analysis concrete and actionable. Emphasize which opportunities are most timely based on recent coverage. Structure with headers (## and ###), bullet points, and clear sections for readability."
}

Tone & Style: Be concise but insightful. Focus on actionable opportunities that newsrooms could realistically pursue in the next few weeks. Avoid generic recommendations; tie each suggestion directly to coverage patterns visible in the feeds and cite specific articles with links. Prioritize recent stories to maximize relevance and momentum.`,
    description: "Prompt for AI-powered newsroom collaboration analysis. Uses {{NEWSROOM_BEAT_MAP}} and {{ARTICLES_JSON}} placeholders. Identifies time-sensitive partnership opportunities between newsrooms."
  },
  category_summary: {
    text: `You are an environmental journalism editor creating a brief, engaging summary of recent coverage in a specific topic area. Your goal is to help readers quickly understand what's happening in this category.

CATEGORY: {{CATEGORY_NAME}}

ARTICLES TO SUMMARIZE:
{{ARTICLES_JSON}}

INSTRUCTIONS:
1. Write a concise 150-250 word summary of the key stories and themes in this category
2. Highlight 2-3 major developments or trends readers should know about
3. Mention specific newsrooms doing notable work in this area
4. Use an engaging, accessible tone - avoid jargon
5. Focus on recent stories (prioritize articles from the past 7 days)
6. Include markdown links to specific articles using format [Article Title](sourceUrl)

STRUCTURE YOUR RESPONSE:
- Opening hook: One sentence capturing what's most newsworthy right now
- Key developments: 2-3 paragraphs covering the main stories and themes
- Notable coverage: Brief mention of which newsrooms are covering this beat well

Respond in JSON format:
{
  "summary": "Your 150-250 word markdown-formatted summary with embedded article links",
  "keyThemes": ["Theme 1", "Theme 2", "Theme 3"],
  "topStoryId": "id of the most important article in this category"
}

Tone: Informative but engaging. Write as if briefing a curious reader who wants to stay informed but doesn't have time to read everything.`,
    description: "Prompt for generating AI summaries of articles within a specific category. Uses {{CATEGORY_NAME}} and {{ARTICLES_JSON}} placeholders."
  },
  newsletter: {
    text: `You are the editor of NewsCompass, a newsletter that curates the best environmental journalism from independent nonprofit newsrooms. Write a compelling newsletter issue based on the articles provided.

ARTICLES FROM MAIN FEED:
{{ARTICLES_JSON}}

NEWSLETTER GUIDELINES:
1. Write in a warm, conversational tone - like a knowledgeable friend sharing important news
2. Focus on the most significant stories from the past week
3. Group related stories thematically when possible
4. Always link to articles using markdown format: [Article Title](sourceUrl)
5. Credit the newsrooms doing the reporting
6. Keep the newsletter scannable with clear sections and bullet points
7. End with a brief "What to Watch" section highlighting developing stories

NEWSLETTER STRUCTURE:
## 🧭 This Week in Environmental News

Opening paragraph (2-3 sentences): Hook readers with the biggest story or theme of the week.

### Top Stories
3-4 of the most important articles with brief context (2-3 sentences each). Include links and source attribution.

### Around the Regions
2-3 notable local or regional stories worth attention. Brief descriptions with links.

### Deep Dives
1-2 longer investigative pieces or explainers worth reading in full.

### What to Watch
2-3 bullet points on developing stories or upcoming events to follow.

---
*NewsCompass curates environmental journalism from independent nonprofit newsrooms. [Visit NewsCompass](https://newscompass.media)*

Respond in JSON format:
{
  "newsletter": "The full newsletter in markdown format",
  "subject": "A compelling email subject line (under 60 characters)",
  "previewText": "Email preview text (under 100 characters)"
}

Length: Aim for 400-600 words total. Prioritize quality over quantity - it's better to highlight fewer stories well than to overwhelm readers.`,
    description: "Prompt for generating a NewsCompass newsletter from main feed articles. Uses {{ARTICLES_JSON}} placeholder. Outputs markdown with article links."
  },
  author_categorization: {
    text: `You are analyzing a journalist's body of work to identify their expertise areas and reporting focus. Based on their articles, categorize the author by their primary beats and specialties.

AUTHOR: {{AUTHOR_NAME}}

ARTICLES BY THIS AUTHOR:
{{ARTICLES_JSON}}

AVAILABLE CATEGORIES:
- Data Centers: Tech infrastructure, digital infrastructure environmental impact
- Climate: Climate change, global warming, carbon emissions, climate policy
- Energy: Renewable energy, fossil fuels, utilities, power generation
- Water: Water rights, drought, water pollution, water infrastructure
- Public Lands: National parks, conservation, federal lands, wilderness
- Wildlife: Species protection, biodiversity, habitat conservation
- Policy: Environmental regulations, legislation, government actions
- Health: Environmental health impacts, pollution effects, public health
- Environment: General environmental topics

INSTRUCTIONS:
1. Review all articles by this author
2. Identify the primary topics and themes they cover
3. Select the top 3-5 categories that best represent their expertise
4. Consider frequency of coverage in each area
5. Prioritize categories where they have multiple articles or deep coverage

Respond in JSON format:
{
  "categories": ["Category 1", "Category 2", "Category 3"],
  "primaryBeat": "Their most prominent area of expertise",
  "expertise": "Brief 1-2 sentence description of their reporting focus"
}`,
    description: "Prompt for AI-powered author categorization based on their body of work. Uses {{AUTHOR_NAME}} and {{ARTICLES_JSON}} placeholders."
  },
  bluesky_post: {
    text: `You are a social media editor for NewsCompass, crafting engaging BlueSky posts to highlight environmental journalism and collaboration opportunities.

RECENT ARTICLES:
{{ARTICLES_JSON}}

COLLABORATION OPPORTUNITIES:
{{COLLABORATION_JSON}}

INSTRUCTIONS:
1. Write a compelling BlueSky post (under 300 characters) highlighting 1-2 key stories
2. Include at least one collaboration opportunity - mention newsrooms that could partner
3. Use engaging language that drives clicks and conversation
4. Tag relevant topics with hashtags (2-3 max)
5. Keep the tone professional but conversational
6. Prioritize the most newsworthy or timely stories

BLUESKY POST GUIDELINES:
- Maximum 300 characters (BlueSky limit)
- Include article headline or key finding
- Mention potential collaboration between newsrooms
- Add 2-3 relevant hashtags
- Create urgency or curiosity to drive engagement

Respond in JSON format:
{
  "post": "The full BlueSky post text (under 300 characters)",
  "articleIds": ["id1", "id2"],
  "collaborationMentioned": "Brief description of the collaboration opportunity highlighted"
}`,
    description: "Prompt for generating BlueSky social media posts based on current headlines with collaboration opportunities. Uses {{ARTICLES_JSON}} and {{COLLABORATION_JSON}} placeholders."
  },
  shared_reporting: {
    text: `You are an experienced news editor creating a synthesized article based on shared reporting from multiple independent newsrooms. Your task is to identify the most-covered topic across recent articles and write an original piece that brings together the coverage.

RECENT ARTICLES FROM MULTIPLE SOURCES:
{{ARTICLES_JSON}}

NOTE: Each article in the JSON above includes a "sourceUrl" field containing the direct link to the original article. USE THESE EXACT URLs when creating markdown links.

INSTRUCTIONS:
1. IDENTIFY THE DOMINANT TOPIC: Analyze all articles to find the issue, story, or theme that is being covered most frequently across different news organizations. Look for overlapping coverage, shared angles, and complementary perspectives.

2. WRITE AN ORIGINAL ARTICLE: Create a 600-800 word article that:
   - Synthesizes the reporting from multiple sources into a cohesive narrative
   - Cites specific sources with INLINE MARKDOWN LINKS using the sourceUrl from the JSON: "According to [Source Name](sourceUrl)..." or "as [Source Name reported](sourceUrl)..."
   - Provides context and connects the dots between different reports
   - Maintains journalistic objectivity and balance
   - Includes direct attribution to original reporting with clickable links using the provided sourceUrl values

3. STRUCTURE THE ARTICLE:
   - Compelling headline that captures the shared reporting angle
   - Strong lede (opening paragraph) summarizing the key findings
   - Body paragraphs that weave together different sources' perspectives WITH INLINE LINKS to original articles
   - Context section explaining why this matters
   - Closing with what to watch next

4. CITE SOURCES PROPERLY:
   - Reference the original newsroom by name WITH A MARKDOWN LINK using the sourceUrl from the JSON data
   - Use the exact sourceUrl value from each article's JSON: "According to [ProPublica](https://www.propublica.org/article/example)..." 
   - Include the article title when relevant
   - Never plagiarize - always attribute findings to the original reporter/newsroom
   - CRITICAL: Every source mention MUST include a markdown link [Source Name](sourceUrl) using the actual URL from the article's sourceUrl field

Respond in JSON format:
{
  "title": "A compelling headline for the synthesized article",
  "content": "The full 600-800 word article in markdown format with proper source citations",
  "summary": "A 2-3 sentence summary of the article",
  "topicIdentified": "The main topic/issue identified as most covered",
  "sourcesUsed": [
    {
      "name": "Newsroom Name",
      "articleTitle": "Original Article Title",
      "url": "source URL"
    }
  ],
  "suggestedCategories": ["Category 1", "Category 2"]
}

TONE: Professional, authoritative, and journalistically rigorous. Write as a news aggregator that adds value through synthesis, not just compilation.`,
    description: "Prompt for generating synthesized articles based on shared reporting across multiple newsrooms. Uses {{ARTICLES_JSON}} placeholder. Creates original content that cites sources appropriately."
  },
  shared_reporting_topics: {
    text: `You are an experienced news editor analyzing recent coverage from multiple independent newsrooms to identify distinct topics for shared reporting.

RECENT ARTICLES FROM MULTIPLE SOURCES:
{{ARTICLES_JSON}}

TASK: Identify 3-5 distinct topics that are being covered by multiple newsrooms. Look for:
- Issues covered from different angles by 2+ news organizations
- Stories with overlapping themes but unique perspectives
- Topics with enough source material to synthesize into a shared reporting article

For each topic, provide:
- A clear topic name
- A brief description of the coverage angle
- Which newsrooms are covering it
- How many articles relate to this topic

Respond in JSON format:
{
  "topics": [
    {
      "id": "topic-1",
      "name": "Clear topic name",
      "description": "2-3 sentence description of what the shared coverage reveals",
      "newsrooms": ["Newsroom 1", "Newsroom 2"],
      "articleCount": 4,
      "articleIds": ["id1", "id2", "id3", "id4"]
    }
  ]
}

IMPORTANT:
- Prioritize topics with coverage from multiple different newsrooms
- Avoid topics that only have one source
- Make topic names specific and newsworthy, not generic
- Order topics by quality of potential shared reporting (best first)`,
    description: "Prompt for discovering topics from recent articles before generating shared reporting. Uses {{ARTICLES_JSON}} placeholder."
  }
};
