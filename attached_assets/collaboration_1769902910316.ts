import Anthropic from "@anthropic-ai/sdk";
import { type BeatMap } from "@/lib/beatMap";
import { type Article } from "@/db/schema";

// ─── Types ────────────────────────────────────────────────────────────────────

export type Actionability = "time-sensitive" | "act-this-week" | "monitoring-only";

export interface CollaborationOpportunity {
  topic: string;
  feedsInvolved: string[];
  opportunity: string;
  impact: string;
  actionability: Actionability;
  recencyNote: string;
}

export interface CollaborationResult {
  opportunities: CollaborationOpportunity[];
  summary: string;
  generatedAt: string;
}

// ─── Prompt template ──────────────────────────────────────────────────────────
// Matches the updated prompt from collaboration_prompt_updated.ts exactly.
// {{NEWSROOM_BEAT_MAP}} and {{ARTICLES_JSON}} are replaced at call time.

const COLLABORATION_PROMPT = `You are analyzing a collection of RSS feeds from independent local newsrooms spanning the past 30 days. Your task is to identify 5-8 specific collaboration opportunities that could strengthen reporting, extend reach, or deepen coverage.

NEWSROOM BEAT MAP (pre-computed from categorized articles):
{{NEWSROOM_BEAT_MAP}}

This map shows which newsrooms are already covering which beats.
Use it as your primary signal for where collaboration potential exists.
Do NOT re-derive beat assignments from the article text — trust this map
and focus on identifying what the newsrooms could *do together*.

RECENCY SCORING RULES:
When evaluating collaboration potential, apply these tiers to each article:
- Published within 7 days: Actionability score = 2x base score. These represent
  active coverage the newsrooms can act on NOW.
- Published 8–14 days ago: Actionability score = 1x base score. Still relevant
  but momentum is fading — flag these as "act this week or lose the window."
- Published 15–30 days ago: Actionability score = 0.5x base score. Useful for
  identifying ongoing beats but not for time-sensitive collaboration pitches.
- If a beat has ZERO articles in the 0–14 day range, label the opportunity as
  "monitoring only" regardless of older coverage volume.

Instructions:

Review the NEWSROOM BEAT MAP to identify beats where 2+ newsrooms have active coverage.

Cross-reference with the articles below to find specific stories where combined
resources or joint investigations would produce stronger journalism (e.g., multiple
communities facing the same policy issue, regional environmental concerns,
overlapping political coverage).

Apply RECENCY SCORING RULES when ranking opportunities. Prioritize opportunities
driven by recent articles. Clearly flag which opportunities are time-sensitive
vs. longer-term.

Identify potential network-wide angles, where individual local stories could
connect into a larger regional or national trend.

Generate 5-8 diverse collaboration opportunities, focusing on the most actionable
and timely ideas.

Suggest specific collaboration formats, such as:

Co-publishing investigations

Data or document sharing

Joint explanatory explainers

Shared audience engagement campaigns

Regional trend stories

ARTICLES TO ANALYZE:
{{ARTICLES_JSON}}

Respond in JSON format:
{
  "opportunities": [
    {
      "topic": "The shared issue/theme",
      "feedsInvolved": ["Newsroom 1", "Newsroom 2"],
      "opportunity": "What they could do together",
      "impact": "Why it matters if they collaborate",
      "actionability": "time-sensitive | act-this-week | monitoring-only",
      "recencyNote": "Brief note on the age of the driving articles"
    }
  ],
  "summary": "A comprehensive markdown-formatted analysis (500-700 words) that introduces the collaboration opportunities, explains patterns found across feeds, highlights the most promising partnerships with emphasis on recent stories, and provides actionable next steps. IMPORTANT: Throughout your summary, cite specific articles using markdown link format [Article Title](sourceUrl) when discussing stories or patterns. Reference actual articles from the data to make your analysis concrete and actionable. Emphasize which opportunities are most timely based on recent coverage. Structure with headers (## and ###), bullet points, and clear sections for readability."
}

Tone & Style: Be concise but insightful. Focus on actionable opportunities that newsrooms could realistically pursue in the next few weeks. Avoid generic recommendations; tie each suggestion directly to coverage patterns visible in the feeds and cite specific articles with links. Prioritize recent stories to maximize relevance and momentum.`;

// ─── Article serialization ────────────────────────────────────────────────────
// Strip fields the prompt doesn't need (content bloat) before injection.
// Keep: id, title, sourceName (looked up), sourceUrl, publishedAt, categories.

interface ArticleForPrompt {
  id: string;
  title: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: string | null;
  categories: string[];
}

function serializeArticles(
  articles: Article[],
  sourceNames: Map<string, string>
): ArticleForPrompt[] {
  return articles.map((a) => ({
    id: a.id,
    title: a.customTitle ?? a.title,
    sourceName: sourceNames.get(a.sourceId ?? "") ?? "Unknown",
    sourceUrl: a.sourceUrl,
    publishedAt: a.publishedAt?.toISOString() ?? null,
    categories: a.categories ?? [],
  }));
}

// ─── Main function ────────────────────────────────────────────────────────────

export async function runCollaborationAnalysis(
  beatMap: BeatMap,
  articles: Article[],
  sourceNames: Map<string, string> // sourceId → source name, for article serialization
): Promise<CollaborationResult> {
  const client = new Anthropic();

  // Serialize and inject
  const serialized = serializeArticles(articles, sourceNames);
  const prompt = COLLABORATION_PROMPT
    .replace("{{NEWSROOM_BEAT_MAP}}", JSON.stringify(beatMap, null, 2))
    .replace("{{ARTICLES_JSON}}", JSON.stringify(serialized, null, 2));

  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 4096,
    messages: [{ role: "user", content: prompt }],
  });

  // Extract text block
  const textBlock = response.content.find((b) => b.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("No text block in collaboration analysis response");
  }

  // Parse JSON — strip markdown fences if present
  const raw = textBlock.text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
  const parsed = JSON.parse(raw);

  // Validate shape loosely — opportunities array and summary string are required
  if (!Array.isArray(parsed.opportunities) || typeof parsed.summary !== "string") {
    throw new Error("Malformed collaboration analysis response");
  }

  return {
    opportunities: parsed.opportunities as CollaborationOpportunity[],
    summary: parsed.summary,
    generatedAt: new Date().toISOString(),
  };
}
