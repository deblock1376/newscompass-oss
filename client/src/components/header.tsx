import { Plus, Bell, Menu, Settings, Leaf } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface HeaderProps {
  onOpenSourceManager: () => void;
  'data-testid'?: string;
}

export default function Header({ onOpenSourceManager }: HeaderProps) {
  const isMobile = useIsMobile();
  const { toast } = useToast();

  const scrapeMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/scrape"),
    onSuccess: () => {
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
            <Link href="/admin">
              <Button
                variant="outline"
                size="sm"
                className="hidden sm:flex items-center space-x-2 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                data-testid="button-admin"
              >
                <Settings className="h-4 w-4" />
                <span>Admin</span>
              </Button>
            </Link>
            
            <Button
              className="hidden sm:flex items-center space-x-2 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              onClick={onOpenSourceManager}
              data-testid="button-add-source"
            >
              <Plus className="h-4 w-4" />
              <span>Add Source</span>
            </Button>
            
            <Button
              variant="outline"
              size="sm"
              className="hidden sm:flex items-center space-x-2 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              onClick={handleScrapeClick}
              disabled={scrapeMutation.isPending}
              data-testid="button-scrape"
            >
              <i className="fas fa-sync-alt text-sm"></i>
              <span>{scrapeMutation.isPending ? "Scraping..." : "Scrape Now"}</span>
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
