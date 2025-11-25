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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Filter, Settings, ExternalLink, Users, Folder } from "lucide-react";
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
      
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        {/* Search Bar and Filters */}
        <div className="mb-6">
          <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center">
            {/* Search Input */}
            <div className="flex-1 relative">
              <input
                type="text"
                placeholder="Search articles, topics, or sources..."
                className="w-full px-4 py-2 border border-border rounded-lg bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent focus-visible:ring-offset-2"
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                data-testid="input-search"
              />
            </div>
            
            {/* Source Filter Dropdown */}
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-muted-foreground" />
              <div className="flex items-center gap-1">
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
                  <SelectTrigger className="w-48" data-testid="select-source-filter">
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
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsSourceManagerOpen(true)}
                  className="px-2"
                  data-testid="button-manage-sources"
                >
                  <Settings className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mb-6 flex flex-col sm:flex-row gap-4">
          <Link href="/collaborate">
            <Button
              className="w-full sm:w-auto bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold px-6 py-3 shadow-md"
              data-testid="button-collaborate"
            >
              <Users className="h-5 w-5 mr-2" />
              Find Collaboration Opportunities
            </Button>
          </Link>
          
          {sections.filter(section => !section.hidden).length > 0 && (
            <div className="flex items-center gap-2">
              <Folder className="h-4 w-4 text-muted-foreground" />
              <Select onValueChange={(value) => window.location.href = `/section/${value}`}>
                <SelectTrigger className="w-full sm:w-64" data-testid="select-section">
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
        </div>

        <ArticleGrid 
          articles={displayedArticles}
          isLoading={isLoading}
          viewMode={viewMode}
          onArticleSelect={handleArticleSelect}
          data-testid="article-grid"
        />

        {/* Load More Button */}
        {!isLoading && hasMore && (
          <div className="flex justify-center mt-8 mb-8">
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

        {/* Sources Box */}
        <Card className="mt-8 border-2 border-green-200 dark:border-green-800" data-testid="sources-box">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Filter className="h-5 w-5 text-green-600" />
              News Sources
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {activeSources.map((source) => (
                <a
                  key={source.id}
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between p-3 rounded-lg border border-border hover:border-green-500 hover:bg-green-50 dark:hover:bg-green-950/20 transition-colors group"
                  data-testid={`source-link-${source.id}`}
                >
                  <span className="text-sm font-medium text-foreground group-hover:text-green-600 dark:group-hover:text-green-400">
                    {source.name}
                  </span>
                  <ExternalLink className="h-4 w-4 text-muted-foreground group-hover:text-green-600 dark:group-hover:text-green-400 flex-shrink-0" />
                </a>
              ))}
            </div>
            {activeSources.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">
                No active sources available
              </p>
            )}
          </CardContent>
        </Card>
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
