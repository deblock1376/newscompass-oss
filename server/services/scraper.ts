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
      const authorsWithNewArticles = new Set<string>();
      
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
          
          // Track authors who got new articles
          if (article.authorId) {
            authorsWithNewArticles.add(article.authorId);
          }
        }
      }
      
      console.log(`Added ${newArticleCount} new articles from ${source.name}`);
      
      // Update categories for authors who got new articles
      const authorsToUpdate = Array.from(authorsWithNewArticles);
      for (const authorId of authorsToUpdate) {
        try {
          await storage.updateAuthorCategories(authorId);
          console.log(`Updated categories for author ${authorId}`);
        } catch (error) {
          console.error(`Failed to update categories for author ${authorId}:`, error);
        }
      }
      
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

    // Extract author from dc:creator or author field
    let authorName: string | null = null;
    let authorId: string | null = null;
    
    const rawAuthor = item['dc:creator'] || item.creator || item.author;
    if (rawAuthor) {
      // Clean up author name (sometimes it's an array or has extra formatting)
      const rawName = Array.isArray(rawAuthor) ? rawAuthor[0] : rawAuthor;
      authorName = this.stripHtml(rawName).trim();
      
      // Skip generic author names or very short names
      if (authorName && authorName.length > 2 && !this.isGenericAuthor(authorName)) {
        try {
          const author = await storage.findOrCreateAuthor(authorName);
          authorId = author.id;
          console.log(`Found/created author: ${authorName} (${authorId})`);
        } catch (error) {
          console.error(`Failed to create author ${authorName}:`, error);
        }
      }
    }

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
      authorId,
      authorName,
      sourceUrl: item.link,
      publishedAt,
      categories: Array.isArray(categories) ? categories : [],
      imageUrl,
      showImage: !!imageUrl // Show image by default if one exists
    };
  }

  private isGenericAuthor(name: string): boolean {
    const genericNames = [
      'admin', 'editor', 'staff', 'guest', 'anonymous', 
      'editorial board', 'newsroom', 'correspondent', 'reporter',
      'the associated press', 'ap', 'reuters', 'afp'
    ];
    const lowerName = name.toLowerCase();
    return genericNames.some(generic => lowerName === generic || lowerName.includes(generic));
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

  async scrapeUrl(url: string, sourceId?: string): Promise<InsertArticle> {
    // Check if article was previously deleted
    const isDeleted = await storage.isArticleDeleted(url);
    if (isDeleted) {
      throw new Error("This article was previously deleted and cannot be re-imported");
    }

    // Check if article already exists
    const existingArticles = sourceId 
      ? await storage.getArticlesBySourceId(sourceId)
      : await storage.getArticles({});
    
    const exists = existingArticles.some(a => a.sourceUrl === url);
    if (exists) {
      throw new Error("This article has already been imported");
    }

    try {
      // Fetch the page content
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; NewsBot/1.0)',
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch URL: ${response.statusText}`);
      }

      const html = await response.text();

      // Basic extraction from HTML (this is a simplified version - could be enhanced)
      const title = this.extractTitle(html) || 'Untitled Article';
      const content = this.extractContent(html);
      const summary = content.length > 200 ? content.substring(0, 200) + '...' : content;
      const imageUrl = this.extractImageFromHtml(html);
      
      // Try to extract publish date from meta tags
      let publishedAt: Date | null = this.extractPublishDate(html);

      // Use AI to categorize the article
      let categories: string[] = [];
      try {
        categories = await categorizeArticle(title, content || null, summary || null);
        console.log(`AI categorized "${title}" as: ${categories.join(', ')}`);
      } catch (error) {
        console.error(`Failed to AI categorize article:`, error);
        categories = ["Environment"];
      }

      return {
        title: title.trim(),
        summary: summary?.trim() || null,
        content: content?.trim() || null,
        sourceId: sourceId || null,
        sourceUrl: url,
        publishedAt,
        categories: Array.isArray(categories) ? categories : [],
        imageUrl,
        showImage: !!imageUrl, // Show image by default if one exists
      };
    } catch (error) {
      console.error(`Error scraping URL ${url}:`, error);
      throw error;
    }
  }

  private extractTitle(html: string): string | null {
    // Try meta og:title first
    let match = html.match(/<meta\s+property=["']og:title["']\s+content=["']([^"']+)["']/i);
    if (match) return this.stripHtml(match[1]);

    // Try regular title tag
    match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    if (match) return this.stripHtml(match[1]);

    // Try h1 tag
    match = html.match(/<h1[^>]*>([^<]+)<\/h1>/i);
    if (match) return this.stripHtml(match[1]);

    return null;
  }

  private extractContent(html: string): string {
    // Try meta description first
    const metaMatch = html.match(/<meta\s+(?:name|property)=["'](?:description|og:description)["']\s+content=["']([^"']+)["']/i);
    if (metaMatch) return this.stripHtml(metaMatch[1]);

    // Try to extract from article or main content
    const articleMatch = html.match(/<article[^>]*>([\s\S]*?)<\/article>/i);
    if (articleMatch) return this.stripHtml(articleMatch[1]);

    const mainMatch = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
    if (mainMatch) return this.stripHtml(mainMatch[1]);

    // Fallback to body content (limited)
    const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    if (bodyMatch) {
      const content = this.stripHtml(bodyMatch[1]);
      return content.substring(0, 1000); // Limit to first 1000 chars
    }

    return '';
  }

  private extractImageFromHtml(html: string): string | null {
    // Try og:image first
    let match = html.match(/<meta\s+property=["']og:image["']\s+content=["']([^"']+)["']/i);
    if (match) return match[1];

    // Try twitter:image
    match = html.match(/<meta\s+name=["']twitter:image["']\s+content=["']([^"']+)["']/i);
    if (match) return match[1];

    return null;
  }

  private extractPublishDate(html: string): Date | null {
    // Try article:published_time
    let match = html.match(/<meta\s+property=["']article:published_time["']\s+content=["']([^"']+)["']/i);
    if (match) {
      const date = new Date(match[1]);
      if (!isNaN(date.getTime())) return date;
    }

    // Try datePublished schema.org
    match = html.match(/"datePublished"\s*:\s*"([^"]+)"/i);
    if (match) {
      const date = new Date(match[1]);
      if (!isNaN(date.getTime())) return date;
    }

    return null;
  }

  private stripHtml(html: string): string {
    if (!html) return '';
    
    // Decode HTML entities
    const decodeHtmlEntities = (text: string): string => {
      const entities: Record<string, string> = {
        '&amp;': '&',
        '&lt;': '<',
        '&gt;': '>',
        '&quot;': '"',
        '&#39;': "'",
        '&apos;': "'",
        '&nbsp;': ' ',
        '&hellip;': '…',
        '&mdash;': '—',
        '&ndash;': '–',
      };
      
      let result = text;
      // Replace named entities
      for (const [entity, char] of Object.entries(entities)) {
        result = result.replace(new RegExp(entity, 'g'), char);
      }
      
      // Replace numeric entities (&#123; and &#x1F;)
      result = result.replace(/&#(\d+);/g, (match, dec) => {
        return String.fromCharCode(parseInt(dec, 10));
      });
      result = result.replace(/&#x([0-9a-f]+);/gi, (match, hex) => {
        return String.fromCharCode(parseInt(hex, 16));
      });
      
      return result;
    };
    
    return html
      .replace(/<[^>]*>/g, '') // Remove HTML tags
      .split('\n')
      .map(line => decodeHtmlEntities(line.trim()))
      .filter(line => line.length > 0)
      .join(' ')
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim();
  }
}
