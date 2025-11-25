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

  const columns = splitIntoColumns(remainingArticles, 2);

  return (
    <div data-testid="article-grid">
      {/* Large Featured Headline */}
      <div className="mb-10 pb-8 border-b-2 leaf-divider">
        {featuredArticle.showImage && featuredArticle.imageUrl && (
          <div className="mb-5">
            <img 
              src={featuredArticle.imageUrl}
              alt={featuredArticle.title}
              className="w-full max-h-96 object-cover rounded-lg"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          </div>
        )}
        <a 
          href={featuredArticle.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-2xl md:text-3xl lg:text-4xl font-bold tracking-tight text-foreground hover:text-primary hover:underline decoration-2 decoration-primary/30 cursor-pointer leading-snug mb-4 block break-words hyphens-auto transition-colors duration-200"
          style={{ fontSize: 'clamp(1.75rem, 4vw, 2.5rem)' }}
          data-testid={`featured-headline-${featuredArticle.id}`}
        >
          {featuredArticle.title}
        </a>
        <div className="flex items-center space-x-4 text-sm text-muted-foreground mt-3">
          <span className="font-semibold text-foreground/80">{getSourceName(featuredArticle)}</span>
          <span>•</span>
          <span>{formatDate(featuredArticle.publishedAt)}</span>
          {featuredArticle.categories && featuredArticle.categories.length > 0 && (
            <>
              <span>•</span>
              <span className="eco-badge">{featuredArticle.categories[0]}</span>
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
      
      {/* Two Column Layout for Remaining Articles - more breathing room */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1">
        {columns.map((columnArticles, columnIndex) => (
          <div key={columnIndex} className="space-y-1">
            {columnArticles.map((article) => (
              <div key={article.id} className="border-b border-border/60 pb-5 mb-5 last:border-b-0 transition-transform duration-150 hover:-translate-y-0.5 group">
                {article.showImage && article.imageUrl && (
                  <div className="mb-3">
                    <img 
                      src={article.imageUrl}
                      alt={article.title}
                      className="w-full h-48 object-cover rounded"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  </div>
                )}
                <a 
                  href={article.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-base font-semibold text-foreground hover:text-primary hover:underline decoration-2 decoration-primary/30 cursor-pointer leading-relaxed mb-2 block break-words hyphens-auto transition-colors duration-200"
                  data-testid={`article-headline-${article.id}`}
                >
                  {article.title}
                </a>
                <div className="flex items-center justify-between text-sm text-muted-foreground mt-2">
                  <div className="flex items-center space-x-2">
                    <span className="font-medium text-foreground/70">{getSourceName(article)}</span>
                    {article.curationPriority === 'high' && (
                      <span className="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300 px-1.5 py-0.5 rounded text-xs font-medium">
                        HIGH
                      </span>
                    )}
                  </div>
                  <div className="flex items-center space-x-2">
                    <span>{formatDate(article.publishedAt)}</span>
                    {article.categories && article.categories.length > 0 && (
                      <>
                        <span>•</span>
                        <span className="eco-badge">{article.categories[0]}</span>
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