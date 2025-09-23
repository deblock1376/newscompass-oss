import { type Article } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";
import { useSources } from "@/hooks/use-sources";

interface CuratedArticle extends Article {
  sourceName?: string;
  curationScore?: number;
  curationReasoning?: string;
  curationPriority?: 'high' | 'medium' | 'low';
}

interface ArticleGridProps {
  articles: CuratedArticle[];
  isLoading: boolean;
  viewMode: "grid" | "list";
  onArticleSelect: (article: Article) => void;
  featuredArticleId?: string | null;
}

export default function ArticleGrid({
  articles,
  isLoading,
  viewMode,
  onArticleSelect,
  featuredArticleId,
}: ArticleGridProps) {
  const { data: sources = [] } = useSources();
  
  const formatDate = (date: Date | null) => {
    if (!date) return "";
    return formatDistanceToNow(new Date(date), { addSuffix: true });
  };
  
  const getSourceName = (article: CuratedArticle) => {
    // Use the sourceName from curation if available, otherwise fall back to lookup
    if (article.sourceName) return article.sourceName;
    if (!article.sourceId) return "Unknown Source";
    const source = sources.find(s => s.id === article.sourceId);
    return source?.name || "Unknown Source";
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

  if (articles.length === 0) {
    return (
      <div className="text-center py-8" data-testid="article-grid-empty">
        <p className="text-muted-foreground text-sm">
          No articles found. Try adjusting your search terms.
        </p>
      </div>
    );
  }

  // Get the featured article (by ID if specified, otherwise first one) and remaining articles
  const featuredArticle = featuredArticleId 
    ? articles.find(article => article.id === featuredArticleId) || articles[0]
    : articles[0];
  
  const remainingArticles = articles.filter(article => article.id !== featuredArticle?.id);
  
  // Split remaining articles into columns for better layout
  const splitIntoColumns = (articles: CuratedArticle[], columnCount: number) => {
    const columns: CuratedArticle[][] = Array(columnCount).fill(null).map(() => []);
    articles.forEach((article, index) => {
      columns[index % columnCount].push(article);
    });
    return columns;
  };

  const columns = splitIntoColumns(remainingArticles, 3);

  return (
    <div data-testid="article-grid">
      {/* Large Featured Headline */}
      <div className="mb-8 pb-6 border-b-2 border-border">
        <a 
          href={featuredArticle.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-2xl md:text-3xl lg:text-4xl font-bold text-foreground hover:text-primary cursor-pointer leading-tight mb-3 block break-words hyphens-auto"
          style={{ fontSize: 'clamp(1.75rem, 4vw, 2.5rem)' }}
          data-testid={`featured-headline-${featuredArticle.id}`}
        >
          {featuredArticle.title}
        </a>
        {featuredArticle.summary && (
          <p className="text-lg text-muted-foreground leading-relaxed mb-3">
            {featuredArticle.summary}
          </p>
        )}
        <div className="flex items-center space-x-4 text-sm text-muted-foreground">
          <span className="font-medium">{getSourceName(featuredArticle)}</span>
          <span>•</span>
          <span>{formatDate(featuredArticle.publishedAt)}</span>
          {featuredArticle.categories && featuredArticle.categories.length > 0 && (
            <>
              <span>•</span>
              <span>{featuredArticle.categories[0]}</span>
            </>
          )}
          {featuredArticle.curationPriority === 'high' && (
            <>
              <span>•</span>
              <span className="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300 px-2 py-1 rounded text-xs font-medium">
                HIGH PRIORITY
              </span>
            </>
          )}
        </div>
      </div>
      
      {/* Three Column Layout for Remaining Articles */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {columns.map((columnArticles, columnIndex) => (
          <div key={columnIndex} className="space-y-4">
            {columnArticles.map((article) => (
              <div key={article.id} className="border-b border-border pb-3 mb-3 last:border-b-0">
                <a 
                  href={article.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium text-foreground hover:text-primary cursor-pointer leading-tight mb-1 block break-words hyphens-auto"
                  data-testid={`article-headline-${article.id}`}
                >
                  {article.title}
                </a>
                {article.summary && (
                  <p className="text-xs text-muted-foreground leading-relaxed mb-1 line-clamp-2">
                    {article.summary}
                  </p>
                )}
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <div className="flex items-center space-x-2">
                    <span className="font-medium">{getSourceName(article)}</span>
                    {article.curationPriority === 'high' && (
                      <span className="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300 px-1 py-0.5 rounded text-xs font-medium">
                        HIGH
                      </span>
                    )}
                  </div>
                  <div className="flex items-center space-x-2">
                    <span>{formatDate(article.publishedAt)}</span>
                    {article.categories && article.categories.length > 0 && (
                      <>
                        <span>•</span>
                        <span>{article.categories[0]}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
