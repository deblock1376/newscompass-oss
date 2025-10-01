import { Plus, Bell, Menu, Settings, Leaf, Clock } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";
import { type Article } from "@shared/schema";

interface HeaderProps {
  onOpenSourceManager: () => void;
  'data-testid'?: string;
}

export default function Header({ onOpenSourceManager }: HeaderProps) {
  const isMobile = useIsMobile();
  const { toast } = useToast();

  // Get most recent article to show last update time
  const { data: articles } = useQuery<Article[]>({
    queryKey: ["/api/articles"],
  });

  const scrapeMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/scrape"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/articles"] });
      toast({
        title: "Success",
        description: "Articles scraped successfully from all sources",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to scrape articles",
        variant: "destructive",
      });
    },
  });

  const handleScrapeClick = () => {
    scrapeMutation.mutate();
  };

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
                className="hidden sm:flex items-center space-x-2 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                data-testid="button-summary"
              >
                <Bell className="h-4 w-4" />
                <span>AI Analysis</span>
              </Button>
            </Link>
            
            {lastUpdated && (
              <div className="hidden lg:flex items-center gap-1.5 text-xs text-muted-foreground" data-testid="text-last-updated">
                <Clock className="h-3.5 w-3.5" />
                <span>Updated {formatDistanceToNow(lastUpdated, { addSuffix: true })}</span>
              </div>
            )}
            
            <Button
              variant="outline"
              size="sm"
              className="hidden sm:flex items-center space-x-2 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              onClick={handleScrapeClick}
              disabled={scrapeMutation.isPending}
              data-testid="button-scrape"
            >
              <i className="fas fa-sync-alt text-sm"></i>
              <span>{scrapeMutation.isPending ? "Gathering..." : "Gather News"}</span>
            </Button>

            <Button
              variant="ghost"
              size="icon"
              data-testid="button-notifications"
            >
              <Bell className="h-4 w-4" />
            </Button>

            {isMobile && (
              <Button
                variant="ghost"
                size="icon"
                data-testid="button-mobile-menu"
              >
                <Menu className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </nav>

    </header>
  );
}
