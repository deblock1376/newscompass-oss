import { Bell, Leaf, Clock } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { type Article } from "@shared/schema";

interface HeaderProps {
  onOpenSourceManager: () => void;
  'data-testid'?: string;
}

export default function Header({ onOpenSourceManager }: HeaderProps) {
  const isMobile = useIsMobile();

  // Get most recent article to show last update time
  const { data: articles } = useQuery<Article[]>({
    queryKey: ["/api/articles"],
  });

  // Find the most recently scraped article
  const lastUpdated = articles?.reduce((latest, article) => {
    const articleDate = article.scrapedAt ? new Date(article.scrapedAt) : null;
    if (!articleDate) return latest;
    if (!latest) return articleDate;
    return articleDate > latest ? articleDate : latest;
  }, null as Date | null);

  return (
    <header className="sticky top-0 z-50 glass-effect eco-bg border-b-2 border-border" data-testid="header">
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo and Brand */}
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-green-600 to-emerald-500 text-white flex items-center justify-center shadow-md">
                <Leaf className="h-4 w-4" />
              </div>
              <div>
                <h1 className="font-bold text-xl text-foreground" data-testid="text-app-title">
                  News Compass
                </h1>
                <p className="text-xs text-muted-foreground hidden sm:block" data-testid="text-app-subtitle">
                  Navigate nonprofit news that matters
                </p>
              </div>
            </div>
          </div>

          <div className="flex-1"></div>

          {/* Action Buttons */}
          <div className="flex items-center space-x-4">
            <Link href="/summary">
              <Button
                variant="outline"
                size="sm"
                className="flex items-center space-x-2 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                aria-label="AI Analysis"
                data-testid="button-summary"
              >
                <Bell className="h-4 w-4" />
                <span className="hidden sm:inline">AI Analysis</span>
              </Button>
            </Link>
            
            {lastUpdated && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground" data-testid="text-last-updated">
                <Clock className="h-3.5 w-3.5" />
                <span>Updated {formatDistanceToNow(lastUpdated, { addSuffix: true })}</span>
              </div>
            )}
          </div>
        </div>
      </nav>

    </header>
  );
}
