import Anthropic from "@anthropic-ai/sdk";
import { storage } from "../storage";
import { BeatMap } from "./beatMap";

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

export type Actionability = "time-sensitive" | "act-this-week" | "monitoring-only";

export interface CollaborationOpportunity {
  topic: string;
  feedsInvolved: string[];
  opportunity: string;
  impact: string;
  actionability: Actionability;
  recencyNote: string;
}

export interface CollaborationResponse {
  opportunities: CollaborationOpportunity[];
  summary: string;
  generatedAt?: string;
}

/**
 * Analyzes articles across RSS feeds to identify collaboration opportunities for newsrooms
 * Uses the pre-computed beat map for more targeted analysis
 */
export async function analyzeCollaboration(
  articles: Array<{
    id: string;
    title: string;
    summary: string | null;
    content: string | null;
    publishedAt: Date;
    sourceName: string;
    sourceUrl?: string;
    categories: string[];
  }>,
  beatMap?: BeatMap
): Promise<CollaborationResponse> {
  if (articles.length === 0) {
    return {
      opportunities: [],
      summary: "No articles available for collaboration analysis.",
      generatedAt: new Date().toISOString()
    };
  }

  const articlesForAnalysis = articles.map(article => ({
    id: article.id,
    title: article.title,
    sourceName: article.sourceName,
    sourceUrl: article.sourceUrl || '',
    publishedAt: article.publishedAt.toISOString(),
    categories: article.categories
  }));

  // Fetch prompt from database with fallback to default
  const promptTemplate = await storage.getPrompt('collaboration');
  let prompt = promptTemplate.replace('{{ARTICLES_JSON}}', JSON.stringify(articlesForAnalysis, null, 2));
  
  // Inject beat map if available
  if (beatMap) {
    // Check if prompt has the placeholder
    if (prompt.includes('{{NEWSROOM_BEAT_MAP}}')) {
      prompt = prompt.replace('{{NEWSROOM_BEAT_MAP}}', JSON.stringify(beatMap, null, 2));
    } else {
      // Legacy prompt without placeholder - prepend beat map context
      const beatMapContext = `\nNEWSROOM BEAT MAP (pre-computed from categorized articles):\n${JSON.stringify(beatMap, null, 2)}\n\nUse this map to identify where collaboration potential exists based on shared beats.\n\n`;
      prompt = beatMapContext + prompt;
    }
  } else {
    prompt = prompt.replace('{{NEWSROOM_BEAT_MAP}}', 'Beat map not available - analyze articles directly.');
  }

  try {
    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 4096,
      messages: [
        {
          role: "user",
          content: prompt
        }
      ],
      system: "You are an expert media consultant specializing in collaborative journalism and local news networks. Analyze articles to find realistic, time-sensitive collaboration opportunities. Always respond with valid JSON."
    });

    const responseText = response.content[0].type === 'text' ? response.content[0].text : '{}';
    const result = JSON.parse(extractJSON(responseText));

    const validActionabilities: Actionability[] = ["time-sensitive", "act-this-week", "monitoring-only"];

    const collaborationResponse: CollaborationResponse = {
      opportunities: Array.isArray(result.opportunities) 
        ? result.opportunities.map((opp: any) => ({
            topic: String(opp.topic || 'Untitled Topic'),
            feedsInvolved: Array.isArray(opp.feedsInvolved) 
              ? opp.feedsInvolved.filter((f: any) => typeof f === 'string' && f.trim())
              : [],
            opportunity: String(opp.opportunity || 'No details provided'),
            impact: String(opp.impact || 'Impact not specified'),
            actionability: validActionabilities.includes(opp.actionability) 
              ? opp.actionability 
              : 'monitoring-only' as Actionability,
            recencyNote: String(opp.recencyNote || '')
          }))
        : [],
      summary: typeof result.summary === 'string' && result.summary.trim()
        ? result.summary
        : 'Collaboration analysis completed.',
      generatedAt: new Date().toISOString()
    };

    return collaborationResponse;

  } catch (error) {
    console.error('Error analyzing collaboration opportunities with Anthropic:', error);
    
    return {
      opportunities: [],
      summary: 'Collaboration analysis unavailable at this time. Please try again later.',
      generatedAt: new Date().toISOString()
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
    "Environment",
    "Extinction",
    "Wildlife"
  ];

  // Prepare the text for analysis - prioritize summary, then content
  const textToAnalyze = summary || content || title;
  const truncatedText = textToAnalyze.substring(0, 1000); // Limit to reduce token usage

  // Keyword detection for automatic tagging
  const textLower = (title + ' ' + (summary || '') + ' ' + (content || '')).toLowerCase();
  const keywordCategories: string[] = [];
  
  // Auto-tag "Extinction" if keyword found in title, summary, or content
  if (textLower.includes('extinction') || textLower.includes('extinct')) {
    keywordCategories.push('Extinction');
  }
  
  // Auto-tag "Wildlife" if animal/wildlife-related keywords found
  const wildlifeKeywords = ['wildlife', 'endangered species', 'animal', 'bird', 'fish', 'mammal', 'reptile', 'habitat', 'poaching', 'conservation'];
  if (wildlifeKeywords.some(keyword => textLower.includes(keyword))) {
    keywordCategories.push('Wildlife');
  }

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
    const aiCategories = Array.isArray(result.categories) 
      ? result.categories.filter((cat: any) => availableCategories.includes(cat))
      : [];

    // Merge AI categories with keyword-detected categories (deduplicated)
    const allCategories = Array.from(new Set([...aiCategories, ...keywordCategories]));

    // Ensure at least "Environment" is included if no categories matched
    if (allCategories.length === 0) {
      return ["Environment"];
    }

    return allCategories;

  } catch (error) {
    console.error('Error categorizing article with Anthropic:', error);
    // Fallback: return keyword categories or "Environment" on error
    return keywordCategories.length > 0 ? keywordCategories : ["Environment"];
  }
}

export interface AuthorCollaborationOpportunity {
  storyIdea: string;
  rationale: string;
  sharedTopics: string[];
  complementaryExpertise: string;
}

export interface AuthorCollaborationResponse {
  opportunities: AuthorCollaborationOpportunity[];
  summary: string;
  sharedThemes: string[];
  authorSynopsis: { name: string; expertise: string }[];
}

/**
 * Analyzes potential collaboration opportunities between selected authors
 * based on their published work
 */
export async function analyzeAuthorCollaboration(authors: Array<{
  name: string;
  articles: Array<{
    title: string;
    summary: string | null;
    categories: string[];
  }>;
}>): Promise<AuthorCollaborationResponse> {
  if (authors.length < 2) {
    return {
      opportunities: [],
      summary: "Please select at least two authors to analyze collaboration opportunities.",
      sharedThemes: [],
      authorSynopsis: []
    };
  }

  const authorsForAnalysis = authors.map(author => ({
    name: author.name,
    articles: author.articles.slice(0, 10).map(a => ({
      title: a.title,
      summary: a.summary ? a.summary.substring(0, 200) : '',
      categories: a.categories
    }))
  }));

  const prompt = `Analyze the following authors and their recent articles to identify collaboration opportunities:

${JSON.stringify(authorsForAnalysis, null, 2)}

Based on their published work, identify:
1. Story ideas that these authors could collaborate on together
2. Shared themes and topics they both/all cover
3. How their expertise complements each other
4. Specific angles or investigations they could pursue together

Respond in JSON format:
{
  "opportunities": [
    {
      "storyIdea": "Specific story idea they could work on together",
      "rationale": "Why this collaboration makes sense",
      "sharedTopics": ["topic1", "topic2"],
      "complementaryExpertise": "How their different expertise would benefit this story"
    }
  ],
  "summary": "Overall summary of the collaboration potential between these authors",
  "sharedThemes": ["theme1", "theme2", "theme3"],
  "authorSynopsis": [
    { "name": "Author Name", "expertise": "Brief description of their beat/expertise" }
  ]
}`;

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
      system: "You are an expert media consultant specializing in collaborative journalism. Analyze authors' work to find creative and impactful collaboration opportunities. Focus on practical story ideas and complementary expertise. Always respond with valid JSON."
    });

    const responseText = response.content[0].type === 'text' ? response.content[0].text : '{}';
    const result = JSON.parse(extractJSON(responseText));

    return {
      opportunities: Array.isArray(result.opportunities)
        ? result.opportunities.map((opp: any) => ({
            storyIdea: String(opp.storyIdea || 'Story idea not specified'),
            rationale: String(opp.rationale || 'No rationale provided'),
            sharedTopics: Array.isArray(opp.sharedTopics) ? opp.sharedTopics : [],
            complementaryExpertise: String(opp.complementaryExpertise || '')
          }))
        : [],
      summary: String(result.summary || 'Collaboration analysis completed.'),
      sharedThemes: Array.isArray(result.sharedThemes) ? result.sharedThemes : [],
      authorSynopsis: Array.isArray(result.authorSynopsis)
        ? result.authorSynopsis.map((a: any) => ({
            name: String(a.name || 'Unknown'),
            expertise: String(a.expertise || '')
          }))
        : []
    };

  } catch (error) {
    console.error('Error analyzing author collaboration with Anthropic:', error);
    return {
      opportunities: [],
      summary: 'Author collaboration analysis unavailable at this time. Please try again later.',
      sharedThemes: [],
      authorSynopsis: []
    };
  }
}

export interface NewsletterResponse {
  newsletter: string;
  subject: string;
  previewText: string;
}

/**
 * Generates a NewsCompass newsletter from main feed articles
 * @param articles - Array of articles to include in the newsletter
 * @param category - Optional category to focus the newsletter on (e.g., "Wildlife", "Data Centers")
 */
export async function generateNewsletter(articles: Array<{
  id: string;
  title: string;
  summary: string | null;
  content: string | null;
  publishedAt: Date;
  sourceName: string;
  sourceUrl?: string;
  categories: string[];
}>, category?: string): Promise<NewsletterResponse> {
  const categoryLabel = category ? ` ${category}` : '';
  const defaultSubject = category ? `NewsCompass ${category} Weekly` : "NewsCompass Weekly";
  const defaultPreview = category ? `This week in ${category.toLowerCase()} news` : "This week in environmental news";
  
  if (articles.length === 0) {
    return {
      newsletter: `No${categoryLabel} articles available for newsletter generation.`,
      subject: defaultSubject,
      previewText: defaultPreview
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

  // Fetch prompt from database with fallback to default
  const promptTemplate = await storage.getPrompt('newsletter');
  let prompt = promptTemplate.replace('{{ARTICLES_JSON}}', JSON.stringify(articlesForAnalysis, null, 2));
  
  // Add category-specific instructions if a category is specified
  if (category) {
    const categoryInstructions = `\n\nIMPORTANT: This is a ${category}-focused newsletter. Focus the narrative, subject line, and preview text specifically on ${category} coverage. The subject line should include "${category}" and the content should emphasize ${category}-related themes and developments.`;
    prompt = prompt + categoryInstructions;
  }

  try {
    const systemPrompt = category 
      ? `You are the editor of NewsCompass, crafting an engaging weekly newsletter focused specifically on ${category} journalism. Write in a warm, accessible tone. Always respond with valid JSON.`
      : "You are the editor of NewsCompass, crafting an engaging weekly newsletter about environmental journalism. Write in a warm, accessible tone. Always respond with valid JSON.";
    
    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 3000,
      messages: [
        {
          role: "user",
          content: prompt
        }
      ],
      system: systemPrompt
    });

    const responseText = response.content[0].type === 'text' ? response.content[0].text : '{}';
    const result = JSON.parse(extractJSON(responseText));

    return {
      newsletter: typeof result.newsletter === 'string' ? result.newsletter : 'Newsletter generation failed.',
      subject: typeof result.subject === 'string' ? result.subject : defaultSubject,
      previewText: typeof result.previewText === 'string' ? result.previewText : defaultPreview
    };

  } catch (error) {
    console.error('Error generating newsletter with Anthropic:', error);
    
    return {
      newsletter: 'Newsletter generation unavailable at this time. Please try again later.',
      subject: defaultSubject,
      previewText: defaultPreview
    };
  }
}

export interface BlueSkyPostResponse {
  post: string;
  articleIds: string[];
  collaborationMentioned: string;
}

/**
 * Generates a BlueSky post based on current headlines with collaboration opportunities
 */
export async function generateBlueSkyPost(articles: Array<{
  id: string;
  title: string;
  summary: string | null;
  content: string | null;
  publishedAt: Date;
  sourceName: string;
  sourceUrl?: string;
  categories: string[];
}>): Promise<BlueSkyPostResponse> {
  if (articles.length === 0) {
    return {
      post: "No articles available for BlueSky post generation.",
      articleIds: [],
      collaborationMentioned: ""
    };
  }

  // Prepare articles for analysis
  const articlesForAnalysis = articles.slice(0, 20).map(article => ({
    id: article.id,
    title: article.title,
    summary: article.summary ? article.summary.substring(0, 150) : '',
    source: article.sourceName,
    sourceUrl: article.sourceUrl || '',
    publishedAt: article.publishedAt.toISOString(),
    categories: article.categories
  }));

  // Identify collaboration opportunities based on overlapping coverage
  const sourcesByCategory: Record<string, Set<string>> = {};
  for (const article of articlesForAnalysis) {
    for (const category of article.categories) {
      if (!sourcesByCategory[category]) {
        sourcesByCategory[category] = new Set();
      }
      sourcesByCategory[category].add(article.source);
    }
  }

  const collaborationOpportunities = Object.entries(sourcesByCategory)
    .filter(([_, sources]) => sources.size >= 2)
    .map(([category, sources]) => ({
      category,
      newsrooms: Array.from(sources).slice(0, 3)
    }))
    .slice(0, 3);

  // Fetch prompt from database with fallback to default
  const promptTemplate = await storage.getPrompt('bluesky_post');
  const prompt = promptTemplate
    .replace('{{ARTICLES_JSON}}', JSON.stringify(articlesForAnalysis, null, 2))
    .replace('{{COLLABORATION_JSON}}', JSON.stringify(collaborationOpportunities, null, 2));

  try {
    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 500,
      messages: [
        {
          role: "user",
          content: prompt
        }
      ],
      system: "You are a social media editor crafting engaging BlueSky posts. Always respond with valid JSON. Keep posts under 300 characters."
    });

    const responseText = response.content[0].type === 'text' ? response.content[0].text : '{}';
    const result = JSON.parse(extractJSON(responseText));

    return {
      post: typeof result.post === 'string' ? result.post : 'BlueSky post generation failed.',
      articleIds: Array.isArray(result.articleIds) ? result.articleIds : [],
      collaborationMentioned: typeof result.collaborationMentioned === 'string' ? result.collaborationMentioned : ''
    };

  } catch (error) {
    console.error('Error generating BlueSky post with Anthropic:', error);
    
    return {
      post: 'BlueSky post generation unavailable. Please try again later.',
      articleIds: [],
      collaborationMentioned: ''
    };
  }
}

export interface SharedReportingTopic {
  id: string;
  name: string;
  description: string;
  newsrooms: string[];
  articleCount: number;
  articleIds: string[];
}

export interface TopicDiscoveryResponse {
  topics: SharedReportingTopic[];
}

/**
 * Discovers topics from recent articles for shared reporting selection
 */
export async function discoverSharedReportingTopics(articles: Array<{
  id: string;
  title: string;
  summary: string | null;
  sourceName: string;
  publishedAt: Date;
  categories: string[];
}>): Promise<TopicDiscoveryResponse> {
  if (articles.length < 3) {
    return { topics: [] };
  }

  const articlesForAnalysis = articles.slice(0, 50).map(article => ({
    id: article.id,
    title: article.title,
    summary: article.summary ? article.summary.substring(0, 200) : '',
    source: article.sourceName,
    publishedAt: article.publishedAt.toISOString(),
    categories: article.categories
  }));

  const promptTemplate = await storage.getPrompt('shared_reporting_topics');
  const prompt = promptTemplate.replace('{{ARTICLES_JSON}}', JSON.stringify(articlesForAnalysis, null, 2));

  try {
    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 2000,
      messages: [{ role: "user", content: prompt }],
      system: "You are an experienced news editor identifying topics for shared reporting. Always respond with valid JSON."
    });

    const responseText = response.content[0].type === 'text' ? response.content[0].text : '{}';
    const result = JSON.parse(extractJSON(responseText));

    return {
      topics: Array.isArray(result.topics) 
        ? result.topics.map((t: any, idx: number) => ({
            id: t.id || `topic-${idx + 1}`,
            name: String(t.name || 'Unnamed Topic'),
            description: String(t.description || ''),
            newsrooms: Array.isArray(t.newsrooms) ? t.newsrooms : [],
            articleCount: Number(t.articleCount) || 0,
            articleIds: Array.isArray(t.articleIds) ? t.articleIds : []
          }))
        : []
    };
  } catch (error) {
    console.error('Error discovering shared reporting topics:', error);
    return { topics: [] };
  }
}

export interface SharedReportingResponse {
  title: string;
  content: string;
  summary: string;
  topicIdentified: string;
  sourcesUsed: Array<{ name: string; articleTitle: string; url: string }>;
  suggestedCategories: string[];
}

/**
 * Generates a synthesized article based on shared reporting from multiple news sources
 * Identifies the most-covered topic and creates original content citing sources
 */
export async function generateSharedReportingArticle(articles: Array<{
  id: string;
  title: string;
  summary: string | null;
  content: string | null;
  sourceName: string;
  sourceUrl: string;
  publishedAt: Date;
  categories: string[];
}>): Promise<SharedReportingResponse> {
  if (articles.length < 3) {
    return {
      title: '',
      content: '',
      summary: '',
      topicIdentified: '',
      sourcesUsed: [],
      suggestedCategories: []
    };
  }

  // Prepare articles for analysis
  const articlesForAnalysis = articles.slice(0, 50).map(article => ({
    id: article.id,
    title: article.title,
    summary: article.summary ? article.summary.substring(0, 300) : '',
    source: article.sourceName,
    sourceUrl: article.sourceUrl || '',
    publishedAt: article.publishedAt.toISOString(),
    categories: article.categories
  }));

  // Fetch prompt from database with fallback to default
  const promptTemplate = await storage.getPrompt('shared_reporting');
  const prompt = promptTemplate.replace('{{ARTICLES_JSON}}', JSON.stringify(articlesForAnalysis, null, 2));

  try {
    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 4000,
      messages: [
        {
          role: "user",
          content: prompt
        }
      ],
      system: "You are an experienced news editor synthesizing coverage from multiple news organizations. Create original, professional journalism that cites sources appropriately. Always respond with valid JSON."
    });

    const responseText = response.content[0].type === 'text' ? response.content[0].text : '{}';
    const result = JSON.parse(extractJSON(responseText));

    return {
      title: typeof result.title === 'string' ? result.title : 'Shared Reporting: Multi-Source Coverage',
      content: typeof result.content === 'string' ? result.content : '',
      summary: typeof result.summary === 'string' ? result.summary : '',
      topicIdentified: typeof result.topicIdentified === 'string' ? result.topicIdentified : 'General News',
      sourcesUsed: Array.isArray(result.sourcesUsed) 
        ? result.sourcesUsed.map((s: any) => ({
            name: String(s.name || 'Unknown'),
            articleTitle: String(s.articleTitle || ''),
            url: String(s.url || '')
          }))
        : [],
      suggestedCategories: Array.isArray(result.suggestedCategories) ? result.suggestedCategories : []
    };

  } catch (error) {
    console.error('Error generating shared reporting article with Anthropic:', error);
    
    return {
      title: '',
      content: '',
      summary: '',
      topicIdentified: '',
      sourcesUsed: [],
      suggestedCategories: []
    };
  }
}