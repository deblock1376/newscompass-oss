import OpenAI from "openai";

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
}`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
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
      response_format: { type: "json_object" },
      temperature: 0.7,
      max_tokens: 2500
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
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are an expert media consultant specializing in collaborative journalism and local news networks. Analyze articles to find realistic collaboration opportunities. Always respond with valid JSON."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      response_format: { type: "json_object" },
      temperature: 0.7,
      max_tokens: 3000
    });

    const result = JSON.parse(response.choices[0].message.content || '{}');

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
    console.error('Error analyzing collaboration opportunities with OpenAI:', error);
    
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

  const prompt = `You are categorizing environmental journalism articles. Based on the title and content below, select all relevant categories that apply.

TITLE: ${title}

CONTENT: ${truncatedText}

AVAILABLE CATEGORIES:
- Data Centers: Articles about server farms, tech infrastructure, digital infrastructure environmental impact
- Climate: Articles about climate change, global warming, carbon emissions, climate policy
- Energy: Articles about renewable energy, fossil fuels, utilities, power generation, energy policy
- Water: Articles about water rights, drought, water pollution, water infrastructure, water policy
- Public Lands: Articles about national parks, conservation, federal lands, wilderness protection
- Environment: General environmental topics that don't fit other categories (use as catch-all)

INSTRUCTIONS:
1. Select ALL categories that are relevant (an article can have multiple categories)
2. Be generous but accurate - if it's clearly related, include it
3. Always include at least "Environment" if no other category fits
4. Return as a JSON array of category names

Respond in JSON format:
{
  "categories": ["Category 1", "Category 2"]
}`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini", // Using mini for cost-effectiveness on categorization
      messages: [
        {
          role: "system",
          content: "You are an expert at categorizing environmental journalism articles. Always respond with valid JSON containing a categories array."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      response_format: { type: "json_object" },
      temperature: 0.3, // Lower temperature for more consistent categorization
      max_tokens: 100
    });

    const result = JSON.parse(response.choices[0].message.content || '{}');
    const categories = Array.isArray(result.categories) 
      ? result.categories.filter((cat: any) => availableCategories.includes(cat))
      : [];

    // Ensure at least "Environment" is included if no categories matched
    if (categories.length === 0) {
      return ["Environment"];
    }

    return categories;

  } catch (error) {
    console.error('Error categorizing article with OpenAI:', error);
    // Fallback to "Environment" category on error
    return ["Environment"];
  }
}