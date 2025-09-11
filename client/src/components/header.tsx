import { useState, useCallback } from "react";
import { Search, Plus, Bell, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useIsMobile } from "@/hooks/use-mobile";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface HeaderProps {
  onSearch: (query: string) => void;
  onOpenSourceManager: () => void;
}

export default function Header({ onSearch, onOpenSourceManager }: HeaderProps) {
  const [searchQuery, setSearchQuery] = useState("");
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

  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value;
    setSearchQuery(query);
    onSearch(query);
  }, [onSearch]);

  const handleScrapeClick = () => {
    scrapeMutation.mutate();
  };

  return (
    <header className="sticky top-0 z-50 glass-effect border-b border-border" data-testid="header">
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo and Brand */}
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <i className="fas fa-newspaper text-primary-foreground text-sm"></i>
              </div>
              <div>
                <h1 className="font-bold text-xl text-foreground" data-testid="text-app-title">
                  Nonprofit News Hub
                </h1>
                <p className="text-xs text-muted-foreground hidden sm:block" data-testid="text-app-subtitle">
                  Curated nonprofit journalism
                </p>
              </div>
            </div>
          </div>

          {/* Search Bar */}
          <div className="flex-1 max-w-2xl mx-8 hidden md:block">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-muted-foreground" />
              </div>
              <Input
                type="text"
                placeholder="Search articles, topics, or sources..."
                className="w-full pl-10"
                value={searchQuery}
                onChange={handleSearchChange}
                data-testid="input-search"
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center space-x-4">
            <Button
              className="hidden sm:flex items-center space-x-2"
              onClick={onOpenSourceManager}
              data-testid="button-add-source"
            >
              <Plus className="h-4 w-4" />
              <span>Add Source</span>
            </Button>
            
            <Button
              variant="outline"
              size="sm"
              className="hidden sm:flex items-center space-x-2"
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

      {/* Mobile Search */}
      {isMobile && (
        <div className="md:hidden px-4 pb-4">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-4 w-4 text-muted-foreground" />
            </div>
            <Input
              type="text"
              placeholder="Search articles..."
              className="w-full pl-10"
              value={searchQuery}
              onChange={handleSearchChange}
              data-testid="input-mobile-search"
            />
          </div>
        </div>
      )}
    </header>
  );
}
