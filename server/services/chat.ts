import Anthropic from "@anthropic-ai/sdk";
import { storage } from "../storage";
import type { ChatQuery, ChatResponse } from "@shared/schema";
import { randomUUID } from "crypto";

// Initialize Anthropic with API key check
const apiKey = process.env.ANTHROPIC_API_KEY;
if (!apiKey) {
  console.warn('ANTHROPIC_API_KEY not found. Chat functionality will use fallback responses.');
}
const anthropic = apiKey ? new Anthropic({ apiKey }) : null;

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

// Simple cache for suggestions (10 minute TTL)
let suggestionsCache: { data: string[], timestamp: number } | null = null;
const CACHE_TTL = 10 * 60 * 1000; // 10 minutes in milliseconds

export interface ChatContext {
  conversationId: string;
  previousQueries: string[];
  articlesInContext: string[]; // Article IDs mentioned in conversation
}

/**
 * Processes natural language queries about articles using AI
 * Supports three modes: list (search), summarize (analysis), generate (conversational)
 */
export async function processChat(query: ChatQuery): Promise<ChatResponse> {
  const startTime = Date.now();
  const conversationId = query.conversationId || randomUUID();

  try {
    // Get all articles for context
    const articles = await storage.getArticles({ limit: 100 });
    
    // Get source names for articles
    const articlesWithSources = await Promise.all(
      articles.map(async article => ({
        ...article,
        sourceName: await storage.getSourceName(article.sourceId)
      }))
    );

    let response: string;
    let articleReferences: ChatResponse['articleReferences'] = [];
    let suggestedQueries: string[] = [];

    switch (query.mode) {
      case "list":
        const searchResult = await handleListQuery(query, articlesWithSources);
        response = searchResult.response;
        articleReferences = searchResult.references;
        suggestedQueries = searchResult.suggestions;
        break;
        
      case "summarize":
        const summaryResult = await handleSummarizeQuery(query, articlesWithSources);
        response = summaryResult.response;
        articleReferences = summaryResult.references;
        suggestedQueries = summaryResult.suggestions;
        break;
        
      case "generate":
        const generateResult = await handleGenerateQuery(query, articlesWithSources);
        response = generateResult.response;
        articleReferences = generateResult.references;
        suggestedQueries = generateResult.suggestions;
        break;
        
      default:
        throw new Error(`Unsupported query mode: ${query.mode}`);
    }

    const processingTime = Date.now() - startTime;

    return {
      conversationId,
      response,
      articleReferences: articleReferences.slice(0, query.maxResults),
      suggestedQueries,
      mode: query.mode,
      processingTime
    };

  } catch (error) {
    console.error('Error processing chat query:', error);
    
    // Fallback response
    return {
      conversationId,
      response: "I'm sorry, I'm having trouble processing your request right now. Please try again or rephrase your question.",
      articleReferences: [],
      suggestedQueries: [
        "Show me recent articles",
        "What are today's top stories?",
        "Find articles about climate change"
      ],
      mode: query.mode,
      processingTime: Date.now() - startTime
    };
  }
}

/**
 * Handle list queries - search and return relevant articles
 */
async function handleListQuery(query: ChatQuery, articles: any[]) {
  if (!anthropic) {
    return {
      response: "I found several articles that might interest you. However, AI analysis is currently unavailable.",
      references: articles.slice(0, 5).map(article => ({
        id: article.id,
        title: article.title,
        sourceName: article.sourceName,
        relevanceScore: 0.7
      })),
      suggestions: ["Show me recent articles", "What's trending?"]
    };
  }

  // Optimize: send only titles, limit to 20 most recent articles
  const prompt = `You are a news search assistant. The user asked: "${query.query}"

Available articles (by title):
${articles.slice(0, 20).map(a => `- [${a.id}] ${a.title} (${a.sourceName})`).join('\n')}

Find the most relevant articles for this query and explain what you found. Be concise.

Respond in JSON format:
{
  "response": "Here are the articles I found...",
  "relevantArticleIds": ["id1", "id2", "id3"],
  "suggestions": ["follow-up question 1", "follow-up question 2"]
}`;

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 400,
    system: "You are a helpful news search assistant. Always respond with valid JSON.",
    messages: [
      {
        role: "user", 
        content: prompt
      }
    ]
  });

  const responseText = response.content[0].type === 'text' ? response.content[0].text : '{}';
  const result = JSON.parse(extractJSON(responseText));
  
  const references = (result.relevantArticleIds || [])
    .map((id: string) => {
      const article = articles.find(a => a.id === id);
      return article ? {
        id: article.id,
        title: article.title,
        sourceName: article.sourceName,
        relevanceScore: 0.8 // Default relevance score
      } : null;
    })
    .filter(Boolean);

  return {
    response: result.response || "No relevant articles found.",
    references,
    suggestions: result.suggestions || []
  };
}

/**
 * Handle summarize queries - provide analysis and insights
 */
async function handleSummarizeQuery(query: ChatQuery, articles: any[]) {
  if (!anthropic) {
    return {
      response: "I'd like to provide an analysis of recent articles, but AI analysis is currently unavailable. Please check back later.",
      references: articles.slice(0, 3).map(article => ({
        id: article.id,
        title: article.title,
        sourceName: article.sourceName,
        relevanceScore: 0.8
      })),
      suggestions: ["What are the top stories?", "Show me recent news"]
    };
  }

  // Optimize: send only titles to reduce tokens, limit to 15 articles
  const prompt = `You are a news analyst. The user asked: "${query.query}"

Recent article titles:
${articles.slice(0, 15).map(a => `- [${a.id}] ${a.title} (${a.sourceName})`).join('\n')}

Provide concise analysis based on the query. Include insights and trends.

Respond in JSON format:
{
  "response": "Based on recent articles, here's my analysis...",
  "relevantArticleIds": ["id1", "id2"],
  "suggestions": ["follow-up question 1", "follow-up question 2"]
}`;

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 600,
    system: "You are an insightful news analyst. Provide thoughtful analysis. Always respond with valid JSON.",
    messages: [
      {
        role: "user",
        content: prompt
      }
    ]
  });

  const responseText = response.content[0].type === 'text' ? response.content[0].text : '{}';
  const result = JSON.parse(extractJSON(responseText));
  
  const references = (result.relevantArticleIds || [])
    .map((id: string) => {
      const article = articles.find(a => a.id === id);
      return article ? {
        id: article.id,
        title: article.title,
        sourceName: article.sourceName,
        relevanceScore: 0.9
      } : null;
    })
    .filter(Boolean);

  return {
    response: result.response || "I couldn't generate an analysis at this time.",
    references,
    suggestions: result.suggestions || []
  };
}

/**
 * Handle generate queries - conversational responses with context
 */
async function handleGenerateQuery(query: ChatQuery, articles: any[]) {
  if (!anthropic) {
    return {
      response: "I'd be happy to help answer questions about the news, but AI assistance is currently unavailable. You can browse the articles to find what you're looking for.",
      references: articles.slice(0, 3).map(article => ({
        id: article.id,
        title: article.title,
        sourceName: article.sourceName,
        relevanceScore: 0.6
      })),
      suggestions: ["Tell me more", "What else is new?"]
    };
  }

  const conversationContext = query.previousQueries.length > 0 
    ? `Previous: ${query.previousQueries.slice(-2).join(' → ')}`
    : '';

  // Optimize: send only titles for 10 most recent articles
  const prompt = `You are a knowledgeable news assistant. 

${conversationContext}

Question: "${query.query}"

Recent news titles:
${articles.slice(0, 10).map(a => `- [${a.id}] ${a.title}`).join('\n')}

Provide a helpful, conversational response. Be concise.

Respond in JSON format:
{
  "response": "Response addressing the user's question...",
  "relevantArticleIds": ["id1", "id2"],
  "suggestions": ["Follow-up 1", "Follow-up 2"]
}`;

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 500,
    system: "You are a helpful news assistant. Be conversational and informative. Always respond with valid JSON.",
    messages: [
      {
        role: "user",
        content: prompt
      }
    ]
  });

  const responseText = response.content[0].type === 'text' ? response.content[0].text : '{}';
  const result = JSON.parse(extractJSON(responseText));
  
  const references = (result.relevantArticleIds || [])
    .map((id: string) => {
      const article = articles.find(a => a.id === id);
      return article ? {
        id: article.id,
        title: article.title,
        sourceName: article.sourceName,
        relevanceScore: 0.85
      } : null;
    })
    .filter(Boolean);

  return {
    response: result.response || "I'd be happy to help with that question.",
    references,
    suggestions: result.suggestions || [
      "Tell me more about this",
      "What's the latest on this topic?"
    ]
  };
}

/**
 * Generate suggested queries based on current articles (with 10-minute caching)
 */
export async function generateSuggestedQueries(limit: number = 5): Promise<string[]> {
  try {
    // Check cache first
    if (suggestionsCache && (Date.now() - suggestionsCache.timestamp < CACHE_TTL)) {
      console.log('Returning cached suggestions');
      return suggestionsCache.data.slice(0, limit);
    }
    
    if (!anthropic) {
      const fallbackSuggestions = [
        "What are today's top stories?",
        "Show me recent investigations",
        "Find articles about climate change",
        "What's happening in politics?",
        "Tell me about nonprofit news"
      ];
      
      // Cache fallback too
      suggestionsCache = {
        data: fallbackSuggestions,
        timestamp: Date.now()
      };
      
      return fallbackSuggestions.slice(0, limit);
    }

    const articles = await storage.getArticles({ limit: 10 });
    
    // Only send titles to reduce token usage
    const prompt = `Based on these recent news article titles, suggest ${limit} interesting questions users might ask:

${articles.map(a => `- ${a.title}`).join('\n')}

Generate diverse, engaging questions that would help users discover relevant news.

Respond in JSON format:
{
  "suggestions": ["Question 1", "Question 2", ...]
}`;

    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 300,
      system: "Generate helpful suggested questions for news discovery. Always respond with valid JSON.",
      messages: [
        {
          role: "user",
          content: prompt
        }
      ]
    });

    const responseText = response.content[0].type === 'text' ? response.content[0].text : '{}';
    const result = JSON.parse(extractJSON(responseText));
    const suggestions = result.suggestions || [
      "What are today's top stories?",
      "Show me recent investigations",
      "Find articles about climate change",
      "What's happening in politics?",
      "Tell me about nonprofit news"
    ];
    
    // Cache the results
    suggestionsCache = {
      data: suggestions,
      timestamp: Date.now()
    };
    
    console.log('Generated and cached new suggestions');
    return suggestions.slice(0, limit);

  } catch (error) {
    console.error('Error generating suggested queries:', error);
    const fallbackSuggestions = [
      "What are today's top stories?",
      "Show me recent investigations", 
      "Find articles about climate change",
      "What's happening in politics?",
      "Tell me about nonprofit news"
    ];
    
    // Cache fallback
    suggestionsCache = {
      data: fallbackSuggestions,
      timestamp: Date.now()
    };
    
    return fallbackSuggestions;
  }
}