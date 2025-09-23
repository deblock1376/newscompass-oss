import { type Article } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";
import { useSources } from "@/hooks/use-sources";
import { useState } from "react";

// Image components with loading and error states
function FeaturedImage({ src, alt, className, ...props }: { src: string; alt: string; className?: string; [key: string]: any }) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div className={`${className} bg-muted flex items-center justify-center`}>
        <div className="text-muted-foreground text-sm">Image unavailable</div>
      </div>
    );
  }

  return (
    <>
      {isLoading && (
        <div className={`${className} bg-muted animate-pulse`} />
      )}
      <img
        src={src}
        alt={alt}
        className={`${className} ${isLoading ? 'opacity-0' : 'opacity-100'} transition-opacity duration-200`}
        loading="eager"
        onLoad={() => setIsLoading(false)}
        onError={() => {
          setIsLoading(false);
          setHasError(true);
        }}
        {...props}
      />
    </>
  );
}

function ThumbnailImage({ src, alt, className, ...props }: { src: string; alt: string; className?: string; [key: string]: any }) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div className={`${className} bg-muted flex items-center justify-center`}>
        <div className="text-muted-foreground text-xs">No image</div>
      </div>
    );
  }

  return (
    <>
      {isLoading && (
        <div className={`${className} bg-muted animate-pulse`} />
      )}
      <img
        src={src}
        alt={alt}
        className={`${className} ${isLoading ? 'opacity-0' : 'opacity-100'} transition-opacity duration-200`}
        loading="lazy"
        onLoad={() => setIsLoading(false)}
        onError={() => {
          setIsLoading(false);
          setHasError(true);
        }}
        {...props}
      />
    </>
  );
}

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

  const columns = splitIntoColumns(remainingArticles, 3);

  return (
    <div data-testid="article-grid">
      {/* Large Featured Headline */}
      <div className="mb-8 pb-6 border-b-2 leaf-divider">
        {featuredArticle.imageUrl && (
          <div className="mb-6 relative overflow-hidden rounded-lg bg-muted">
            <div className="aspect-[16/9] relative">
              <FeaturedImage 
                src={featuredArticle.imageUrl} 
                alt={featuredArticle.title}
                className="w-full h-full object-cover"
                data-testid={`img-featured-${featuredArticle.id}`}
              />
            </div>
          </div>
        )}
        <button 
          onClick={() => onArticleSelect(featuredArticle)}
          className="text-2xl md:text-3xl lg:text-4xl font-bold tracking-tight text-foreground hover:text-primary hover:underline decoration-2 decoration-primary/30 cursor-pointer leading-tight mb-3 block break-words hyphens-auto transition-colors duration-200 text-left w-full border-none bg-transparent p-0"
          style={{ fontSize: 'clamp(1.75rem, 4vw, 2.5rem)' }}
          data-testid={`featured-headline-${featuredArticle.id}`}
        >
          {featuredArticle.title}
        </button>
        <div className="flex items-center space-x-4 text-sm text-muted-foreground">
          <span className="font-medium">{getSourceName(featuredArticle)}</span>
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
      
      {/* Three Column Layout for Remaining Articles */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {columns.map((columnArticles, columnIndex) => (
          <div key={columnIndex} className="space-y-4">
            {columnArticles.map((article) => (
              <div key={article.id} className="border-b border-border pb-3 mb-3 last:border-b-0 transition-transform duration-150 hover:-translate-y-0.5 group">
                <div className="flex gap-3 mb-2">
                  {article.imageUrl && (
                    <div className="flex-shrink-0">
                      <div className="w-20 h-20 relative overflow-hidden rounded-md bg-muted">
                        <ThumbnailImage 
                          src={article.imageUrl} 
                          alt={article.title}
                          className="w-full h-full object-cover"
                          data-testid={`img-thumb-${article.id}`}
                        />
                      </div>
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <button 
                      onClick={() => onArticleSelect(article)}
                      className="text-sm font-medium text-foreground hover:text-primary hover:underline decoration-2 decoration-primary/30 cursor-pointer leading-tight mb-1 block break-words hyphens-auto transition-colors duration-200 text-left w-full border-none bg-transparent p-0"
                      data-testid={`article-headline-${article.id}`}
                    >
                      {article.title}
                    </button>
                    {article.summary && (
                      <p className="text-sm leading-relaxed text-muted-foreground mb-1 line-clamp-2">
                        {article.summary}
                      </p>
                    )}
                  </div>
                </div>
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