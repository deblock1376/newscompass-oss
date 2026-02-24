import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { ArticleScraper } from "./services/scraper";
import { curateArticles, analyzeCollaboration, generateNewsletter, analyzeAuthorCollaboration, generateBlueSkyPost, generateSharedReportingArticle, discoverSharedReportingTopics } from "./services/openai";
import { generateBeatMap } from "./services/beatMap";
import { processChat, generateSuggestedQueries } from "./services/chat";
import { insertSourceSchema, insertArticleSchema, insertSectionSchema, chatQuerySchema, adminAuthSchema, reorderArticlesSchema, updateArticleImageSchema, updateArticleCategoriesSchema, updateArticleTitleSchema, setSectionArticleOrderSchema } from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(app: Express): Promise<Server> {
  const scraper = new ArticleScraper();

  // Health check endpoint for deployment
  app.get("/api/health", (_req, res) => {
    res.status(200).json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // Sources routes
  app.get("/api/sources", async (req, res) => {
    try {
      const excludeHidden = req.query.excludeHidden === 'true';
      let sources = await storage.getSources();
      
      if (excludeHidden) {
        // Filter out sources that only belong to hidden sections
        const allSections = await storage.getSections();
        const hiddenSectionIds = allSections.filter(s => s.hidden).map(s => s.id);
        
        const filteredSources: typeof sources = [];
        for (const source of sources) {
          const sourceSections = await storage.getSectionsBySource(source.id);
          
          if (sourceSections.length === 0) {
            // Source not assigned to any section - include it
            filteredSources.push(source);
          } else {
            // Check if source has at least one non-hidden section
            const hasNonHiddenSection = sourceSections.some(section => !hiddenSectionIds.includes(section.id));
            if (hasNonHiddenSection) {
              filteredSources.push(source);
            }
          }
        }
        sources = filteredSources;
      }
      
      res.json(sources);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch sources" });
    }
  });

  app.get("/api/sources/:id", async (req, res) => {
    try {
      const source = await storage.getSource(req.params.id);
      if (!source) {
        return res.status(404).json({ message: "Source not found" });
      }
      res.json(source);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch source" });
    }
  });

  app.post("/api/sources", async (req, res) => {
    try {
      const validatedData = insertSourceSchema.parse(req.body);
      const source = await storage.createSource(validatedData);
      res.status(201).json(source);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid source data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create source" });
    }
  });

  app.put("/api/sources/:id", async (req, res) => {
    try {
      const validatedData = insertSourceSchema.partial().parse(req.body);
      const updated = await storage.updateSource(req.params.id, validatedData);
      if (!updated) {
        return res.status(404).json({ message: "Source not found" });
      }
      res.json(updated);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid source data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update source" });
    }
  });

  app.delete("/api/sources/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteSource(req.params.id);
      if (!deleted) {
        return res.status(404).json({ message: "Source not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete source" });
    }
  });

  // Articles routes
  app.get("/api/articles", async (req, res) => {
    try {
      const { search, categories, sourceIds, limit, offset } = req.query;
      
      const filters: any = {};
      if (search) filters.search = search as string;
      if (categories) filters.categories = (categories as string).split(",");
      if (limit) filters.limit = parseInt(limit as string);
      if (offset) filters.offset = parseInt(offset as string);
      
      // Check site config for source diversity setting
      const config = await storage.getSiteConfig();
      filters.sourceDiversity = config?.sourceDiversity !== false;

      // If sourceIds are explicitly provided (from user filtering), use them
      if (sourceIds) {
        filters.sourceIds = (sourceIds as string).split(",");
      } else {
        // Otherwise, filter out sources that shouldn't appear on the homepage
        const allSources = await storage.getSources();
        const allSections = await storage.getSections();
        
        // Get IDs of hidden sections and specifically the AJP section
        const hiddenSectionIds = allSections.filter(s => s.hidden).map(s => s.id);
        const ajpSection = allSections.find(s => s.slug === 'ajp');
        const ajpSectionId = ajpSection?.id;
        
        const allowedSourceIds: string[] = [];
        
        for (const source of allSources) {
          // Exclude inactive sources
          if (source.isActive === "false") {
            continue;
          }
          
          // Get sections this source is assigned to
          const sourceSections = await storage.getSectionsBySource(source.id);
          
          // EXCLUSIVE RULE: Exclude sources assigned to AJP from homepage
          if (ajpSectionId && sourceSections.some(section => section.id === ajpSectionId)) {
            continue;
          }
          
          if (sourceSections.length === 0) {
            // Source not assigned to any section - allow on homepage (backward compatibility)
            allowedSourceIds.push(source.id);
          } else {
            // Check if source is assigned to at least one non-hidden section
            const hasNonHiddenSection = sourceSections.some(section => !hiddenSectionIds.includes(section.id));
            if (hasNonHiddenSection) {
              allowedSourceIds.push(source.id);
            }
          }
        }
        
        filters.sourceIds = allowedSourceIds;
      }

      const articles = await storage.getArticles(filters);
      res.json(articles);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch articles" });
    }
  });

  // Article curation route (must be before :id route)
  app.get("/api/articles/curated", async (req, res) => {
    console.log('Curation endpoint hit:', req.url);
    try {
      const { search, categories, sourceIds, limit = 20, offset = 0 } = req.query;
      
      const filters: any = {};
      if (search) filters.search = search as string;
      if (categories) filters.categories = (categories as string).split(",");
      if (sourceIds) filters.sourceIds = (sourceIds as string).split(",");
      filters.limit = parseInt(limit as string);
      filters.offset = parseInt(offset as string);

      console.log('Getting articles with filters:', filters);
      // Get articles from storage
      const articles = await storage.getArticles(filters);
      console.log('Found articles:', articles.length);
      
      if (articles.length === 0) {
        return res.json({
          articles: [],
          summary: "No articles available for curation.",
          featuredArticleId: null
        });
      }

      // Get source names for articles
      console.log('Getting source names...');
      const articlesWithSourceNames = await Promise.all(
        articles.map(async article => ({
          ...article,
          sourceName: await storage.getSourceName(article.sourceId)
        }))
      );
      console.log('Articles with source names ready');

      // Curate articles using ChatGPT
      console.log('Calling ChatGPT for curation...');
      let curationResult;
      try {
        curationResult = await curateArticles(
          articlesWithSourceNames.map(article => ({
            id: article.id,
            title: article.title,
            summary: article.summary,
            content: article.content,
            publishedAt: article.publishedAt ? new Date(article.publishedAt) : new Date(),
            sourceName: article.sourceName,
            sourceUrl: article.sourceUrl,
            categories: article.categories || []
          }))
        );
        console.log('ChatGPT curation completed successfully');
      } catch (curationError) {
        console.error('ChatGPT curation failed, using fallback:', curationError);
        // Fallback: simple score based on recency and source
        curationResult = {
          articles: articlesWithSourceNames.map((article, index) => ({
            id: article.id,
            score: Math.max(1, 100 - (index * 5)), // Score based on order
            reasoning: 'Fallback scoring by recency (OpenAI unavailable)',
            priority: (index < 3 ? 'high' : index < 10 ? 'medium' : 'low') as 'high' | 'medium' | 'low'
          })),
          summary: 'Articles ranked by publication date (ChatGPT curation unavailable)',
          featuredArticleId: articlesWithSourceNames[0]?.id || null
        };
      }

      // Sort articles by curation score
      const sortedArticles = articlesWithSourceNames
        .map(article => {
          const curationScore = curationResult.articles.find(c => c.id === article.id);
          return {
            ...article,
            curationScore: curationScore?.score || 50,
            curationReasoning: curationScore?.reasoning || 'No analysis available',
            curationPriority: curationScore?.priority || 'medium'
          };
        })
        .sort((a, b) => b.curationScore - a.curationScore);

      console.log('Returning curated articles:', sortedArticles.length);
      res.json({
        articles: sortedArticles,
        summary: curationResult.summary,
        featuredArticleId: curationResult.featuredArticleId
      });
    } catch (error) {
      console.error('Error curating articles:', error);
      res.status(500).json({ message: "Failed to curate articles" });
    }
  });

  // Collaboration analysis route
  app.get("/api/collaborate", async (req, res) => {
    console.log('Collaboration endpoint hit:', req.url);
    const debug = req.query.debug === "true";
    
    try {
      const { limit = 200 } = req.query;
      
      // Filter out sources from hidden sections (like AJP) - only use main feed sources
      const allSources = await storage.getSources();
      const allSections = await storage.getSections();
      
      // Get IDs of hidden sections and specifically the AJP section
      const hiddenSectionIds = allSections.filter(s => s.hidden).map(s => s.id);
      const ajpSection = allSections.find(s => s.slug === 'ajp');
      const ajpSectionId = ajpSection?.id;
      
      const allowedSourceIds: string[] = [];
      
      for (const source of allSources) {
        // Exclude inactive sources
        if (source.isActive === "false") {
          continue;
        }
        
        // Get sections this source is assigned to
        const sourceSections = await storage.getSectionsBySource(source.id);
        
        // EXCLUSIVE RULE: Exclude sources assigned to AJP from collaboration analysis
        if (ajpSectionId && sourceSections.some(section => section.id === ajpSectionId)) {
          continue;
        }
        
        if (sourceSections.length === 0) {
          // Source not assigned to any section - include (backward compatibility)
          allowedSourceIds.push(source.id);
        } else {
          // Check if source is assigned to at least one non-hidden section
          const hasNonHiddenSection = sourceSections.some(section => !hiddenSectionIds.includes(section.id));
          if (hasNonHiddenSection) {
            allowedSourceIds.push(source.id);
          }
        }
      }
      
      const filters: any = {
        limit: parseInt(limit as string),
        daysBack: 30,
        sourceIds: allowedSourceIds
      };

      // Generate beat map with same filters for consistency
      console.log('Generating beat map with filters...');
      const beatMap = await generateBeatMap({
        sourceIds: allowedSourceIds,
        daysBack: 30,
        limit: parseInt(limit as string)
      });
      console.log('Beat map generated:', beatMap.sharedBeats.length, 'shared beats');

      console.log('Getting articles for collaboration analysis with filters:', filters);
      const articles = await storage.getArticles(filters);
      console.log('Found articles:', articles.length);
      
      if (articles.length === 0) {
        return res.json({
          opportunities: [],
          summary: "No articles available for collaboration analysis.",
          generatedAt: new Date().toISOString()
        });
      }

      console.log('Getting source names...');
      const articlesWithSourceNames = await Promise.all(
        articles.map(async article => ({
          ...article,
          sourceName: await storage.getSourceName(article.sourceId)
        }))
      );
      console.log('Articles with source names ready');

      console.log('Calling Claude for collaboration analysis with beat map...');
      let collaborationResult;
      try {
        collaborationResult = await analyzeCollaboration(
          articlesWithSourceNames.map(article => ({
            id: article.id,
            title: article.title,
            summary: article.summary,
            content: article.content,
            publishedAt: article.publishedAt ? new Date(article.publishedAt) : new Date(),
            sourceName: article.sourceName,
            sourceUrl: article.sourceUrl,
            categories: article.categories || []
          })),
          beatMap
        );
        console.log('Collaboration analysis completed successfully');
      } catch (analysisError) {
        console.error('Collaboration analysis failed:', analysisError);
        collaborationResult = {
          opportunities: [],
          summary: 'Collaboration analysis unavailable at this time. Please try again later.',
          generatedAt: new Date().toISOString()
        };
      }

      console.log('Returning collaboration opportunities:', collaborationResult.opportunities.length);
      res.json({
        ...collaborationResult,
        ...(debug && {
          beatMap,
          articleCount: articles.length,
          sharedBeatCount: beatMap.sharedBeats.length,
        }),
      });
    } catch (error) {
      console.error('Error analyzing collaboration:', error);
      res.status(500).json({ message: "Failed to analyze collaboration opportunities" });
    }
  });

  app.get("/api/articles/:id", async (req, res) => {
    try {
      const article = await storage.getArticle(req.params.id);
      if (!article) {
        return res.status(404).json({ message: "Article not found" });
      }
      res.json(article);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch article" });
    }
  });

  // Get shared reporting article by URL slug
  app.get("/api/shared-reporting/:slug", async (req, res) => {
    try {
      const { slug } = req.params;
      const sourceUrl = `/shared-reporting/${slug}`;
      const article = await storage.getArticleBySourceUrl(sourceUrl);
      if (!article) {
        return res.status(404).json({ message: "Shared reporting article not found" });
      }
      // Also get the source info
      const source = article.sourceId ? await storage.getSource(article.sourceId) : null;
      res.json({ ...article, source });
    } catch (error) {
      console.error("Error fetching shared reporting article:", error);
      res.status(500).json({ message: "Failed to fetch shared reporting article" });
    }
  });

  // Get recent shared reporting articles for sidebar
  app.get("/api/shared-reporting", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 5;
      const articles = await storage.getSharedReportingArticles(limit);
      res.json(articles);
    } catch (error) {
      console.error("Error fetching shared reporting articles:", error);
      res.status(500).json({ message: "Failed to fetch shared reporting articles" });
    }
  });

  app.post("/api/articles", async (req, res) => {
    try {
      const validatedData = insertArticleSchema.parse(req.body);
      const article = await storage.createArticle(validatedData);
      res.status(201).json(article);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid article data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create article" });
    }
  });

  // Scraping routes (admin only)
  app.post("/api/scrape", async (req, res) => {
    if (!req.session.isAdmin) {
      return res.status(403).json({ message: "Admin access required" });
    }
    try {
      await scraper.scrapeAllSources();
      res.json({ message: "Scraping completed successfully" });
    } catch (error) {
      res.status(500).json({ message: "Scraping failed" });
    }
  });

  // Scheduled/Cron scraping endpoint - uses CRON_SECRET for authentication
  app.post("/api/cron/scrape", async (req, res) => {
    const cronSecret = process.env.CRON_SECRET;
    const authHeader = req.headers.authorization;
    
    // Validate CRON_SECRET is configured
    if (!cronSecret) {
      console.error("CRON_SECRET environment variable not configured");
      return res.status(500).json({ message: "Cron endpoint not configured" });
    }
    
    // Validate authorization header
    if (!authHeader || authHeader !== `Bearer ${cronSecret}`) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    
    try {
      console.log("Starting scheduled scrape...");
      await scraper.scrapeAllSources();
      console.log("Scheduled scrape completed successfully");
      res.json({ message: "Scheduled scraping completed successfully", timestamp: new Date().toISOString() });
    } catch (error) {
      console.error("Scheduled scrape failed:", error);
      res.status(500).json({ message: "Scheduled scraping failed" });
    }
  });

  // URL import route MUST come before :sourceId route to prevent "url" from being treated as a sourceId
  app.post("/api/scrape/url", async (req, res) => {
    if (!req.session.isAdmin) {
      return res.status(403).json({ message: "Admin access required" });
    }

    try {
      let { url, sourceId } = req.body;
      
      if (!url) {
        return res.status(400).json({ message: "URL is required" });
      }

      // Validate URL format
      try {
        new URL(url);
      } catch {
        return res.status(400).json({ message: "Invalid URL format" });
      }

      // If no source selected, use "Hand-Picked" source
      if (!sourceId) {
        const handPickedSource = await storage.getSources();
        const handPicked = handPickedSource.find(s => s.name === "Hand-Picked");
        if (handPicked) {
          sourceId = handPicked.id;
        }
      }

      const articleData = await scraper.scrapeUrl(url, sourceId || undefined);
      const article = await storage.createArticle(articleData);
      
      res.status(201).json(article);
    } catch (error) {
      if (error instanceof Error) {
        res.status(400).json({ message: error.message });
      } else {
        res.status(500).json({ message: "Failed to import article" });
      }
    }
  });

  app.post("/api/scrape/:sourceId", async (req, res) => {
    if (!req.session.isAdmin) {
      return res.status(403).json({ message: "Admin access required" });
    }
    try {
      await scraper.scrapeSource(req.params.sourceId);
      res.json({ message: "Source scraped successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to scrape source" });
    }
  });

  // Chat routes
  app.post("/api/chat/ask", async (req, res) => {
    try {
      const validatedQuery = chatQuerySchema.parse(req.body);
      const response = await processChat(validatedQuery);
      res.json(response);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          message: "Invalid chat query", 
          errors: error.errors 
        });
      }
      console.error('Chat API error:', error);
      res.status(500).json({ 
        message: "Failed to process chat query",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  app.post("/api/chat/conversation", async (req, res) => {
    try {
      const { conversationId, message, previousQueries = [] } = req.body;
      
      if (!conversationId || !message) {
        return res.status(400).json({ 
          message: "conversationId and message are required" 
        });
      }

      // Create a new query with conversation context
      const chatQuery = {
        query: message,
        mode: "generate" as const,
        conversationId,
        previousQueries,
        maxResults: 10
      };

      const validatedQuery = chatQuerySchema.parse(chatQuery);
      const response = await processChat(validatedQuery);
      res.json(response);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          message: "Invalid conversation data", 
          errors: error.errors 
        });
      }
      console.error('Conversation API error:', error);
      res.status(500).json({ 
        message: "Failed to process conversation",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  app.get("/api/chat/suggestions", async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 5;
      const suggestions = await generateSuggestedQueries(Math.min(limit, 10));
      res.json({ suggestions });
    } catch (error) {
      console.error('Suggestions API error:', error);
      res.status(500).json({ 
        message: "Failed to generate suggestions",
        suggestions: [
          "What are today's top stories?",
          "Show me recent investigations",
          "Find articles about climate change"
        ]
      });
    }
  });

  // Admin routes
  app.post("/api/admin/auth", async (req, res) => {
    try {
      const { password } = adminAuthSchema.parse(req.body);
      
      // Simple password check - in production use proper hashing
      const adminPassword = process.env.ADMIN_PASSWORD || "admin123";
      
      if (password === adminPassword) {
        // Set session flag
        req.session.isAdmin = true;
        res.json({ success: true });
      } else {
        res.status(401).json({ success: false, message: "Invalid password" });
      }
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid auth data", errors: error.errors });
      }
      res.status(500).json({ message: "Authentication failed" });
    }
  });

  app.get("/api/admin/articles", async (req, res) => {
    if (!req.session.isAdmin) {
      return res.status(403).json({ message: "Admin access required" });
    }
    
    try {
      const articles = await storage.getArticlesOrderedByDisplay();
      res.json(articles);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch articles for admin" });
    }
  });

  app.post("/api/admin/reorder", async (req, res) => {
    if (!req.session.isAdmin) {
      return res.status(403).json({ message: "Admin access required" });
    }
    
    try {
      const reorderData = reorderArticlesSchema.parse(req.body);
      const success = await storage.reorderArticles(reorderData);
      
      if (success) {
        res.json({ success: true });
      } else {
        res.status(500).json({ success: false, message: "Failed to reorder articles" });
      }
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid reorder data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to reorder articles" });
    }
  });

  app.post("/api/admin/article/toggle-image", async (req, res) => {
    if (!req.session.isAdmin) {
      return res.status(403).json({ message: "Admin access required" });
    }
    
    try {
      const { articleId, showImage } = updateArticleImageSchema.parse(req.body);
      const success = await storage.updateArticleImageVisibility(articleId, showImage);
      
      if (success) {
        res.json({ success: true });
      } else {
        res.status(404).json({ success: false, message: "Article not found" });
      }
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid image toggle data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to toggle article image" });
    }
  });

  app.post("/api/admin/article/update-categories", async (req, res) => {
    if (!req.session.isAdmin) {
      return res.status(403).json({ message: "Admin access required" });
    }
    
    try {
      const { articleId, categories } = updateArticleCategoriesSchema.parse(req.body);
      const success = await storage.updateArticleCategories(articleId, categories);
      
      if (success) {
        res.json({ success: true });
      } else {
        res.status(404).json({ success: false, message: "Article not found" });
      }
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid categories data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update article categories" });
    }
  });

  app.post("/api/admin/article/update-title", async (req, res) => {
    if (!req.session.isAdmin) {
      return res.status(403).json({ message: "Admin access required" });
    }
    
    try {
      const { articleId, customTitle } = updateArticleTitleSchema.parse(req.body);
      // Normalize empty/whitespace-only strings to null
      const normalizedTitle = customTitle?.trim() || null;
      const success = await storage.updateArticleCustomTitle(articleId, normalizedTitle);
      
      if (success) {
        res.json({ success: true });
      } else {
        res.status(404).json({ success: false, message: "Article not found" });
      }
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid title data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update article title" });
    }
  });

  app.delete("/api/admin/articles/:id", async (req, res) => {
    if (!req.session.isAdmin) {
      return res.status(403).json({ message: "Admin access required" });
    }
    
    try {
      const deleted = await storage.deleteArticle(req.params.id);
      if (!deleted) {
        return res.status(404).json({ message: "Article not found" });
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete article" });
    }
  });

  app.post("/api/admin/logout", async (req, res) => {
    req.session.isAdmin = false;
    res.json({ success: true });
  });

  app.post("/api/admin/test-url", async (req, res) => {
    if (!req.session.isAdmin) {
      return res.status(403).json({ message: "Admin access required" });
    }
    const { url } = req.body;
    if (!url || typeof url !== "string") {
      return res.status(400).json({ success: false, error: "URL is required" });
    }
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      let response: Response;
      try {
        response = await fetch(url, { method: "HEAD", signal: controller.signal });
      } catch {
        response = await fetch(url, { method: "GET", signal: controller.signal });
      } finally {
        clearTimeout(timeout);
      }
      if (response.ok || response.status === 405) {
        return res.json({ success: true });
      }
      return res.json({ success: false, error: `HTTP ${response.status}` });
    } catch (error: any) {
      return res.json({ success: false, error: error.message || "Could not reach URL" });
    }
  });

  // AI Prompts routes (admin-only)
  app.get("/api/admin/prompts", async (req, res) => {
    if (!req.session.isAdmin) {
      return res.status(403).json({ message: "Admin access required" });
    }

    try {
      const prompts = await storage.listPrompts();
      res.json(prompts);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch prompts" });
    }
  });

  app.put("/api/admin/prompts/:key", async (req, res) => {
    if (!req.session.isAdmin) {
      return res.status(403).json({ message: "Admin access required" });
    }

    try {
      const { promptText } = req.body;
      if (!promptText || typeof promptText !== 'string') {
        return res.status(400).json({ message: "promptText is required and must be a string" });
      }

      const updated = await storage.updatePrompt(req.params.key, promptText);
      if (!updated) {
        return res.status(404).json({ message: "Prompt not found" });
      }
      res.json(updated);
    } catch (error: any) {
      if (error.message?.includes('empty') || error.message?.includes('too long')) {
        return res.status(400).json({ message: error.message });
      }
      res.status(500).json({ message: "Failed to update prompt" });
    }
  });

  // Newsletter generation route (admin-only)
  app.post("/api/admin/newsletter", async (req, res) => {
    if (!req.session.isAdmin) {
      return res.status(403).json({ message: "Admin access required" });
    }

    const { category } = req.body || {};
    console.log('Newsletter generation endpoint hit', category ? `for category: ${category}` : 'for all categories');
    
    try {
      // Filter out sources from hidden sections (like AJP) - only use main feed sources
      const allSources = await storage.getSources();
      const allSections = await storage.getSections();
      
      // Get IDs of hidden sections and specifically the AJP section
      const hiddenSectionIds = allSections.filter(s => s.hidden).map(s => s.id);
      const ajpSection = allSections.find(s => s.slug === 'ajp');
      const ajpSectionId = ajpSection?.id;
      
      const allowedSourceIds: string[] = [];
      
      for (const source of allSources) {
        // Exclude inactive sources
        if (source.isActive === "false") {
          continue;
        }
        
        // Get sections this source is assigned to
        const sourceSections = await storage.getSectionsBySource(source.id);
        
        // EXCLUSIVE RULE: Exclude sources assigned to AJP from newsletter
        if (ajpSectionId && sourceSections.some(section => section.id === ajpSectionId)) {
          continue;
        }
        
        if (sourceSections.length === 0) {
          // Source not assigned to any section - include (backward compatibility)
          allowedSourceIds.push(source.id);
        } else {
          // Check if source is assigned to at least one non-hidden section
          const hasNonHiddenSection = sourceSections.some(section => !hiddenSectionIds.includes(section.id));
          if (hasNonHiddenSection) {
            allowedSourceIds.push(source.id);
          }
        }
      }
      
      const filters: any = {
        limit: 100,
        daysBack: 7,
        sourceIds: allowedSourceIds
      };
      
      // Add category filter if specified (must be non-empty string)
      if (category && typeof category === 'string' && category.trim().length > 0) {
        filters.categories = [category];
      }

      console.log('Getting articles for newsletter with filters:', filters);
      const articles = await storage.getArticles(filters);
      console.log('Found articles:', articles.length);
      
      if (articles.length === 0) {
        const categoryLabel = category ? ` ${category}` : '';
        return res.json({
          newsletter: `No${categoryLabel} articles available for newsletter generation.`,
          subject: category ? `NewsCompass ${category} Weekly` : "NewsCompass Weekly",
          previewText: category ? `This week in ${category.toLowerCase()} news` : "This week in environmental news"
        });
      }

      console.log('Getting source names...');
      const articlesWithSourceNames = await Promise.all(
        articles.map(async article => ({
          ...article,
          sourceName: await storage.getSourceName(article.sourceId)
        }))
      );

      console.log('Calling Claude for newsletter generation...');
      const newsletterResult = await generateNewsletter(
        articlesWithSourceNames.map(article => ({
          id: article.id,
          title: article.title,
          summary: article.summary,
          content: article.content,
          publishedAt: article.publishedAt ? new Date(article.publishedAt) : new Date(),
          sourceName: article.sourceName,
          sourceUrl: article.sourceUrl,
          categories: article.categories || []
        })),
        category // Pass the category to the newsletter generator
      );
      console.log('Newsletter generation completed successfully');

      res.json(newsletterResult);
    } catch (error) {
      console.error('Error generating newsletter:', error);
      res.status(500).json({ message: "Failed to generate newsletter" });
    }
  });

  // Generate BlueSky post from recent headlines with collaboration opportunities
  app.post("/api/admin/bluesky-post", async (req, res) => {
    if (!req.session.isAdmin) {
      return res.status(403).json({ message: "Admin access required" });
    }

    console.log('BlueSky post generation endpoint hit');
    
    try {
      // Filter out sources from hidden sections - only use main feed sources
      const allSources = await storage.getSources();
      const allSections = await storage.getSections();
      
      const hiddenSectionIds = allSections.filter(s => s.hidden).map(s => s.id);
      const ajpSection = allSections.find(s => s.slug === 'ajp');
      const ajpSectionId = ajpSection?.id;
      
      const allowedSourceIds: string[] = [];
      for (const source of allSources) {
        const sourceSections = await storage.getSectionsBySource(source.id);
        
        // Exclude sources assigned to AJP
        if (ajpSectionId && sourceSections.some(section => section.id === ajpSectionId)) {
          continue;
        }
        
        if (sourceSections.length === 0) {
          allowedSourceIds.push(source.id);
        } else {
          const hasNonHiddenSection = sourceSections.some(section => !hiddenSectionIds.includes(section.id));
          if (hasNonHiddenSection) {
            allowedSourceIds.push(source.id);
          }
        }
      }
      
      const filters: any = {
        limit: 30,
        daysBack: 3,
        sourceIds: allowedSourceIds
      };

      console.log('Getting recent articles for BlueSky post...');
      const articles = await storage.getArticles(filters);
      console.log('Found articles:', articles.length);
      
      if (articles.length === 0) {
        return res.json({
          post: "No recent articles available for BlueSky post generation.",
          articleIds: [],
          collaborationMentioned: ""
        });
      }

      const articlesWithSourceNames = await Promise.all(
        articles.map(async article => ({
          ...article,
          sourceName: await storage.getSourceName(article.sourceId)
        }))
      );

      console.log('Calling Claude for BlueSky post generation...');
      const blueSkyResult = await generateBlueSkyPost(
        articlesWithSourceNames.map(article => ({
          id: article.id,
          title: article.title,
          summary: article.summary,
          content: article.content,
          publishedAt: article.publishedAt ? new Date(article.publishedAt) : new Date(),
          sourceName: article.sourceName,
          sourceUrl: article.sourceUrl,
          categories: article.categories || []
        }))
      );
      console.log('BlueSky post generation completed successfully');

      res.json(blueSkyResult);
    } catch (error) {
      console.error('Error generating BlueSky post:', error);
      res.status(500).json({ message: "Failed to generate BlueSky post" });
    }
  });

  // Discover topics for shared reporting selection
  app.post("/api/admin/shared-reporting/topics", async (req, res) => {
    if (!req.session.isAdmin) {
      return res.status(403).json({ message: "Admin access required" });
    }

    try {
      // Get allowed source IDs (filter out hidden sections)
      const allSources = await storage.getSources();
      const allSections = await storage.getSections();
      
      const hiddenSectionIds = allSections.filter(s => s.hidden).map(s => s.id);
      const ajpSection = allSections.find(s => s.slug === 'ajp');
      const ajpSectionId = ajpSection?.id;
      
      const allowedSourceIds: string[] = [];
      for (const source of allSources) {
        const sourceSections = await storage.getSectionsBySource(source.id);
        if (ajpSectionId && sourceSections.some(section => section.id === ajpSectionId)) {
          continue;
        }
        if (sourceSections.length === 0) {
          allowedSourceIds.push(source.id);
        } else {
          const hasNonHiddenSection = sourceSections.some(section => !hiddenSectionIds.includes(section.id));
          if (hasNonHiddenSection) {
            allowedSourceIds.push(source.id);
          }
        }
      }

      const articles = await storage.getArticles({
        limit: 50,
        daysBack: 7,
        sourceIds: allowedSourceIds
      });

      if (articles.length < 3) {
        return res.status(400).json({
          message: "Not enough articles available. Need at least 3 articles from the past 7 days."
        });
      }

      const articlesWithSourceNames = await Promise.all(
        articles.map(async article => ({
          ...article,
          sourceName: await storage.getSourceName(article.sourceId)
        }))
      );

      const topicsResult = await discoverSharedReportingTopics(
        articlesWithSourceNames.map(article => ({
          id: article.id,
          title: article.title,
          summary: article.summary,
          sourceName: article.sourceName,
          publishedAt: article.publishedAt ? new Date(article.publishedAt) : new Date(),
          categories: article.categories || []
        }))
      );

      res.json(topicsResult);
    } catch (error) {
      console.error('Error discovering shared reporting topics:', error);
      res.status(500).json({ message: "Failed to discover topics" });
    }
  });

  // Generate shared reporting article from recent headlines
  app.post("/api/admin/shared-reporting", async (req, res) => {
    if (!req.session.isAdmin) {
      return res.status(403).json({ message: "Admin access required" });
    }

    const { topic, articleIds } = req.body;
    console.log('Shared reporting article generation endpoint hit', { topic, articleIds: articleIds?.length });
    
    try {
      // Filter out sources from hidden sections - only use main feed sources
      const allSources = await storage.getSources();
      const allSections = await storage.getSections();
      
      const hiddenSectionIds = allSections.filter(s => s.hidden).map(s => s.id);
      const ajpSection = allSections.find(s => s.slug === 'ajp');
      const ajpSectionId = ajpSection?.id;
      
      const allowedSourceIds: string[] = [];
      for (const source of allSources) {
        const sourceSections = await storage.getSectionsBySource(source.id);
        
        // Exclude sources assigned to AJP
        if (ajpSectionId && sourceSections.some(section => section.id === ajpSectionId)) {
          continue;
        }
        
        if (sourceSections.length === 0) {
          allowedSourceIds.push(source.id);
        } else {
          const hasNonHiddenSection = sourceSections.some(section => !hiddenSectionIds.includes(section.id));
          if (hasNonHiddenSection) {
            allowedSourceIds.push(source.id);
          }
        }
      }
      
      const filters: any = {
        limit: 50,
        daysBack: 7,
        sourceIds: allowedSourceIds
      };

      console.log('Getting recent articles for shared reporting...');
      let articles = await storage.getArticles(filters);
      
      // If specific articleIds provided, filter to only those articles
      if (articleIds && Array.isArray(articleIds) && articleIds.length > 0) {
        articles = articles.filter(a => articleIds.includes(a.id));
        console.log('Filtered to selected articles:', articles.length);
      }
      
      console.log('Found articles:', articles.length);
      
      if (articles.length < 3) {
        return res.status(400).json({
          message: "Not enough articles available for shared reporting. Need at least 3 articles from the past 7 days."
        });
      }

      const articlesWithSourceNames = await Promise.all(
        articles.map(async article => ({
          ...article,
          sourceName: await storage.getSourceName(article.sourceId)
        }))
      );

      console.log('Calling Claude for shared reporting article generation...');
      const sharedReportingResult = await generateSharedReportingArticle(
        articlesWithSourceNames.map(article => ({
          id: article.id,
          title: article.title,
          summary: article.summary,
          content: article.content,
          publishedAt: article.publishedAt ? new Date(article.publishedAt) : new Date(),
          sourceName: article.sourceName,
          sourceUrl: article.sourceUrl,
          categories: article.categories || []
        }))
      );
      console.log('Shared reporting article generation completed successfully');

      if (!sharedReportingResult.content || !sharedReportingResult.title) {
        return res.status(500).json({
          message: "Failed to generate shared reporting article. Please try again."
        });
      }

      // If a topic was specified, use that as the identified topic
      if (topic) {
        sharedReportingResult.topicIdentified = topic;
      }

      res.json(sharedReportingResult);
    } catch (error) {
      console.error('Error generating shared reporting article:', error);
      res.status(500).json({ message: "Failed to generate shared reporting article" });
    }
  });

  // Save a shared reporting article as a regular article
  app.post("/api/admin/shared-reporting/save", async (req, res) => {
    if (!req.session.isAdmin) {
      return res.status(403).json({ message: "Admin access required" });
    }

    try {
      const { title, content, summary, categories, imageUrl } = req.body;

      if (!title || !content) {
        return res.status(400).json({ message: "Title and content are required" });
      }

      // Create the article - use a special source for shared reporting
      let sharedReportingSource = await storage.getSourceByName("Shared Reporting");
      
      if (!sharedReportingSource) {
        // Create the shared reporting source if it doesn't exist
        sharedReportingSource = await storage.createSource({
          name: "Shared Reporting",
          url: "/shared-reporting",
          rssUrl: null,
          categories: ["Shared Reporting"],
          isActive: "true"
        });
      }

      // Generate a URL-friendly slug from the title
      let baseSlug = title
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '') // Remove special characters
        .replace(/\s+/g, '-') // Replace spaces with hyphens
        .replace(/-+/g, '-') // Replace multiple hyphens with single
        .replace(/^-/, '') // Remove leading hyphen
        .substring(0, 60) // Limit length
        .replace(/-$/, ''); // Remove trailing hyphen
      
      // Fallback if title produces empty slug
      if (!baseSlug) {
        baseSlug = 'shared-article';
      }
      
      // Add a short unique suffix to avoid collisions
      const uniqueSuffix = Date.now().toString(36).slice(-4);
      const slug = `${baseSlug}-${uniqueSuffix}`;

      const article = await storage.createArticle({
        title,
        summary: summary || null,
        content,
        sourceId: sharedReportingSource.id,
        sourceUrl: `/shared-reporting/${slug}`,
        categories: Array.isArray(categories) ? categories : [],
        imageUrl: imageUrl || null,
        showImage: !!imageUrl,
        publishedAt: new Date()
      });

      console.log('Saved shared reporting article:', article.id);
      res.status(201).json(article);
    } catch (error) {
      console.error('Error saving shared reporting article:', error);
      res.status(500).json({ message: "Failed to save shared reporting article" });
    }
  });

  // Admin route to update all author categories from their articles
  app.post("/api/admin/update-author-categories", async (req, res) => {
    if (!req.session.isAdmin) {
      return res.status(403).json({ message: "Admin access required" });
    }

    try {
      const authors = await storage.getAuthors({ excludeHiddenSections: false });
      let updated = 0;
      
      for (const author of authors) {
        await storage.updateAuthorCategories(author.id);
        updated++;
      }
      
      res.json({ success: true, message: `Updated categories for ${updated} authors` });
    } catch (error) {
      console.error("Error updating author categories:", error);
      res.status(500).json({ message: "Failed to update author categories" });
    }
  });

  // Authors routes
  app.get("/api/authors", async (req, res) => {
    try {
      const { limit, offset, excludeHiddenSections } = req.query;
      const filters: any = {
        // Default to excluding hidden section authors for main page
        excludeHiddenSections: excludeHiddenSections !== 'false'
      };
      if (limit) filters.limit = parseInt(limit as string);
      if (offset) filters.offset = parseInt(offset as string);
      
      const authors = await storage.getAuthors(filters);
      res.json(authors);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch authors" });
    }
  });

  // Section-specific authors route - must come before :id route
  app.get("/api/authors/section/:sectionSlug", async (req, res) => {
    try {
      const { limit, offset } = req.query;
      const filters: any = {};
      if (limit) filters.limit = parseInt(limit as string);
      if (offset) filters.offset = parseInt(offset as string);
      
      const authors = await storage.getAuthorsBySection(req.params.sectionSlug, filters);
      res.json(authors);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch authors for section" });
    }
  });

  app.get("/api/authors/:id", async (req, res) => {
    try {
      const author = await storage.getAuthor(req.params.id);
      if (!author) {
        return res.status(404).json({ message: "Author not found" });
      }
      res.json(author);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch author" });
    }
  });

  app.get("/api/authors/:id/articles", async (req, res) => {
    try {
      const { limit, offset, daysBack } = req.query;
      const filters: any = {};
      if (limit) filters.limit = parseInt(limit as string);
      if (offset) filters.offset = parseInt(offset as string);
      if (daysBack) filters.daysBack = parseInt(daysBack as string);
      
      const articles = await storage.getAuthorArticles(req.params.id, filters);
      res.json(articles);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch author articles" });
    }
  });

  app.post("/api/authors/analyze-collaboration", async (req, res) => {
    try {
      const { authorIds } = req.body;
      
      if (!Array.isArray(authorIds) || authorIds.length < 2) {
        return res.status(400).json({ message: "Please select at least 2 authors to analyze collaboration opportunities" });
      }
      
      if (authorIds.length > 5) {
        return res.status(400).json({ message: "Please select no more than 5 authors at a time" });
      }
      
      const authorsWithArticles = await Promise.all(
        authorIds.map(async (authorId: string) => {
          const author = await storage.getAuthor(authorId);
          if (!author) return null;
          
          const articles = await storage.getAuthorArticles(authorId, { limit: 10 });
          
          if (articles.length === 0) {
            return {
              name: author.name,
              articles: []
            };
          }
          
          return {
            name: author.name,
            articles: articles.map(a => ({
              title: a.title,
              summary: a.summary ? a.summary.substring(0, 300) : null,
              categories: a.categories || []
            }))
          };
        })
      );
      
      const validAuthors = authorsWithArticles.filter(a => a !== null);
      
      if (validAuthors.length < 2) {
        return res.status(400).json({ message: "Could not find the selected authors" });
      }
      
      const authorsWithContent = validAuthors.filter(a => a!.articles.length > 0);
      if (authorsWithContent.length < 2) {
        return res.status(400).json({ message: "At least 2 selected authors need to have published articles for analysis" });
      }
      
      const analysis = await analyzeAuthorCollaboration(validAuthors as any);
      res.json(analysis);
      
    } catch (error) {
      console.error("Error analyzing author collaboration:", error);
      res.status(500).json({ message: "Unable to analyze collaboration at this time. Please try again." });
    }
  });

  app.get("/api/authors/slug/:slug", async (req, res) => {
    try {
      const author = await storage.getAuthorBySlug(req.params.slug);
      if (!author) {
        return res.status(404).json({ message: "Author not found" });
      }
      res.json(author);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch author" });
    }
  });

  // Sections routes
  app.get("/api/sections", async (req, res) => {
    try {
      const sections = await storage.getSections();
      res.json(sections);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch sections" });
    }
  });

  app.get("/api/sections/:id", async (req, res) => {
    try {
      const section = await storage.getSection(req.params.id);
      if (!section) {
        return res.status(404).json({ message: "Section not found" });
      }
      res.json(section);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch section" });
    }
  });

  app.get("/api/sections/slug/:slug", async (req, res) => {
    try {
      const section = await storage.getSectionBySlug(req.params.slug);
      if (!section) {
        return res.status(404).json({ message: "Section not found" });
      }
      res.json(section);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch section" });
    }
  });

  app.post("/api/sections", async (req, res) => {
    if (!req.session.isAdmin) {
      return res.status(403).json({ message: "Admin access required" });
    }

    try {
      const validatedData = insertSectionSchema.parse(req.body);
      const section = await storage.createSection(validatedData);
      res.status(201).json(section);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid section data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create section" });
    }
  });

  app.put("/api/sections/:id", async (req, res) => {
    if (!req.session.isAdmin) {
      return res.status(403).json({ message: "Admin access required" });
    }

    try {
      const validatedData = insertSectionSchema.partial().parse(req.body);
      const updated = await storage.updateSection(req.params.id, validatedData);
      if (!updated) {
        return res.status(404).json({ message: "Section not found" });
      }
      res.json(updated);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid section data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update section" });
    }
  });

  app.delete("/api/sections/:id", async (req, res) => {
    if (!req.session.isAdmin) {
      return res.status(403).json({ message: "Admin access required" });
    }

    try {
      const deleted = await storage.deleteSection(req.params.id);
      if (!deleted) {
        return res.status(404).json({ message: "Section not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete section" });
    }
  });

  // Source-Section assignment routes
  app.post("/api/sections/:sectionId/sources/:sourceId", async (req, res) => {
    if (!req.session.isAdmin) {
      return res.status(403).json({ message: "Admin access required" });
    }

    try {
      const assignment = await storage.assignSourceToSection(req.params.sourceId, req.params.sectionId);
      res.status(201).json(assignment);
    } catch (error) {
      res.status(500).json({ message: "Failed to assign source to section" });
    }
  });

  app.delete("/api/sections/:sectionId/sources/:sourceId", async (req, res) => {
    if (!req.session.isAdmin) {
      return res.status(403).json({ message: "Admin access required" });
    }

    try {
      const removed = await storage.removeSourceFromSection(req.params.sourceId, req.params.sectionId);
      if (!removed) {
        return res.status(404).json({ message: "Assignment not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to remove source from section" });
    }
  });

  app.get("/api/sections/:sectionId/sources", async (req, res) => {
    try {
      const sources = await storage.getSourcesBySection(req.params.sectionId);
      res.json(sources);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch sources for section" });
    }
  });

  app.get("/api/sources/:sourceId/sections", async (req, res) => {
    try {
      const sections = await storage.getSectionsBySource(req.params.sourceId);
      res.json(sections);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch sections for source" });
    }
  });

  // Get articles for a specific section (based on section's sources and custom ordering)
  app.get("/api/sections/:sectionId/articles", async (req, res) => {
    try {
      const filters: any = {};
      
      if (req.query.search) {
        filters.search = String(req.query.search);
      }
      if (req.query.categories) {
        filters.categories = String(req.query.categories).split(",");
      }
      if (req.query.limit) {
        filters.limit = parseInt(String(req.query.limit), 10);
      }
      if (req.query.offset) {
        filters.offset = parseInt(String(req.query.offset), 10);
      }
      if (req.query.daysBack) {
        filters.daysBack = parseInt(String(req.query.daysBack), 10);
      }
      
      const articles = await storage.getSectionArticles(req.params.sectionId, filters);
      res.json(articles);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch articles for section" });
    }
  });

  // Set custom article order for a section (admin-only)
  app.put("/api/sections/:sectionId/article-order", async (req, res) => {
    try {
      // Admin authentication check
      if (!req.session?.isAdmin) {
        return res.status(401).json({ message: "Admin authentication required" });
      }

      const validatedData = setSectionArticleOrderSchema.parse(req.body);
      const success = await storage.setSectionArticleOrder(
        req.params.sectionId,
        validatedData.articleOrders
      );

      if (!success) {
        return res.status(500).json({ message: "Failed to set article order" });
      }

      res.json({ success: true });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid article order data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to set article order" });
    }
  });

  // Get custom article order for a section
  app.get("/api/sections/:sectionId/article-order", async (req, res) => {
    try {
      const order = await storage.getSectionArticleOrder(req.params.sectionId);
      res.json(order);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch article order" });
    }
  });

  // Clear custom article order for a section (admin-only)
  app.delete("/api/sections/:sectionId/article-order", async (req, res) => {
    try {
      // Admin authentication check
      if (!req.session?.isAdmin) {
        return res.status(401).json({ message: "Admin authentication required" });
      }

      const success = await storage.clearSectionArticleOrder(req.params.sectionId);

      if (!success) {
        return res.status(500).json({ message: "Failed to clear article order" });
      }

      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to clear article order" });
    }
  });

  // ==================== Site Configuration Routes ====================
  
  // Get site configuration (public - for branding display)
  app.get("/api/config", async (_req, res) => {
    try {
      let config = await storage.getSiteConfig();
      if (!config) {
        config = await storage.initializeSiteConfig();
      }
      res.json(config);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch site configuration" });
    }
  });

  // Update site configuration (admin-only)
  app.put("/api/admin/config", async (req, res) => {
    try {
      if (!req.session?.isAdmin) {
        return res.status(401).json({ message: "Admin authentication required" });
      }

      const config = await storage.updateSiteConfig(req.body);
      res.json(config);
    } catch (error) {
      res.status(500).json({ message: "Failed to update site configuration" });
    }
  });

  // ==================== Categories Routes ====================

  // Get all categories (public)
  app.get("/api/categories", async (_req, res) => {
    try {
      let cats = await storage.getCategories();
      if (cats.length === 0) {
        await storage.initializeDefaultCategories();
        cats = await storage.getCategories();
      }
      res.json(cats);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch categories" });
    }
  });

  // Create category (admin-only)
  app.post("/api/admin/categories", async (req, res) => {
    try {
      if (!req.session?.isAdmin) {
        return res.status(401).json({ message: "Admin authentication required" });
      }

      const category = await storage.createCategory(req.body);
      res.status(201).json(category);
    } catch (error) {
      res.status(500).json({ message: "Failed to create category" });
    }
  });

  // Update category (admin-only)
  app.put("/api/admin/categories/:id", async (req, res) => {
    try {
      if (!req.session?.isAdmin) {
        return res.status(401).json({ message: "Admin authentication required" });
      }

      const updated = await storage.updateCategory(req.params.id, req.body);
      if (!updated) {
        return res.status(404).json({ message: "Category not found" });
      }
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to update category" });
    }
  });

  // Delete category (admin-only)
  app.delete("/api/admin/categories/:id", async (req, res) => {
    try {
      if (!req.session?.isAdmin) {
        return res.status(401).json({ message: "Admin authentication required" });
      }

      const deleted = await storage.deleteCategory(req.params.id);
      if (!deleted) {
        return res.status(404).json({ message: "Category not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete category" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
