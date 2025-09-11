import ArticleCard from "./article-card";
import { type Article } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";

interface ArticleGridProps {
  articles: Article[];
  isLoading: boolean;
  viewMode: "grid" | "list";
  onArticleSelect: (article: Article) => void;
}

export default function ArticleGrid({
  articles,
  isLoading,
  viewMode,
  onArticleSelect,
}: ArticleGridProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6" data-testid="article-grid-loading">
        {[...Array(6)].map((_, i) => (
          <div
            key={i}
            className="bg-card rounded-lg border border-border overflow-hidden animate-pulse"
          >
            <div className="w-full h-48 bg-muted"></div>
            <div className="p-5 space-y-3">
              <div className="flex space-x-2">
                <div className="h-5 bg-muted rounded-full w-16"></div>
                <div className="h-5 bg-muted rounded-full w-20"></div>
              </div>
              <div className="h-6 bg-muted rounded w-3/4"></div>
              <div className="h-4 bg-muted rounded w-full"></div>
              <div className="h-4 bg-muted rounded w-2/3"></div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (articles.length === 0) {
    return (
      <div className="text-center py-12" data-testid="article-grid-empty">
        <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
          <i className="fas fa-newspaper text-muted-foreground text-xl"></i>
        </div>
        <h3 className="text-lg font-semibold text-foreground mb-2">No articles found</h3>
        <p className="text-muted-foreground">
          Try adjusting your filters or search terms to find more articles.
        </p>
      </div>
    );
  }

  const handleLoadMore = () => {
    // This would typically trigger loading more articles
    console.log("Load more articles");
  };

  return (
    <div data-testid="article-grid">
      <div className={viewMode === "grid" ? "grid grid-cols-1 md:grid-cols-2 gap-6" : "space-y-4"}>
        {articles.map((article, index) => (
          <ArticleCard
            key={article.id}
            article={article}
            onClick={() => onArticleSelect(article)}
            isFeatured={index === 0 && viewMode === "grid"}
            viewMode={viewMode}
            data-testid={`article-card-${article.id}`}
          />
        ))}
      </div>

      {/* Load More */}
      <div className="text-center mt-8">
        <Button
          onClick={handleLoadMore}
          className="px-6 py-3"
          data-testid="button-load-more"
        >
          <RefreshCw className="mr-2 h-4 w-4" />
          Load More Articles
        </Button>
      </div>
    </div>
  );
}
