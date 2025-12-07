import { type Article, type Author } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";
import { useSources } from "@/hooks/use-sources";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";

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

const getCategoryClass = (category: string): string => {
  const normalized = category.toLowerCase();
  if (normalized.includes('environment') || normalized.includes('conservation')) {
    return 'category-environment';
  }
  if (normalized.includes('climate') || normalized.includes('weather')) {
    return 'category-climate';
  }
  if (normalized.includes('wildlife') || normalized.includes('animal') || normalized.includes('species')) {
    return 'category-wildlife';
  }
  if (normalized.includes('policy') || normalized.includes('government') || normalized.includes('regulation')) {
    return 'category-policy';
  }
  return 'category-default';
};

export default function ArticleGrid({
  articles,
  isLoading,
  viewMode,
  onArticleSelect,
  featuredArticleId,
}: ArticleGridProps) {
  const { data: sources = [] } = useSources();
  const { data: authors = [] } = useQuery<Author[]>({
    queryKey: ["/api/authors"],
  });
  
  const formatDate = (date: Date | null) => {
    if (!date) return "";
    return formatDistanceToNow(new Date(date), { addSuffix: true });
  };
  
  const getSourceName = (article: CuratedArticle) => {
    if (article.sourceName) return article.sourceName;
    if (!article.sourceId) return "Unknown Source";
    const source = sources.find(s => s.id === article.sourceId);
    return source?.name || "Unknown Source";
  };

  const getAuthor = (article: CuratedArticle) => {
    if (!article.authorId) return null;
    return authors.find(a => a.id === article.authorId) || null;
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8" data-testid="article-grid-loading">
        {[...Array(9)].map((_, i) => (
          <div key={i} className="news-card animate-pulse">
            <div className="h-[220px] bg-muted"></div>
            <div className="p-5">
              <div className="h-3 bg-muted rounded w-16 mb-3"></div>
              <div className="h-5 bg-muted rounded w-full mb-2"></div>
              <div className="h-5 bg-muted rounded w-3/4 mb-4"></div>
              <div className="h-3 bg-muted rounded w-1/2"></div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (articles.length === 0) {
    return (
      <div className="text-center py-16" data-testid="article-grid-empty">
        <p className="text-muted-foreground text-lg">
          No articles found. Try adjusting your filters or search terms.
        </p>
      </div>
    );
  }

  const featuredArticle = featuredArticleId 
    ? articles.find(article => article.id === featuredArticleId) || articles[0]
    : articles[0];
  
  const remainingArticles = articles.filter(article => article.id !== featuredArticle?.id);

  // List view rendering
  if (viewMode === "list") {
    return (
      <div data-testid="article-grid">
        <div className="space-y-4">
          {articles.map((article, index) => (
            <article 
              key={article.id}
              className="border border-gray-200 dark:border-gray-700 rounded-lg p-5 hover:border-green-500 dark:hover:border-green-400 transition-colors cursor-pointer"
              onClick={() => onArticleSelect(article)}
              data-testid={`article-list-item-${article.id}`}
            >
              <div className="flex gap-5 items-start">
                {article.imageUrl && (
                  <div className="flex-shrink-0 w-24 h-24">
                    <img 
                      src={article.imageUrl}
                      alt={article.title}
                      className="w-full h-full object-cover rounded"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  {article.categories && article.categories.length > 0 && (
                    <span className={`category-tag ${getCategoryClass(article.categories[0])} mb-2 inline-block`}>
                      {article.categories[0]}
                    </span>
                  )}
                  <a 
                    href={article.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="block text-lg font-semibold mb-2 text-foreground hover:text-green-600 dark:hover:text-green-400 break-words"
                    data-testid={`article-headline-${article.id}`}
                  >
                    {article.customTitle || article.title}
                  </a>
                  <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                    {article.summary || article.content?.substring(0, 150)}
                  </p>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{getSourceName(article)}</span>
                      {(() => {
                        const author = getAuthor(article);
                        if (author) {
                          return (
                            <>
                              <span>•</span>
                              <Link 
                                href={`/author/${author.slug}`}
                                onClick={(e) => e.stopPropagation()}
                                className="hover:text-green-600 dark:hover:text-green-400"
                                data-testid={`author-link-${author.slug}`}
                              >
                                {author.name}
                              </Link>
                            </>
                          );
                        } else if (article.authorName) {
                          return (
                            <>
                              <span>•</span>
                              <span>{article.authorName}</span>
                            </>
                          );
                        }
                        return null;
                      })()}
                    </div>
                    <span>{formatDate(article.publishedAt)}</span>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    );
  }

  // Grid view rendering (original)
  return (
    <div data-testid="article-grid">
      {/* Hero Section with Featured Article */}
      <div className="relative mb-16 rounded-xl overflow-hidden" data-testid="hero-section">
        {featuredArticle.imageUrl ? (
          <div className="relative aspect-[4/3] sm:aspect-[16/9] min-h-[280px] sm:min-h-0 sm:max-h-[500px]">
            <img 
              src={featuredArticle.imageUrl}
              alt={featuredArticle.title}
              className="w-full h-full object-cover"
              onError={(e) => {
                e.currentTarget.src = 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=1200&h=675&fit=crop';
              }}
            />
            <div className="absolute inset-0 hero-gradient"></div>
            <div className="absolute bottom-0 left-0 right-0 p-6 md:p-10">
              {featuredArticle.categories && featuredArticle.categories.length > 0 && (
                <span className={`category-tag ${getCategoryClass(featuredArticle.categories[0])} mb-4`}>
                  {featuredArticle.categories[0]}
                </span>
              )}
              <a 
                href={featuredArticle.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hero-headline block hover:underline decoration-2 cursor-pointer mb-4"
                data-testid={`featured-headline-${featuredArticle.id}`}
              >
                {featuredArticle.title}
              </a>
              <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-white/90 text-sm">
                <span className="font-semibold">{getSourceName(featuredArticle)}</span>
                {(() => {
                  const author = getAuthor(featuredArticle);
                  if (author) {
                    return (
                      <>
                        <span>•</span>
                        <Link 
                          href={`/author/${author.slug}`}
                          className="hover:text-green-300"
                          data-testid={`featured-author-link-${author.slug}`}
                        >
                          By {author.name}
                        </Link>
                      </>
                    );
                  } else if (featuredArticle.authorName) {
                    return (
                      <>
                        <span>•</span>
                        <span>By {featuredArticle.authorName}</span>
                      </>
                    );
                  }
                  return null;
                })()}
                <span>•</span>
                <span>{formatDate(featuredArticle.publishedAt)}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-gradient-to-br from-green-600 to-emerald-800 p-6 md:p-10">
            {featuredArticle.categories && featuredArticle.categories.length > 0 && (
              <span className={`category-tag ${getCategoryClass(featuredArticle.categories[0])} mb-4`}>
                {featuredArticle.categories[0]}
              </span>
            )}
            <a 
              href={featuredArticle.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hero-headline block hover:underline decoration-2 cursor-pointer mb-4"
              data-testid={`featured-headline-${featuredArticle.id}`}
            >
              {featuredArticle.title}
            </a>
            <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-white/90 text-sm">
              <span className="font-semibold">{getSourceName(featuredArticle)}</span>
              {(() => {
                const author = getAuthor(featuredArticle);
                if (author) {
                  return (
                    <>
                      <span>•</span>
                      <Link 
                        href={`/author/${author.slug}`}
                        className="hover:text-green-300"
                        data-testid={`featured-author-link-${author.slug}`}
                      >
                        By {author.name}
                      </Link>
                    </>
                  );
                } else if (featuredArticle.authorName) {
                  return (
                    <>
                      <span>•</span>
                      <span>By {featuredArticle.authorName}</span>
                    </>
                  );
                }
                return null;
              })()}
              <span>•</span>
              <span>{formatDate(featuredArticle.publishedAt)}</span>
            </div>
          </div>
        )}
      </div>
      
      {/* 3-Column Card Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {remainingArticles.map((article) => (
          <article 
            key={article.id} 
            className="news-card"
            data-testid={`article-card-${article.id}`}
          >
            {article.imageUrl ? (
              <div className="relative h-[220px] overflow-hidden">
                <img 
                  src={article.imageUrl}
                  alt={article.title}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.parentElement!.style.display = 'none';
                  }}
                />
              </div>
            ) : (
              <div className="h-[220px] bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-800 dark:to-gray-900 flex items-center justify-center">
                <svg className="w-16 h-16 text-gray-300 dark:text-gray-600" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
            )}
            <div className="p-5">
              {article.categories && article.categories.length > 0 && (
                <span className={`category-tag ${getCategoryClass(article.categories[0])} mb-3`}>
                  {article.categories[0]}
                </span>
              )}
              <a 
                href={article.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="card-headline block mb-3"
                data-testid={`article-headline-${article.id}`}
              >
                {article.customTitle || article.title}
              </a>
              <div className="meta-text space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{getSourceName(article)}</span>
                  <span>{formatDate(article.publishedAt)}</span>
                </div>
                {(() => {
                  const author = getAuthor(article);
                  if (author) {
                    return (
                      <Link 
                        href={`/author/${author.slug}`}
                        className="block text-xs hover:text-green-600 dark:hover:text-green-400"
                        data-testid={`author-link-${author.slug}`}
                      >
                        By {author.name}
                      </Link>
                    );
                  } else if (article.authorName) {
                    return (
                      <span className="block text-xs">By {article.authorName}</span>
                    );
                  }
                  return null;
                })()}
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
