import { useState } from "react";
import Header from "@/components/header";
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
        onOpenSourceManager={handleOpenSourceManager}
        data-testid="header"
      />
      
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <ArticleGrid 
          articles={articles}
          isLoading={isLoading}
          viewMode={viewMode}
          onArticleSelect={handleArticleSelect}
          data-testid="article-grid"
        />
      </div>

      {/* Bottom Search Bar */}
      <div className="bg-background border-t border-border py-4">
        <div className="max-w-2xl mx-auto px-4">
          <div className="relative">
            <input
              type="text"
              placeholder="Search articles, topics, or sources..."
              className="w-full px-4 py-2 border border-border rounded-lg bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              data-testid="input-search"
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
