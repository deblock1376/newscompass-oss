import { storage } from "../storage";
import { type InsertArticle } from "@shared/schema";
import RSSParser from "rss-parser";
import { categorizeArticle } from "./openai";

export class ArticleScraper {
  private rssParser: RSSParser;

  constructor() {
    this.rssParser = new RSSParser({
      customFields: {
        item: [
          'description',
          'content:encoded',
          'dc:creator',
          ['media:content', 'media:content'],
          ['media:thumbnail', 'media:thumbnail']
        ]
      }
    });
  }

  async scrapeAllSources(): Promise<void> {
    const sources = await storage.getSources();
    
    for (const source of sources) {
      if (source.isActive === "true") {
        try {
          await this.scrapeSource(source.id);
        } catch (error) {
          console.error(`Error scraping ${source.name}:`, error);
        }
      }
    }
  }

  async scrapeSource(sourceId: string): Promise<void> {
    const source = await storage.getSource(sourceId);
    if (!source || !source.rssUrl) {
      console.log(`Source ${sourceId} has no RSS URL, skipping...`);
      return;
    }

    try {
      console.log(`Scraping RSS feed: ${source.rssUrl}`);
      const feed = await this.rssParser.parseURL(source.rssUrl);
      
      console.log(`Found ${feed.items?.length || 0} items in ${source.name} feed`);
      
      if (!feed.items || feed.items.length === 0) {
        console.log(`No items found in RSS feed for ${source.name}`);
        return;
      }

      // Get existing articles to avoid duplicates
      const existingArticles = await storage.getArticlesBySourceId(sourceId);
      const existingUrls = new Set(existingArticles.map(a => a.sourceUrl));
      
      let newArticleCount = 0;
      
      for (const item of feed.items.slice(0, 10)) { // Limit to 10 most recent articles per scrape
        const articleUrl = item.link || item.guid;
        
        if (!articleUrl || existingUrls.has(articleUrl)) {
          continue; // Skip if no URL or already exists
        }

        // Check if article was previously deleted
        const isDeleted = await storage.isArticleDeleted(articleUrl);
        if (isDeleted) {
          continue; // Skip deleted articles
        }

        const article = await this.parseRSSItem(item, source);
        if (article) {
          await storage.createArticle(article);
          newArticleCount++;
        }
      }
      
      console.log(`Added ${newArticleCount} new articles from ${source.name}`);
      
    } catch (error) {
      console.error(`Error parsing RSS feed for ${source.name}:`, error);
      throw error;
    }
  }

  private async parseRSSItem(item: any, source: any): Promise<InsertArticle | null> {
    if (!item.title || !item.link) {
      return null; // Skip items without essential data
    }

    // Extract content - try multiple fields in order of preference
    let summary = '';
    let content = '';
    
    if (item['content:encoded']) {
      content = this.stripHtml(item['content:encoded']);
      summary = content.length > 200 ? content.substring(0, 200) + '...' : content;
    } else if (item.contentSnippet) {
      summary = item.contentSnippet;
      content = item.contentSnippet;
    } else if (item.description) {
      const desc = this.stripHtml(item.description);
      summary = desc.length > 200 ? desc.substring(0, 200) + '...' : desc;
      content = desc;
    }

    // Parse published date
    let publishedAt: Date | null = null;
    if (item.pubDate) {
      publishedAt = new Date(item.pubDate);
      if (isNaN(publishedAt.getTime())) {
        publishedAt = null;
      }
    } else if (item.isoDate) {
      publishedAt = new Date(item.isoDate);
      if (isNaN(publishedAt.getTime())) {
        publishedAt = null;
      }
    }

    // Extract image URL using multiple methods
    const imageUrl = this.extractImageUrl(item);

    // Use AI to categorize the article
    let categories: string[] = [];
    try {
      categories = await categorizeArticle(
        item.title.trim(),
        content.trim() || null,
        summary.trim() || null
      );
      console.log(`AI categorized "${item.title.trim()}" as: ${categories.join(', ')}`);
    } catch (error) {
      console.error(`Failed to AI categorize article, falling back to source categories:`, error);
      // Fallback to source categories if AI fails
      categories = source.categories || ["Environment"];
    }

    return {
      title: item.title.trim(),
      summary: summary.trim() || null,
      content: content.trim() || null,
      sourceId: source.id,
      sourceUrl: item.link,
      publishedAt,
      categories: Array.isArray(categories) ? categories : [],
      imageUrl,
      showImage: false // Default to hidden until admin enables
    };
  }

  private extractImageUrl(item: any): string | null {
    // Method 1: Check enclosure tags for images
    if (item.enclosure && item.enclosure.url) {
      const type = item.enclosure.type || '';
      if (type.startsWith('image/')) {
        return item.enclosure.url;
      }
    }

    // Method 2: Check media:content for images
    if (item['media:content']) {
      const mediaContent = Array.isArray(item['media:content']) 
        ? item['media:content'][0] 
        : item['media:content'];
      if (mediaContent && mediaContent.$ && mediaContent.$.url) {
        const medium = mediaContent.$.medium || '';
        const type = mediaContent.$.type || '';
        if (medium === 'image' || type.startsWith('image/')) {
          return mediaContent.$.url;
        }
      }
    }

    // Method 3: Check media:thumbnail
    if (item['media:thumbnail']) {
      const thumbnail = Array.isArray(item['media:thumbnail'])
        ? item['media:thumbnail'][0]
        : item['media:thumbnail'];
      if (thumbnail && thumbnail.$ && thumbnail.$.url) {
        return thumbnail.$.url;
      }
    }

    // Method 4: Extract first img tag from content
    const contentToSearch = item['content:encoded'] || item.description || '';
    if (contentToSearch) {
      const imgMatch = contentToSearch.match(/<img[^>]+src=["']([^"']+)["']/i);
      if (imgMatch && imgMatch[1]) {
        return imgMatch[1];
      }
    }

    return null;
  }

  private stripHtml(html: string): string {
    if (!html) return '';
    // Basic HTML tag removal - could be enhanced with a proper HTML parser
    return html
      .replace(/<[^>]*>/g, '') // Remove HTML tags
      .replace(/&[^;]+;/g, ' ') // Remove HTML entities
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim();
  }
}
