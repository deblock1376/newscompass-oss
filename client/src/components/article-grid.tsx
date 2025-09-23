import { type Article } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";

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
  const formatDate = (date: Date | null) => {
    if (!date) return "";
    return formatDistanceToNow(new Date(date), { addSuffix: true });
  };

  if (isLoading) {
    return (
      <div className="space-y-2" data-testid="article-grid-loading">
        {[...Array(12)].map((_, i) => (
          <div key={i} className="animate-pulse">
            <div className="h-4 bg-muted rounded w-3/4 mb-1"></div>
            <div className="h-3 bg-muted rounded w-1/2"></div>
          </div>
        ))}
      </div>
    );
  }

  if (articles.length === 0) {
    return (
      <div className="text-center py-8" data-testid="article-grid-empty">
        <p className="text-muted-foreground text-sm">
          No articles found. Try adjusting your filters or search terms.
        </p>
      </div>
    );
  }

  // Split articles into columns for better layout
  const splitIntoColumns = (articles: Article[], columnCount: number) => {
    const columns: Article[][] = Array(columnCount).fill(null).map(() => []);
    articles.forEach((article, index) => {
      columns[index % columnCount].push(article);
    });
    return columns;
  };

  const columns = splitIntoColumns(articles, 3);

  return (
    <div data-testid="article-grid">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {columns.map((columnArticles, columnIndex) => (
          <div key={columnIndex} className="space-y-4">
            {columnArticles.map((article) => (
              <div key={article.id} className="border-b border-border pb-3 mb-3 last:border-b-0">
                <h3 
                  className="text-sm font-medium text-foreground hover:text-primary cursor-pointer leading-tight mb-1"
                  onClick={() => onArticleSelect(article)}
                  data-testid={`article-headline-${article.id}`}
                >
                  {article.title}
                </h3>
                {article.summary && (
                  <p className="text-xs text-muted-foreground leading-relaxed mb-1 line-clamp-2">
                    {article.summary}
                  </p>
                )}
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{formatDate(article.publishedAt)}</span>
                  {article.categories && article.categories.length > 0 && (
                    <span className="text-xs">{article.categories[0]}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
