import { useQuery } from "@tanstack/react-query";
import { useParams, Link } from "wouter";
import { ArrowLeft, User, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { type Author, type Article } from "@shared/schema";
import { Helmet } from "react-helmet-async";
import ArticleGrid from "@/components/article-grid";
import ChatWidget from "@/components/chat-widget";
import { useState } from "react";

const CATEGORY_COLORS: Record<string, string> = {
  "Environment": "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  "Climate": "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  "Wildlife": "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  "Policy": "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  "Water": "bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200",
  "Energy": "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  "Conservation": "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
  "Health": "bg-pink-100 text-pink-800 dark:bg-pink-900 dark:text-pink-200",
  "Extinction": "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
};

function getCategoryColor(category: string): string {
  return CATEGORY_COLORS[category] || "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200";
}

export default function AuthorPage() {
  const { slug } = useParams<{ slug: string }>();
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);

  const { data: author, isLoading: authorLoading, error: authorError } = useQuery<Author>({
    queryKey: ["/api/authors/slug", slug],
    queryFn: async () => {
      const response = await fetch(`/api/authors/slug/${slug}`);
      if (!response.ok) throw new Error("Author not found");
      return response.json();
    },
    enabled: !!slug,
  });

  const { data: articles = [], isLoading: articlesLoading } = useQuery<Article[]>({
    queryKey: ["/api/authors", author?.id, "articles"],
    queryFn: async () => {
      const response = await fetch(`/api/authors/${author?.id}/articles`);
      if (!response.ok) throw new Error("Failed to fetch articles");
      return response.json();
    },
    enabled: !!author?.id,
  });

  if (!slug) {
    return <div className="min-h-screen bg-background flex items-center justify-center">Invalid author</div>;
  }

  if (authorError) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">Author Not Found</h1>
          <Link href="/">
            <Button data-testid="button-return-home">Return Home</Button>
          </Link>
        </div>
      </div>
    );
  }

  const isLoading = authorLoading || articlesLoading;

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>{author?.name || "Author"} - NewsCompass</title>
        <meta name="description" content={`Articles by ${author?.name}. Environmental journalism from nonprofit newsrooms.`} />
      </Helmet>

      <div className="border-b bg-card">
        <div className="max-w-6xl mx-auto p-4">
          <Link href="/">
            <Button variant="ghost" size="sm" className="mb-4" data-testid="button-back-home">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Home
            </Button>
          </Link>
          
          <div className="flex items-start gap-4">
            <div className="flex-shrink-0 w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
              <User className="h-8 w-8 text-primary" />
            </div>
            <div className="flex-1">
              <h1 className="text-3xl font-bold mb-2" data-testid="text-author-name">
                {author?.name || "Loading..."}
              </h1>
              
              {author?.articleCount !== undefined && (
                <p className="text-muted-foreground mb-3" data-testid="text-article-count">
                  {author.articleCount} {author.articleCount === 1 ? "article" : "articles"}
                </p>
              )}
              
              {author?.categories && author.categories.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-2">
                  <Tag className="h-4 w-4 text-muted-foreground" />
                  {author.categories.map((category) => (
                    <Link key={category} href={`/category/${encodeURIComponent(category)}`}>
                      <Badge 
                        className={`cursor-pointer hover:opacity-80 ${getCategoryColor(category)}`}
                        data-testid={`badge-category-${category}`}
                      >
                        {category}
                      </Badge>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto p-4">
        <div className="mb-4">
          <h2 className="text-xl font-semibold mb-2" data-testid="text-articles-heading">
            Articles by {author?.name}
          </h2>
        </div>

        <ArticleGrid
          articles={articles}
          isLoading={isLoading}
          viewMode="grid"
          onArticleSelect={setSelectedArticle}
        />

        {!isLoading && articles.length === 0 && (
          <div className="text-center py-12">
            <p className="text-muted-foreground">No articles found for this author.</p>
          </div>
        )}
      </div>
      
      <ChatWidget />
    </div>
  );
}
