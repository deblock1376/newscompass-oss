import OpenAI from "openai";

// the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export interface ArticleCurationScore {
  id: string;
  score: number;
  reasoning: string;
  priority: 'high' | 'medium' | 'low';
}

export interface CurationResponse {
  articles: ArticleCurationScore[];
  summary: string;
  featuredArticleId: string | null;
}

/**
 * Curates articles using ChatGPT as a seasoned news editor
 * Analyzes articles for timeliness, trending topics, and editorial importance
 */
export async function curateArticles(articles: Array<{
  id: string;
  title: string;
  summary: string | null;
  content: string | null;
  publishedAt: Date;
  sourceName: string;
  sourceUrl?: string;
  categories: string[];
}>): Promise<CurationResponse> {
  if (articles.length === 0) {
    return {
      articles: [],
      summary: "No articles available for curation.",
      featuredArticleId: null
    };
  }

  // Prepare articles for analysis
  const articlesForAnalysis = articles.map(article => ({
    id: article.id,
    title: article.title,
    summary: article.summary || '',
    source: article.sourceName,
    sourceUrl: article.sourceUrl || '',
    publishedAt: article.publishedAt.toISOString(),
    categories: article.categories,
    // Include first 300 chars of content for better analysis
    contentPreview: article.content ? article.content.substring(0, 300) + '...' : ''
  }));

  const prompt = `You are a seasoned news editor with 15+ years of experience curating breaking news from multiple sources. Your specialty is identifying trending stories, evaluating newsworthiness, and presenting balanced coverage with editorial insight.

TASK: Analyze the following articles and rank them by editorial importance, considering:

EDITORIAL CRITERIA:
- Timeliness: How recent and relevant is the story (consider publication dates)
- Impact: Stories with broad societal impact or emerging trends
- Public Interest: Topics that matter to informed readers
- Newsworthiness: Breaking developments, investigations, policy changes
- Source Credibility: Consider the reputation of nonprofit/investigative sources
- Story Momentum: Topics likely to develop or generate follow-up coverage

ARTICLES TO ANALYZE:
${JSON.stringify(articlesForAnalysis, null, 2)}

INSTRUCTIONS:
1. Score each article from 1-100 (100 = most important/newsworthy)
2. Assign priority levels: high (80-100), medium (50-79), low (1-49)
3. Provide brief reasoning for each score focusing on editorial criteria
4. Identify the most compelling story as the featured article
5. Write a comprehensive 400-700 word editorial summary in markdown format that includes:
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
  "summary": "400-700 word comprehensive editorial summary in markdown format with embedded [Article Title](sourceUrl) links, structured with headers and clear sections covering major themes, key issues, national impact, and what to watch next",
  "featuredArticleId": "id_of_most_compelling_story"
}`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-5",
      messages: [
        {
          role: "system",
          content: "You are an experienced news editor. Analyze articles objectively and provide editorial curation based on journalistic standards. Always respond with valid JSON."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      response_format: { type: "json_object" }
    });

    const result = JSON.parse(response.choices[0].message.content || '{}');

    // Validate and sanitize the response
    const curationResponse: CurationResponse = {
      articles: result.articles?.map((article: any) => ({
        id: article.id,
        score: Math.max(1, Math.min(100, article.score || 50)),
        reasoning: article.reasoning || 'No reasoning provided',
        priority: ['high', 'medium', 'low'].includes(article.priority) ? article.priority : 'medium'
      })) || [],
      summary: result.summary || 'News curation completed.',
      featuredArticleId: result.featuredArticleId || null
    };

    return curationResponse;

  } catch (error) {
    console.error('Error curating articles with OpenAI:', error);
    
    // Fallback: return articles with default scoring based on recency
    const fallbackArticles = articles
      .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
      .map((article, index) => ({
        id: article.id,
        score: Math.max(1, 100 - (index * 10)),
        reasoning: 'Ranked by publication date (OpenAI unavailable)',
        priority: (index < 3 ? 'high' : index < 8 ? 'medium' : 'low') as 'high' | 'medium' | 'low'
      }));

    return {
      articles: fallbackArticles,
      summary: 'Articles ranked by recency due to curation service unavailability.',
      featuredArticleId: fallbackArticles[0]?.id || null
    };
  }
}