import Anthropic from "@anthropic-ai/sdk";
import { storage } from "../storage";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// Helper function to extract JSON from markdown code blocks
function extractJSON(text: string): string {
  // Try to extract JSON from markdown code blocks first
  const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (jsonMatch && jsonMatch[1]) {
    return jsonMatch[1].trim();
  }
  // If no code blocks, return the original text
  return text;
}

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
 * Curates articles using Claude as a seasoned news editor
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

  // Prepare articles for analysis - only send essential data to reduce token usage
  const articlesForAnalysis = articles.map(article => ({
    id: article.id,
    title: article.title,
    summary: article.summary ? article.summary.substring(0, 200) : '',
    source: article.sourceName,
    sourceUrl: article.sourceUrl || '',
    publishedAt: article.publishedAt.toISOString(),
    categories: article.categories
  }));

  // Fetch prompt from database with fallback to default
  const promptTemplate = await storage.getPrompt('curation');
  const prompt = promptTemplate.replace('{{ARTICLES_JSON}}', JSON.stringify(articlesForAnalysis, null, 2));

  try {
    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 2500,
      messages: [
        {
          role: "user",
          content: prompt
        }
      ],
      system: "You are an experienced news editor. Analyze articles objectively and provide editorial curation based on journalistic standards. Always respond with valid JSON."
    });

    const responseText = response.content[0].type === 'text' ? response.content[0].text : '{}';
    const result = JSON.parse(extractJSON(responseText));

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
    console.error('Error curating articles with Anthropic:', error);
    
    // Fallback: return articles with default scoring based on recency
    const fallbackArticles = articles
      .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
      .map((article, index) => ({
        id: article.id,
        score: Math.max(1, 100 - (index * 10)),
        reasoning: 'Ranked by publication date (Anthropic unavailable)',
        priority: (index < 3 ? 'high' : index < 8 ? 'medium' : 'low') as 'high' | 'medium' | 'low'
      }));

    return {
      articles: fallbackArticles,
      summary: 'Articles ranked by recency due to curation service unavailability.',
      featuredArticleId: fallbackArticles[0]?.id || null
    };
  }
}

export interface CollaborationOpportunity {
  topic: string;
  feedsInvolved: string[];
  opportunity: string;
  impact: string;
}

export interface CollaborationResponse {
  opportunities: CollaborationOpportunity[];
  summary: string;
}

/**
 * Analyzes articles across RSS feeds to identify collaboration opportunities for newsrooms
 */
export async function analyzeCollaboration(articles: Array<{
  id: string;
  title: string;
  summary: string | null;
  content: string | null;
  publishedAt: Date;
  sourceName: string;
  sourceUrl?: string;
  categories: string[];
}>): Promise<CollaborationResponse> {
  if (articles.length === 0) {
    return {
      opportunities: [],
      summary: "No articles available for collaboration analysis."
    };
  }

  const articlesForAnalysis = articles.map(article => ({
    title: article.title,
    summary: article.summary ? article.summary.substring(0, 300) : '',
    source: article.sourceName,
    sourceUrl: article.sourceUrl || '',
    publishedAt: article.publishedAt.toISOString(),
    categories: article.categories
  }));

  const prompt = `You are analyzing a collection of RSS feeds from independent local newsrooms spanning the past 30 days. Your task is to identify 5-8 specific collaboration opportunities that could strengthen reporting, extend reach, or deepen coverage.

IMPORTANT: When analyzing articles, give significantly more weight to stories published in the past 7 days. Recent stories should be prioritized for collaboration opportunities as they represent current momentum and active coverage that newsrooms can act on immediately.

Instructions:

Review all articles across the feeds, prioritizing recent coverage.

Detect shared themes, overlapping beats, or geographic intersections where two or more outlets are reporting on related issues.

Highlight stories where combined resources or joint investigations would produce stronger journalism (e.g., multiple communities facing the same policy issue, regional environmental concerns, overlapping political coverage).

Identify potential network-wide angles, where individual local stories could connect into a larger regional or national trend.

Generate 5-8 diverse collaboration opportunities, focusing on the most actionable and timely ideas.

Suggest specific collaboration formats, such as:

Co-publishing investigations

Data or document sharing

Joint explanatory explainers

Shared audience engagement campaigns

Regional trend stories

ARTICLES TO ANALYZE:
${JSON.stringify(articlesForAnalysis, null, 2)}

Respond in JSON format:
{
  "opportunities": [
    {
      "topic": "The shared issue/theme",
      "feedsInvolved": ["Newsroom 1", "Newsroom 2"],
      "opportunity": "What they could do together",
      "impact": "Why it matters if they collaborate"
    }
  ],
  "summary": "A comprehensive markdown-formatted analysis (500-700 words) that introduces the collaboration opportunities, explains patterns found across feeds, highlights the most promising partnerships with emphasis on recent stories, and provides actionable next steps. IMPORTANT: Throughout your summary, cite specific articles using markdown link format [Article Title](sourceUrl) when discussing stories or patterns. Reference actual articles from the data to make your analysis concrete and actionable. Emphasize which opportunities are most timely based on recent coverage. Structure with headers (## and ###), bullet points, and clear sections for readability."
}

Tone & Style: Be concise but insightful. Focus on actionable opportunities that newsrooms could realistically pursue in the next few weeks. Avoid generic recommendations; tie each suggestion directly to coverage patterns visible in the feeds and cite specific articles with links. Prioritize recent stories to maximize relevance and momentum.`;

  try {
    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 3000,
      messages: [
        {
          role: "user",
          content: prompt
        }
      ],
      system: "You are an expert media consultant specializing in collaborative journalism and local news networks. Analyze articles to find realistic collaboration opportunities. Always respond with valid JSON."
    });

    const responseText = response.content[0].type === 'text' ? response.content[0].text : '{}';
    const result = JSON.parse(extractJSON(responseText));

    const collaborationResponse: CollaborationResponse = {
      opportunities: Array.isArray(result.opportunities) 
        ? result.opportunities.map((opp: any) => ({
            topic: String(opp.topic || 'Untitled Topic'),
            feedsInvolved: Array.isArray(opp.feedsInvolved) 
              ? opp.feedsInvolved.filter((f: any) => typeof f === 'string' && f.trim())
              : [],
            opportunity: String(opp.opportunity || 'No details provided'),
            impact: String(opp.impact || 'Impact not specified')
          }))
        : [],
      summary: typeof result.summary === 'string' && result.summary.trim()
        ? result.summary
        : 'Collaboration analysis completed.'
    };

    return collaborationResponse;

  } catch (error) {
    console.error('Error analyzing collaboration opportunities with Anthropic:', error);
    
    return {
      opportunities: [],
      summary: 'Collaboration analysis unavailable at this time. Please try again later.'
    };
  }
}

/**
 * Automatically categorizes an article based on its title and content
 * Returns an array of relevant category tags
 */
export async function categorizeArticle(
  title: string,
  content: string | null,
  summary: string | null
): Promise<string[]> {
  // Available categories in our system
  const availableCategories = [
    "Data Centers",
    "Climate",
    "Energy",
    "Water",
    "Public Lands",
    "Environment"
  ];

  // Prepare the text for analysis - prioritize summary, then content
  const textToAnalyze = summary || content || title;
  const truncatedText = textToAnalyze.substring(0, 1000); // Limit to reduce token usage

  // Fetch prompt from database with fallback to default
  const promptTemplate = await storage.getPrompt('categorization');
  const prompt = promptTemplate
    .replace('{{TITLE}}', title)
    .replace('{{CONTENT}}', truncatedText);

  try {
    const response = await anthropic.messages.create({
      model: "claude-haiku-4-20250514",
      max_tokens: 100,
      messages: [
        {
          role: "user",
          content: prompt
        }
      ],
      system: "You are an expert at categorizing environmental journalism articles. Always respond with valid JSON containing a categories array."
    });

    const responseText = response.content[0].type === 'text' ? response.content[0].text : '{}';
    const result = JSON.parse(extractJSON(responseText));
    const categories = Array.isArray(result.categories) 
      ? result.categories.filter((cat: any) => availableCategories.includes(cat))
      : [];

    // Ensure at least "Environment" is included if no categories matched
    if (categories.length === 0) {
      return ["Environment"];
    }

    return categories;

  } catch (error) {
    console.error('Error categorizing article with Anthropic:', error);
    // Fallback to "Environment" category on error
    return ["Environment"];
  }
}