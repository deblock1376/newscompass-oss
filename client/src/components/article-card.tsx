import { type Article } from "@shared/schema";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Share2, Bookmark } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface ArticleCardProps {
  article: Article;
  onClick: () => void;
  isFeatured?: boolean;
  viewMode: "grid" | "list";
}

export default function ArticleCard({
  article,
  onClick,
  isFeatured = false,
  viewMode,
}: ArticleCardProps) {
  const formatDate = (date: Date | null) => {
    if (!date) return "Unknown date";
    return formatDistanceToNow(new Date(date), { addSuffix: true });
  };

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      "Environment": "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300",
      "Education": "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300",
      "Healthcare": "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300",
      "Social Justice": "bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300",
      "Poverty": "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
      "Food Security": "bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300",
      "Community": "bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300",
      "Extinction": "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300",
    };
    return colors[category] || "bg-gray-100 text-gray-700 dark:bg-gray-900 dark:text-gray-300";
  };

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (navigator.share) {
      navigator.share({
        title: article.title,
        text: article.summary || "",
        url: article.sourceUrl,
      });
    }
  };

  const handleBookmark = (e: React.MouseEvent) => {
    e.stopPropagation();
    // Implement bookmark functionality
    console.log("Bookmark article:", article.id);
  };

  if (isFeatured && viewMode === "grid") {
    return (
      <article
        className="md:col-span-2 article-card bg-card rounded-lg border border-border overflow-hidden cursor-pointer"
        onClick={onClick}
        data-testid="article-card-featured"
      >
        <div className="grid md:grid-cols-3 gap-0">
          {article.imageUrl && (
            <img
              src={article.imageUrl}
              alt={article.title}
              className="w-full h-48 md:h-full object-cover"
            />
          )}
          <div className="md:col-span-2 p-6">
            <div className="flex items-center space-x-2 mb-3">
              {(article.categories || []).map((category) => (
                <Badge
                  key={category}
                  variant="secondary"
                  className={`tag px-2 py-1 text-xs font-medium ${getCategoryColor(category)}`}
                >
                  {category}
                </Badge>
              ))}
            </div>
            <h2 className="text-xl font-bold text-foreground mb-3 line-clamp-2">
              {article.customTitle || article.title}
            </h2>
            <p className="text-muted-foreground mb-4 line-clamp-3">
              {article.summary}
            </p>
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center">
                  <i className="fas fa-newspaper text-primary text-xs"></i>
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {/* This would need to be populated with source name */}
                    Source
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(article.publishedAt)}
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-3 text-muted-foreground">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleShare}
                  data-testid="button-share-article"
                >
                  <Share2 className="h-3 w-3 mr-1" />
                  Share
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleBookmark}
                  data-testid="button-bookmark-article"
                >
                  <Bookmark className="h-3 w-3 mr-1" />
                  Save
                </Button>
              </div>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      className="article-card bg-card rounded-lg border border-border overflow-hidden cursor-pointer"
      onClick={onClick}
      data-testid="article-card-regular"
    >
      {article.imageUrl && (
        <img
          src={article.imageUrl}
          alt={article.title}
          className="w-full h-48 object-cover"
        />
      )}
      <div className="p-5">
        <div className="flex items-center space-x-2 mb-3">
          {(article.categories || []).map((category) => (
            <Badge
              key={category}
              variant="secondary"
              className={`tag px-2 py-1 text-xs font-medium ${getCategoryColor(category)}`}
            >
              {category}
            </Badge>
          ))}
        </div>
        <h3 className="text-lg font-semibold text-foreground mb-2 line-clamp-2">
          {article.customTitle || article.title}
        </h3>
        <p className="text-muted-foreground text-sm mb-4 line-clamp-2">
          {article.summary}
        </p>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="w-6 h-6 bg-primary/10 rounded-full flex items-center justify-center">
              <i className="fas fa-newspaper text-primary text-xs"></i>
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Source</p>
              <p className="text-xs text-muted-foreground">
                {formatDate(article.publishedAt)}
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-2 text-muted-foreground">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleShare}
              data-testid="button-share"
            >
              <Share2 className="h-3 w-3" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleBookmark}
              data-testid="button-bookmark"
            >
              <Bookmark className="h-3 w-3" />
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}
