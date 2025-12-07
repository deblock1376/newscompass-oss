import { useState, useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { useQuery } from "@tanstack/react-query";
import Header from "@/components/header";
import ArticleGrid from "@/components/article-grid";
import ArticleModal from "@/components/article-modal";
import SourceManagerModal from "@/components/source-manager-modal";
import ChatWidget from "@/components/chat-widget";
import { useArticles } from "@/hooks/use-articles";
import { useSources } from "@/hooks/use-sources";
import { type Article, type Section } from "@shared/schema";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Users, Folder, Grid3X3, List } from "lucide-react";
import { Link } from "wouter";

const ARTICLES_PER_PAGE = 30;

export default function Home() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedSources, setSelectedSources] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState("latest");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [isSourceManagerOpen, setIsSourceManagerOpen] = useState(false);
  const [displayLimit, setDisplayLimit] = useState(ARTICLES_PER_PAGE);

  const { data: articles = [], isLoading } = useArticles({
    search: searchQuery,
    categories: selectedCategories,
    sourceIds: selectedSources,
  });
  
  // Reset display limit when filters change
  useEffect(() => {
    setDisplayLimit(ARTICLES_PER_PAGE);
  }, [searchQuery, selectedCategories, selectedSources]);

  const { data: allSources = [], isLoading: sourcesLoading } = useSources();
  
  const { data: sections = [] } = useQuery<Section[]>({
    queryKey: ["/api/sections"],
  });
  
  // Find AJP section
  const ajpSection = sections.find(s => s.slug === 'ajp');
  
  // Fetch AJP sources to exclude them from homepage
  const { data: ajpSources = [] } = useQuery<any[]>({
    queryKey: [`/api/sections/${ajpSection?.id}/sources`],
    enabled: !!ajpSection?.id,
  });
  
  // Filter to only show active sources in dropdown, excluding AJP sources
  const ajpSourceIds = new Set(ajpSources.map(s => s.id));
  const activeSources = allSources
    .filter(source => source.isActive === "true" && !ajpSourceIds.has(source.id))
    .sort((a, b) => a.name.localeCompare(b.name));
  
  // Reset selected source if it's no longer active or doesn't exist
  useEffect(() => {
    if (selectedSources.length === 1) {
      const selectedSourceId = selectedSources[0];
      const selectedSourceExists = activeSources.find(source => source.id === selectedSourceId);
      if (!selectedSourceExists) {
        handleSourceFilter([]); // Reset to "All Sources"
      }
    }
  }, [activeSources, selectedSources]);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
  };

  const handleCategoryFilter = (categories: string[]) => {
    setSelectedCategories(categories);
  };

  const handleSourceFilter = (sourceIds: string[]) => {
    setSelectedSources(sourceIds);
  };

  const handleArticleSelect = (article: Article) => {
    setSelectedArticle(article);
  };

  const handleCloseArticle = () => {
    setSelectedArticle(null);
  };

  const handleOpenSourceManager = () => {
    setIsSourceManagerOpen(true);
  };

  const handleCloseSourceManager = () => {
    setIsSourceManagerOpen(false);
  };

  const handleLoadMore = () => {
    setDisplayLimit(prev => prev + ARTICLES_PER_PAGE);
  };

  // Slice articles to show only up to displayLimit
  const displayedArticles = articles.slice(0, displayLimit);
  const hasMore = articles.length > displayLimit;

  return (
    <div className="min-h-screen bg-background eco-bg" data-testid="home-page">
      <Helmet>
        <title>Environmental News & Newsroom Collaboration | Independent Journalism Hub</title>
        <meta name="description" content="Curated environmental journalism from independent nonprofit newsrooms. Explore climate reporting, public lands coverage, and newsroom collaboration opportunities across local investigative journalism networks." />
        <meta property="og:title" content="Environmental News & Newsroom Collaboration" />
        <meta property="og:description" content="Curated environmental journalism from independent nonprofit newsrooms featuring climate reporting, public lands coverage, and collaboration opportunities." />
        <meta name="twitter:title" content="Environmental News & Newsroom Collaboration" />
        <meta name="twitter:description" content="Curated environmental journalism from independent nonprofit newsrooms featuring climate reporting and collaboration opportunities." />
      </Helmet>
      <Header 
        onOpenSourceManager={handleOpenSourceManager}
        data-testid="header"
      />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Search Bar and Filters - refined styling */}
        <div className="mb-8">
          <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center">
            {/* Search Input with 2px border per spec */}
            <div className="flex-1 relative">
              <input
                type="text"
                placeholder="Search articles, topics, or sources..."
                className="w-full px-4 py-3 border-2 border-gray-200 dark:border-gray-700 rounded-lg bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-colors"
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                data-testid="input-search"
              />
            </div>
            
            {/* Source Filter Dropdown & View Toggle */}
            <div className="flex flex-wrap items-center gap-3">
              <Select
                value={selectedSources.length === 1 ? selectedSources[0] : "all"}
                onValueChange={(value) => {
                  if (value === "all") {
                    handleSourceFilter([]);
                  } else {
                    handleSourceFilter([value]);
                  }
                }}
                disabled={sourcesLoading}
              >
                <SelectTrigger className="w-52 border-2 border-gray-200 dark:border-gray-700" data-testid="select-source-filter">
                  <SelectValue placeholder={sourcesLoading ? "Loading sources..." : "Filter by source"} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" data-testid="source-option-all">
                    All Sources ({activeSources.length})
                  </SelectItem>
                  {activeSources.map((source) => (
                    <SelectItem 
                      key={source.id} 
                      value={source.id} 
                      data-testid={`source-option-${source.id}`}
                    >
                      {source.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* View Toggle Buttons */}
              <div className="flex items-center gap-1 border-2 border-gray-200 dark:border-gray-700 rounded-lg p-1">
                <Button
                  onClick={() => setViewMode("grid")}
                  variant={viewMode === "grid" ? "default" : "ghost"}
                  size="sm"
                  className={viewMode === "grid" ? "bg-green-600 hover:bg-green-700" : ""}
                  data-testid="button-view-grid"
                  title="Grid view"
                >
                  <Grid3X3 className="h-4 w-4" />
                </Button>
                <Button
                  onClick={() => setViewMode("list")}
                  variant={viewMode === "list" ? "default" : "ghost"}
                  size="sm"
                  className={viewMode === "list" ? "bg-green-600 hover:bg-green-700" : ""}
                  data-testid="button-view-list"
                  title="List view"
                >
                  <List className="h-4 w-4" />
                </Button>
              </div>
              
              {/* Blue CTA Button per spec */}
              <Link href="/authors">
                <Button
                  className="bg-[#2563EB] hover:bg-[#1d4ed8] text-white font-semibold px-4 sm:px-7 py-2 sm:py-3 rounded-lg shadow-md whitespace-nowrap text-sm sm:text-base"
                  data-testid="button-collaborate"
                >
                  <Users className="h-4 w-4 sm:h-5 sm:w-5 mr-1 sm:mr-2" />
                  <span className="hidden sm:inline">Find a Collaborator</span>
                  <span className="sm:hidden">Collaborate</span>
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* Section browser - only if sections exist */}
        {sections.filter(section => !section.hidden).length > 0 && (
          <div className="mb-8 flex items-center gap-3">
            <Folder className="h-4 w-4 text-muted-foreground" />
            <Select onValueChange={(value) => window.location.href = `/section/${value}`}>
              <SelectTrigger className="w-64 border-2 border-gray-200 dark:border-gray-700" data-testid="select-section">
                <SelectValue placeholder="Browse sections" />
              </SelectTrigger>
              <SelectContent>
                {sections.filter(section => !section.hidden).map((section) => (
                  <SelectItem key={section.id} value={section.slug} data-testid={`section-option-${section.slug}`}>
                    {section.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <ArticleGrid 
          articles={displayedArticles}
          isLoading={isLoading}
          viewMode={viewMode}
          onArticleSelect={handleArticleSelect}
          data-testid="article-grid"
        />

        {/* Load More Button */}
        {!isLoading && hasMore && (
          <div className="flex justify-center mt-10 mb-10">
            <Button
              onClick={handleLoadMore}
              variant="outline"
              size="lg"
              className="px-8 py-6 text-base font-medium border-2 border-green-600 text-green-600 hover:bg-green-600 hover:text-white transition-colors"
              data-testid="button-load-more"
            >
              Load More Articles ({articles.length - displayLimit} remaining)
            </Button>
          </div>
        )}
      </div>

      {selectedArticle && (
        <ArticleModal
          article={selectedArticle}
          isOpen={!!selectedArticle}
          onClose={handleCloseArticle}
          data-testid="article-modal"
        />
      )}

      <SourceManagerModal
        isOpen={isSourceManagerOpen}
        onClose={handleCloseSourceManager}
        data-testid="source-manager-modal"
      />
      
      <ChatWidget />
    </div>
  );
}
