import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "wouter";
import { ArrowLeft, User, FileText, Tag, Filter, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { type Author, type Section, type Source } from "@shared/schema";
import { Helmet } from "react-helmet-async";
import ChatWidget from "@/components/chat-widget";
import { useState, useMemo } from "react";

const CATEGORY_COLORS: Record<string, string> = {
  "Environment": "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  "Climate": "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  "Wildlife": "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  "Policy": "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  "Water": "bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200",
  "Energy": "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  "Conservation": "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
  "Health": "bg-pink-100 text-pink-800 dark:bg-pink-900 dark:text-pink-200",
  "Extinction": "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
};

function getCategoryColor(category: string): string {
  return CATEGORY_COLORS[category] || "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200";
}

function AuthorCard({ author }: { author: Author }) {
  return (
    <Link href={`/author/${author.slug}`}>
      <Card className="h-full hover:shadow-md transition-shadow cursor-pointer" data-testid={`card-author-${author.id}`}>
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
              <User className="h-6 w-6 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-lg truncate" data-testid={`text-author-name-${author.id}`}>
                {author.name}
              </h3>
              <div className="flex items-center gap-1 text-sm text-muted-foreground mt-1">
                <FileText className="h-4 w-4" />
                <span data-testid={`text-article-count-${author.id}`}>
                  {author.articleCount ?? 0} {(author.articleCount ?? 0) === 1 ? "article" : "articles"}
                </span>
              </div>
              
              {author.categories && author.categories.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {author.categories.slice(0, 3).map((category) => (
                    <Badge 
                      key={category}
                      variant="secondary"
                      className={`text-xs ${getCategoryColor(category)}`}
                      data-testid={`badge-category-${author.id}-${category}`}
                    >
                      {category}
                    </Badge>
                  ))}
                  {author.categories.length > 3 && (
                    <Badge variant="outline" className="text-xs">
                      +{author.categories.length - 3}
                    </Badge>
                  )}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

function AuthorCardSkeleton() {
  return (
    <Card className="h-full">
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <Skeleton className="w-12 h-12 rounded-full" />
          <div className="flex-1">
            <Skeleton className="h-6 w-32 mb-2" />
            <Skeleton className="h-4 w-20" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function AuthorsPage() {
  const { sectionSlug } = useParams<{ sectionSlug?: string }>();
  const isSection = !!sectionSlug;
  
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [selectedSource, setSelectedSource] = useState<string>("");

  const { data: section } = useQuery<Section>({
    queryKey: ["/api/sections/slug", sectionSlug],
    queryFn: async () => {
      const response = await fetch(`/api/sections/slug/${sectionSlug}`);
      if (!response.ok) throw new Error("Section not found");
      return response.json();
    },
    enabled: isSection,
  });

  const { data: authors = [], isLoading } = useQuery<Author[]>({
    queryKey: isSection ? ["/api/authors/section", sectionSlug] : ["/api/authors"],
    queryFn: async () => {
      const url = isSection 
        ? `/api/authors/section/${sectionSlug}`
        : `/api/authors`;
      const response = await fetch(url);
      if (!response.ok) throw new Error("Failed to fetch authors");
      return response.json();
    },
  });

  const { data: sources = [] } = useQuery<Source[]>({
    queryKey: ["/api/sources", { excludeHidden: true }],
    queryFn: async () => {
      const response = await fetch("/api/sources?excludeHidden=true");
      if (!response.ok) throw new Error("Failed to fetch sources");
      return response.json();
    },
  });

  const availableCategories = [
    "Data Centers",
    "Climate",
    "Energy",
    "Water",
    "Public Lands",
    "Environment",
    "Wildlife",
    "Extinction"
  ];

  const availableSources = useMemo(() => {
    return sources.filter(s => s.isActive).sort((a, b) => a.name.localeCompare(b.name));
  }, [sources]);

  const filteredAuthors = useMemo(() => {
    return authors.filter(author => {
      if (selectedCategory && !(author.categories || []).includes(selectedCategory)) {
        return false;
      }
      const authorSources = (author as any).sourceIds as string[] | undefined;
      if (selectedSource && authorSources && !authorSources.includes(selectedSource)) {
        return false;
      }
      return true;
    });
  }, [authors, selectedCategory, selectedSource]);

  const hasActiveFilters = selectedCategory || selectedSource;

  const clearFilters = () => {
    setSelectedCategory("");
    setSelectedSource("");
  };

  const authorsWithArticles = filteredAuthors.filter(a => (a.articleCount ?? 0) > 0);
  const authorsWithoutArticles = filteredAuthors.filter(a => (a.articleCount ?? 0) === 0);

  const pageTitle = isSection 
    ? `${section?.name || sectionSlug?.toUpperCase()} Authors`
    : "Authors";
  
  const pageDescription = isSection
    ? `Browse journalists and authors from ${section?.name || sectionSlug?.toUpperCase()}.`
    : "Browse journalists and authors covering environmental news from nonprofit newsrooms.";

  const subtitleText = isSection
    ? `${authors.length} journalists from ${section?.name || sectionSlug?.toUpperCase()}`
    : `${authors.length} journalists covering environmental news`;

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>{pageTitle} - NewsCompass</title>
        <meta name="description" content={pageDescription} />
      </Helmet>

      <div className="border-b bg-card">
        <div className="max-w-6xl mx-auto p-4">
          <Link href="/">
            <Button variant="ghost" size="sm" className="mb-4" data-testid="button-back-home">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Home
            </Button>
          </Link>
          
          <div className="flex items-center gap-3">
            <div className="flex-shrink-0 w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
              <User className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="text-3xl font-bold" data-testid="text-page-title">{pageTitle}</h1>
              <p className="text-muted-foreground">
                {isLoading ? "Loading..." : subtitleText}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto p-4">
        {/* Filters */}
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Filter className="h-4 w-4" />
            <span>Filter by:</span>
          </div>
          
          <Select value={selectedCategory} onValueChange={setSelectedCategory}>
            <SelectTrigger className="w-[180px]" data-testid="select-category-filter">
              <SelectValue placeholder="Topic" />
            </SelectTrigger>
            <SelectContent>
              {availableCategories.map(category => (
                <SelectItem key={category} value={category} data-testid={`option-category-${category}`}>
                  {category}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={selectedSource} onValueChange={setSelectedSource}>
            <SelectTrigger className="w-[200px]" data-testid="select-source-filter">
              <SelectValue placeholder="Publication" />
            </SelectTrigger>
            <SelectContent>
              {availableSources.map(source => (
                <SelectItem key={source.id} value={source.id} data-testid={`option-source-${source.id}`}>
                  {source.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {hasActiveFilters && (
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={clearFilters}
              className="text-muted-foreground hover:text-foreground"
              data-testid="button-clear-filters"
            >
              <X className="h-4 w-4 mr-1" />
              Clear filters
            </Button>
          )}

          {hasActiveFilters && (
            <span className="text-sm text-muted-foreground ml-auto">
              Showing {filteredAuthors.length} of {authors.length} authors
            </span>
          )}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <AuthorCardSkeleton key={i} />
            ))}
          </div>
        ) : authors.length === 0 ? (
          <div className="text-center py-12">
            <User className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">No authors found{isSection ? ` in ${section?.name || sectionSlug}` : " yet"}.</p>
            <p className="text-sm text-muted-foreground mt-1">
              Authors are added when articles are scraped from sources.
            </p>
          </div>
        ) : (
          <>
            {authorsWithArticles.length > 0 && (
              <div className="mb-8">
                <h2 className="text-xl font-semibold mb-4 flex items-center gap-2" data-testid="text-active-authors-heading">
                  <Tag className="h-5 w-5" />
                  Active Authors ({authorsWithArticles.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {authorsWithArticles.map((author) => (
                    <AuthorCard key={author.id} author={author} />
                  ))}
                </div>
              </div>
            )}

            {authorsWithoutArticles.length > 0 && (
              <div>
                <h2 className="text-lg font-medium mb-4 text-muted-foreground" data-testid="text-inactive-authors-heading">
                  Authors Without Articles ({authorsWithoutArticles.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 opacity-60">
                  {authorsWithoutArticles.map((author) => (
                    <AuthorCard key={author.id} author={author} />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
      
      <ChatWidget />
    </div>
  );
}
