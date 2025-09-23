import { type Article } from "@shared/schema";
import { Dialog, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Share2, Bookmark, ExternalLink, X } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useState } from "react";

// Enhanced image component for modal with loading states
function ModalImage({ src, alt, className, ...props }: { src: string; alt: string; className?: string; [key: string]: any }) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div className="w-full bg-muted rounded-lg flex items-center justify-center py-12">
        <div className="text-center text-muted-foreground">
          <div className="text-sm">Image could not be loaded</div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-lg bg-muted">
      {isLoading && (
        <div className="absolute inset-0 bg-muted animate-pulse" />
      )}
      <img
        src={src}
        alt={alt}
        className={`${className} ${isLoading ? 'opacity-0' : 'opacity-100'} transition-opacity duration-300`}
        loading="eager"
        onLoad={() => setIsLoading(false)}
        onError={() => {
          setIsLoading(false);
          setHasError(true);
        }}
        {...props}
      />
    </div>
  );
}

interface ArticleModalProps {
  article: Article;
  isOpen: boolean;
  onClose: () => void;
}

export default function ArticleModal({ article, isOpen, onClose }: ArticleModalProps) {
  const formatDate = (date: Date | null) => {
    if (!date) return "Unknown date";
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const getReadingTime = (content: string | null) => {
    if (!content) return "Unknown";
    const words = content.split(" ").length;
    const minutes = Math.ceil(words / 200);
    return `${minutes} min read`;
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
    };
    return colors[category] || "bg-gray-100 text-gray-700 dark:bg-gray-900 dark:text-gray-300";
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: article.title,
        text: article.summary || "",
        url: article.sourceUrl,
      });
    }
  };

  const handleBookmark = () => {
    // Implement bookmark functionality
    console.log("Bookmark article:", article.id);
  };

  const handleOpenOriginal = () => {
    window.open(article.sourceUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden p-0" data-testid="article-modal">
        <DialogHeader className="flex flex-row items-center justify-between p-6 border-b border-border">
          <div className="flex items-center space-x-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              data-testid="button-back"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h2 className="font-semibold text-foreground">Article Details</h2>
              <p className="text-sm text-muted-foreground">Full article view</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleShare}
              data-testid="button-share-modal"
            >
              <Share2 className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleBookmark}
              data-testid="button-bookmark-modal"
            >
              <Bookmark className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              data-testid="button-close"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DialogHeader>
        
        <div className="overflow-y-auto max-h-[calc(90vh-80px)]">
          <div className="p-6">
            <div className="prose max-w-none">
              <div className="flex flex-wrap gap-2 mb-4">
                {(article.categories || []).map((category) => (
                  <Badge
                    key={category}
                    variant="secondary"
                    className={`text-xs font-medium ${getCategoryColor(category)}`}
                  >
                    {category}
                  </Badge>
                ))}
              </div>
              
              <h1 className="text-3xl font-bold text-foreground mb-4" data-testid="text-article-title">
                {article.title}
              </h1>
              
              <div className="flex items-center space-x-4 mb-6 text-sm text-muted-foreground">
                <span data-testid="text-source-name">Source</span>
                <span>•</span>
                <span data-testid="text-publish-date">{formatDate(article.publishedAt)}</span>
                <span>•</span>
                <span data-testid="text-read-time">{getReadingTime(article.content)}</span>
              </div>
              
              {article.imageUrl && (
                <div className="mb-6">
                  <div className="aspect-[16/9] w-full">
                    <ModalImage
                      src={article.imageUrl}
                      alt={article.title}
                      className="w-full h-full object-cover"
                      data-testid="img-article"
                    />
                  </div>
                </div>
              )}
              
              <div className="text-foreground leading-relaxed space-y-4" data-testid="text-article-content">
                {article.summary && (
                  <p className="text-lg text-muted-foreground font-medium mb-6 leading-relaxed">
                    {article.summary}
                  </p>
                )}
                
                {article.content && (
                  <div className="space-y-4">
                    {article.content.split('\n').map((paragraph, index) => (
                      <p key={index}>{paragraph}</p>
                    ))}
                  </div>
                )}
              </div>
              
              <div className="mt-8 p-4 bg-accent rounded-lg">
                <h3 className="font-semibold text-foreground mb-2">Read Full Article</h3>
                <p className="text-sm text-muted-foreground mb-3">
                  Continue reading on the original source
                </p>
                <Button
                  variant="outline"
                  onClick={handleOpenOriginal}
                  className="inline-flex items-center space-x-2"
                  data-testid="button-view-original"
                >
                  <span>View Original Article</span>
                  <ExternalLink className="h-3 w-3" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
