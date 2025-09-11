import { storage } from "../storage";
import { type InsertArticle } from "@shared/schema";

export class ArticleScraper {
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
    if (!source) return;

    // For demonstration, create sample articles based on the source
    const sampleArticles = this.generateSampleArticlesForSource(source);
    
    for (const article of sampleArticles) {
      await storage.createArticle(article);
    }
  }

  private generateSampleArticlesForSource(source: any): InsertArticle[] {
    const articles: InsertArticle[] = [];
    
    // Generate different articles based on source
    if (source.name === "ProPublica") {
      articles.push({
        title: "Local Nonprofit Transforms Food Deserts with Urban Farming Initiative",
        summary: "A groundbreaking urban farming project led by Green Communities Alliance has established 15 vertical farms in underserved neighborhoods, providing fresh produce to over 3,000 families while creating sustainable jobs and reducing food insecurity.",
        content: "A groundbreaking urban farming project led by Green Communities Alliance has established 15 vertical farms in underserved neighborhoods, providing fresh produce to over 3,000 families while creating sustainable jobs and reducing food insecurity. The initiative, launched two years ago, has transformed vacant lots and abandoned buildings into thriving agricultural spaces that produce thousands of pounds of fresh vegetables monthly.",
        sourceId: source.id,
        sourceUrl: `${source.url}/articles/urban-farming-initiative`,
        publishedAt: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
        categories: ["Environment", "Food Security"],
        imageUrl: "https://images.unsplash.com/photo-1560493676-04071c5f467b?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&h=600"
      });
    } else if (source.name === "The Marshall Project") {
      articles.push({
        title: "Digital Literacy Program Reaches 10,000 Students in Rural Communities",
        summary: "TechForward Initiative bridges the digital divide by providing tablets and internet access to students in remote areas.",
        content: "TechForward Initiative bridges the digital divide by providing tablets and internet access to students in remote areas. The program has successfully connected over 10,000 students to essential educational resources.",
        sourceId: source.id,
        sourceUrl: `${source.url}/articles/digital-literacy-program`,
        publishedAt: new Date(Date.now() - 4 * 60 * 60 * 1000), // 4 hours ago
        categories: ["Education"],
        imageUrl: "https://images.unsplash.com/photo-1544717297-fa95b6ee9643?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&h=300"
      });
    } else if (source.name === "Center for Investigative Reporting") {
      articles.push({
        title: "Mobile Health Clinics Bring Free Care to Underserved Communities",
        summary: "Health Access Coalition deploys mobile units to provide essential medical services to areas lacking healthcare infrastructure.",
        content: "Health Access Coalition deploys mobile units to provide essential medical services to areas lacking healthcare infrastructure. The program has treated over 15,000 patients this year.",
        sourceId: source.id,
        sourceUrl: `${source.url}/articles/mobile-health-clinics`,
        publishedAt: new Date(Date.now() - 6 * 60 * 60 * 1000), // 6 hours ago
        categories: ["Healthcare", "Community"],
        imageUrl: "https://images.unsplash.com/photo-1559757148-5c350d0d3c56?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&h=300"
      });
    }

    return articles;
  }
}
