import { Bell, Leaf, Clock, ChevronDown, Users } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
    <header className="sticky top-0 z-50 glass-effect border-b border-gray-200 dark:border-gray-800" data-testid="header">
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center py-5">
          {/* Logo and Brand - 20% larger with vertical padding */}
          <div className="flex items-center space-x-4">
            <Link href="/" className="flex items-center space-x-3 group">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-green-600 to-emerald-500 text-white flex items-center justify-center shadow-md group-hover:shadow-lg transition-shadow">
                <Leaf className="h-5 w-5" />
              </div>
              <div>
                <h1 className="font-bold text-2xl text-foreground" data-testid="text-app-title">
                  News Compass
                </h1>
                <p className="text-sm text-muted-foreground hidden sm:block" data-testid="text-app-subtitle">
                  Navigating environmental news that matters
                </p>
              </div>
            </Link>
          </div>

          <div className="flex-1"></div>

          {/* Action Buttons */}
          <div className="flex items-center space-x-2 sm:space-x-4">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="flex items-center space-x-2"
                  data-testid="button-categories"
                >
                  <span className="hidden sm:inline">Categories</span>
                  <span className="sm:hidden">Topics</span>
                  <ChevronDown className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem asChild>
                  <Link href="/category/data-centers" className="w-full cursor-pointer" data-testid="link-category-data-centers">
                    <span className="mr-2">🖥️</span>
                    Data Centers
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/category/climate" className="w-full cursor-pointer" data-testid="link-category-climate">
                    <span className="mr-2">🌡️</span>
                    Climate
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/category/energy" className="w-full cursor-pointer" data-testid="link-category-energy">
                    <span className="mr-2">⚡</span>
                    Energy
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/category/water" className="w-full cursor-pointer" data-testid="link-category-water">
                    <span className="mr-2">💧</span>
                    Water
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/category/public-lands" className="w-full cursor-pointer" data-testid="link-category-public-lands">
                    <span className="mr-2">🏞️</span>
                    Public Lands
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/category/environment" className="w-full cursor-pointer" data-testid="link-category-environment">
                    <span className="mr-2">🌍</span>
                    Environment
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/category/wildlife" className="w-full cursor-pointer" data-testid="link-category-wildlife">
                    <span className="mr-2">🦁</span>
                    Wildlife
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Link href="/authors">
              <Button
                variant="outline"
                size="sm"
                className="flex items-center space-x-2 border-green-600 text-green-600 hover:bg-green-600 hover:text-white"
                data-testid="button-newsroom-matchmaker"
              >
                <Users className="h-4 w-4" />
                <span className="hidden sm:inline">Explore Collaborations</span>
                <span className="sm:hidden">Collabs</span>
              </Button>
            </Link>

            {lastUpdated && (
              <div className="hidden md:flex items-center gap-1.5 text-xs text-muted-foreground" data-testid="text-last-updated">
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
