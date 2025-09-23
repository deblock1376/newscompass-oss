import { useQuery } from "@tanstack/react-query";
import { type Article } from "@shared/schema";

interface UseArticlesOptions {
  search?: string;
  categories?: string[];
  sourceIds?: string[];
  limit?: number;
  offset?: number;
}

export function useArticles(options: UseArticlesOptions = {}) {
  const queryParams = new URLSearchParams();
  
  if (options.search) queryParams.append("search", options.search);
  if (options.categories?.length) queryParams.append("categories", options.categories.join(","));
  if (options.sourceIds?.length) queryParams.append("sourceIds", options.sourceIds.join(","));
  if (options.limit) queryParams.append("limit", options.limit.toString());
  if (options.offset) queryParams.append("offset", options.offset.toString());

  const queryString = queryParams.toString();
  const url = `/api/articles${queryString ? `?${queryString}` : ""}`;

  return useQuery<Article[]>({
    queryKey: ["/api/articles", options],
    queryFn: async () => {
      const response = await fetch(url, { credentials: "include" });
      if (!response.ok) {
        throw new Error(`${response.status}: ${response.statusText}`);
      }
      return response.json();
    },
  });
}

export function useArticle(id: string) {
  return useQuery<Article>({
    queryKey: ["/api/articles", id],
    queryFn: async () => {
      const response = await fetch(`/api/articles/${id}`, { credentials: "include" });
      if (!response.ok) {
        throw new Error(`${response.status}: ${response.statusText}`);
      }
      return response.json();
    },
  });
}

interface CuratedArticle extends Article {
  sourceName: string;
  curationScore: number;
  curationReasoning: string;
  curationPriority: 'high' | 'medium' | 'low';
}

interface CurationResponse {
  articles: CuratedArticle[];
  summary: string;
  featuredArticleId: string | null;
}

export function useCuratedArticles(options: UseArticlesOptions = {}) {
  const queryParams = new URLSearchParams();
  
  if (options.search) queryParams.append("search", options.search);
  if (options.categories?.length) queryParams.append("categories", options.categories.join(","));
  if (options.sourceIds?.length) queryParams.append("sourceIds", options.sourceIds.join(","));
  if (options.limit) queryParams.append("limit", options.limit.toString());
  if (options.offset) queryParams.append("offset", options.offset.toString());

  const queryString = queryParams.toString();
  const url = `/api/articles/curated${queryString ? `?${queryString}` : ""}`;

  return useQuery<CurationResponse>({
    queryKey: ["/api/articles/curated", options],
    queryFn: async () => {
      const response = await fetch(url, { credentials: "include" });
      if (!response.ok) {
        throw new Error(`${response.status}: ${response.statusText}`);
      }
      return response.json();
    },
  });
}
