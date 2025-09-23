import { storage } from "../storage";
import { type InsertArticle } from "@shared/schema";
import RSSParser from "rss-parser";

export class ArticleScraper {
  private rssParser: RSSParser;

  constructor() {
    this.rssParser = new RSSParser({
      customFields: {
        item: [
          'description', 
          'content:encoded', 
          'dc:creator',
          'media:content',
          'media:thumbnail', 
          'itunes:image',
          'enclosure'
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

    // Extract image URL
    const imageUrl = await this.extractImageUrl(item, content);

    // Use source categories as article categories
    const categories = source.categories || [];

    return {
      title: item.title.trim(),
      summary: summary.trim() || null,
      content: content.trim() || null,
      sourceId: source.id,
      sourceUrl: item.link,
      publishedAt,
      categories: Array.isArray(categories) ? categories : [],
      imageUrl
    };
  }

  private async extractImageUrl(item: any, content: string): Promise<string | null> {
    try {
      // 1. Check RSS media enclosures
      if (item.enclosure && item.enclosure.type && item.enclosure.type.startsWith('image/')) {
        return this.normalizeImageUrl(item.enclosure.url);
      }

      // 2. Check media:content namespace
      if (item['media:content'] && Array.isArray(item['media:content'])) {
        for (const media of item['media:content']) {
          if (media.$ && media.$.type && media.$.type.startsWith('image/')) {
            return this.normalizeImageUrl(media.$.url);
          }
        }
      }

      // 3. Check media:thumbnail
      if (item['media:thumbnail'] && item['media:thumbnail'].$ && item['media:thumbnail'].$.url) {
        return this.normalizeImageUrl(item['media:thumbnail'].$.url);
      }

      // 4. Check iTunes image
      if (item['itunes:image'] && item['itunes:image'].$) {
        return this.normalizeImageUrl(item['itunes:image'].$.href);
      }

      // 5. Extract first image from content HTML
      const imgMatch = content.match(/<img[^>]+src=["']([^"']+)["'][^>]*>/i);
      if (imgMatch && imgMatch[1]) {
        const imgUrl = this.resolveUrl(imgMatch[1], item.link);
        if (imgUrl) {
          return this.normalizeImageUrl(imgUrl);
        }
      }

      // 6. Fallback to Open Graph (limited for performance)
      if (item.link && Math.random() < 0.3) { // Only try OG for 30% of articles to avoid performance hit
        const ogImage = await this.extractOpenGraphImage(item.link);
        if (ogImage) {
          return this.normalizeImageUrl(ogImage);
        }
      }

      return null;
    } catch (error) {
      console.warn('Error extracting image URL:', error);
      return null;
    }
  }

  private normalizeImageUrl(url: string): string | null {
    if (!url) return null;
    
    try {
      const urlObj = new URL(url);
      // Only allow http and https protocols
      if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') {
        return null;
      }
      
      // Remove common tracking parameters
      const trackingParams = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid'];
      trackingParams.forEach(param => urlObj.searchParams.delete(param));
      
      return urlObj.toString();
    } catch (error) {
      return null;
    }
  }

  private resolveUrl(url: string, baseUrl: string): string | null {
    try {
      if (url.startsWith('http')) {
        return url;
      }
      
      const base = new URL(baseUrl);
      return new URL(url, base.origin).toString();
    } catch (error) {
      return null;
    }
  }

  private async extractOpenGraphImage(url: string): Promise<string | null> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000); // 4 second timeout
      
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; NewsCompass/1.0)'
        }
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) {
        return null;
      }
      
      const html = await response.text();
      const ogImageMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["'][^>]*>/i);
      
      if (ogImageMatch && ogImageMatch[1]) {
        return this.resolveUrl(ogImageMatch[1], url);
      }
      
      return null;
    } catch (error) {
      // Silently fail for OG extraction to avoid performance impact
      return null;
    }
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
