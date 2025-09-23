import { useState, useEffect } from "react";
import Header from "@/components/header";
import ArticleGrid from "@/components/article-grid";
import ArticleModal from "@/components/article-modal";
import SourceManagerModal from "@/components/source-manager-modal";
import { useArticles, useCuratedArticles } from "@/hooks/use-articles";
import { useSources } from "@/hooks/use-sources";
import { type Article } from "@shared/schema";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Filter, Settings } from "lucide-react";

export default function Home() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedSources, setSelectedSources] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState("latest");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [isSourceManagerOpen, setIsSourceManagerOpen] = useState(false);

  const { data: curationData, isLoading } = useCuratedArticles({
    search: searchQuery,
    categories: selectedCategories,
    sourceIds: selectedSources,
  });

  const articles = curationData?.articles || [];
  const editorialSummary = curationData?.summary || "";
  const featuredArticleId = curationData?.featuredArticleId;

  const { data: allSources = [], isLoading: sourcesLoading } = useSources();
  
  // Filter to only show active sources in dropdown
  const activeSources = allSources.filter(source => source.isActive === "true").sort((a, b) => a.name.localeCompare(b.name));
  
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

  return (
    <div className="min-h-screen bg-background" data-testid="home-page">
      <Header 
        onOpenSourceManager={handleOpenSourceManager}
        data-testid="header"
      />
      
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        {/* Editorial Summary */}
        {editorialSummary && !isLoading && (
          <div className="mb-8 p-6 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 rounded-xl border border-blue-200 dark:border-blue-800 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div>
                <h2 className="text-lg font-bold text-blue-900 dark:text-blue-100">Today's Editorial Focus</h2>
                <p className="text-sm text-blue-700 dark:text-blue-300">AI-curated analysis of breaking stories</p>
              </div>
            </div>
            <p className="text-base leading-relaxed text-gray-800 dark:text-gray-200 font-medium">{editorialSummary}</p>
          </div>
        )}

        <ArticleGrid 
          articles={articles}
          isLoading={isLoading}
          viewMode={viewMode}
          onArticleSelect={handleArticleSelect}
          featuredArticleId={featuredArticleId}
          data-testid="article-grid"
        />
      </div>

      {/* Bottom Search Bar and Filters */}
      <div className="bg-background border-t border-border py-4">
        <div className="max-w-4xl mx-auto px-4">
          <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center">
            {/* Search Input */}
            <div className="flex-1 relative">
              <input
                type="text"
                placeholder="Search articles, topics, or sources..."
                className="w-full px-4 py-2 border border-border rounded-lg bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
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
    </div>
  );
}
