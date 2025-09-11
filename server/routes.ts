import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { ArticleScraper } from "./services/scraper";
import { insertSourceSchema, insertArticleSchema } from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(app: Express): Promise<Server> {
  const scraper = new ArticleScraper();

  // Sources routes
  app.get("/api/sources", async (req, res) => {
    try {
      const sources = await storage.getSources();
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
      if (sourceIds) filters.sourceIds = (sourceIds as string).split(",");
      if (limit) filters.limit = parseInt(limit as string);
      if (offset) filters.offset = parseInt(offset as string);

      const articles = await storage.getArticles(filters);
      res.json(articles);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch articles" });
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

  // Scraping routes
  app.post("/api/scrape", async (req, res) => {
    try {
      await scraper.scrapeAllSources();
      res.json({ message: "Scraping completed successfully" });
    } catch (error) {
      res.status(500).json({ message: "Scraping failed" });
    }
  });

  app.post("/api/scrape/:sourceId", async (req, res) => {
    try {
      await scraper.scrapeSource(req.params.sourceId);
      res.json({ message: "Source scraped successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to scrape source" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
