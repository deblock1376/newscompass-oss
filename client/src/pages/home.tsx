import { useState } from "react";
import Header from "@/components/header";
import Sidebar from "@/components/sidebar";
import ArticleGrid from "@/components/article-grid";
import ArticleModal from "@/components/article-modal";
import SourceManagerModal from "@/components/source-manager-modal";
import { useArticles } from "@/hooks/use-articles";
import { type Article } from "@shared/schema";

export default function Home() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedSources, setSelectedSources] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState("latest");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [isSourceManagerOpen, setIsSourceManagerOpen] = useState(false);

  const { data: articles = [], isLoading } = useArticles({
    search: searchQuery,
    categories: selectedCategories,
    sourceIds: selectedSources,
  });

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
        onSearch={handleSearch}
        onOpenSourceManager={handleOpenSourceManager}
        data-testid="header"
      />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <Sidebar
            selectedCategories={selectedCategories}
            onCategoryChange={handleCategoryFilter}
            onSourceChange={handleSourceFilter}
            onOpenSourceManager={handleOpenSourceManager}
            data-testid="sidebar"
          />
          
          <div className="lg:col-span-3">
            <div className="bg-card rounded-lg border border-border p-4 mb-6" data-testid="filter-bar">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center space-x-4">
                  <span className="text-sm font-medium text-foreground">Sort by:</span>
                  <select 
                    className="border border-border rounded-lg px-3 py-1 text-sm bg-background focus:ring-2 focus:ring-ring focus:border-transparent"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    data-testid="sort-select"
                  >
                    <option value="latest">Latest</option>
                    <option value="relevant">Most Relevant</option>
                    <option value="shared">Most Shared</option>
                  </select>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-muted-foreground">View:</span>
                  <button
                    className={`p-2 rounded-lg transition-colors ${
                      viewMode === "grid" 
                        ? "bg-primary text-primary-foreground" 
                        : "hover:bg-accent"
                    }`}
                    onClick={() => setViewMode("grid")}
                    data-testid="button-grid-view"
                  >
                    <i className="fas fa-th-large text-sm"></i>
                  </button>
                  <button
                    className={`p-2 rounded-lg transition-colors ${
                      viewMode === "list" 
                        ? "bg-primary text-primary-foreground" 
                        : "hover:bg-accent"
                    }`}
                    onClick={() => setViewMode("list")}
                    data-testid="button-list-view"
                  >
                    <i className="fas fa-list text-sm"></i>
                  </button>
                </div>
              </div>
            </div>
            
            <ArticleGrid 
              articles={articles}
              isLoading={isLoading}
              viewMode={viewMode}
              onArticleSelect={handleArticleSelect}
              data-testid="article-grid"
            />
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
