import { useState, useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { useRoute } from "wouter";
import Header from "@/components/header";
import ArticleGrid from "@/components/article-grid";
import ArticleModal from "@/components/article-modal";
import SourceManagerModal from "@/components/source-manager-modal";
import ChatWidget from "@/components/chat-widget";
import { useArticles } from "@/hooks/use-articles";
import { useSources } from "@/hooks/use-sources";
import { type Article } from "@shared/schema";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { Link } from "wouter";

const ARTICLES_PER_PAGE = 30;

// Category metadata for SEO and display
// Maps URL slug to category metadata and filter value
const CATEGORY_META: Record<string, { title: string; description: string; emoji: string; filterValue: string }> = {
  "data-centers": {
    title: "Data Centers",
    emoji: "🖥️",
    filterValue: "Data Centers",
    description: "Environmental journalism coverage of data center development, energy consumption, water usage, and community impact from nonprofit newsrooms. Investigative reporting on AI infrastructure, cloud computing environmental costs, and data center regulations."
  },
  "climate": {
    title: "Climate",
    emoji: "🌡️",
    filterValue: "Climate",
    description: "Climate change reporting, policy analysis, and environmental impact stories from independent investigative journalism sources."
  },
  "energy": {
    title: "Energy",
    emoji: "⚡",
    filterValue: "Energy",
    description: "Energy policy, renewable resources, fossil fuels, and power infrastructure coverage from nonprofit newsrooms."
  },
  "water": {
    title: "Water",
    emoji: "💧",
    filterValue: "Water",
    description: "Water rights, conservation, pollution, and environmental justice stories from investigative journalism outlets."
  },
  "environment": {
    title: "Environment",
    emoji: "🌍",
    filterValue: "Environment",
    description: "Environmental news, conservation efforts, and sustainability coverage from nonprofit investigative journalism."
  },
  "public-lands": {
    title: "Public Lands",
    emoji: "🏞️",
    filterValue: "Public Lands",
    description: "Public lands management, conservation, access issues, and environmental protection from independent newsrooms."
  },
  "wildlife": {
    title: "Wildlife",
    emoji: "🦁",
    filterValue: "Wildlife",
    description: "Wildlife conservation, endangered species protection, and animal extinction prevention coverage from nonprofit investigative journalism. In-depth reporting on biodiversity loss, habitat destruction, wildlife trafficking, and conservation policy."
  },
};

export default function Category() {
  const [, params] = useRoute("/category/:category");
  const categorySlug = params?.category || "";
  
  // Check if this is a known category
  const isKnownCategory = !!CATEGORY_META[categorySlug];
  
  // Get category info from metadata, or create default for unknown categories
  const categoryInfo = CATEGORY_META[categorySlug] || {
    title: categorySlug.charAt(0).toUpperCase() + categorySlug.slice(1).replace(/-/g, " "),
    emoji: "📰",
    filterValue: "",
    description: `News coverage about ${categorySlug.replace(/-/g, " ")} from nonprofit and investigative journalism sources.`
  };

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSources, setSelectedSources] = useState<string[]>([]);
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [isSourceManagerOpen, setIsSourceManagerOpen] = useState(false);
  const [displayLimit, setDisplayLimit] = useState(ARTICLES_PER_PAGE);

  const handleOpenSourceManager = () => {
    setIsSourceManagerOpen(true);
  };

  const handleCloseSourceManager = () => {
    setIsSourceManagerOpen(false);
  };

  // Show not-found state early for unknown categories to avoid fetching data
  if (!isKnownCategory && categorySlug) {
    const notFoundPageTitle = "Category Not Found | Environmental Journalism";
    const notFoundPageDescription = "The requested category was not found. Browse our available categories to find environmental journalism stories.";
    
    return (
      <div className="min-h-screen bg-background eco-bg" data-testid="category-page">
        <Helmet>
          <title>{notFoundPageTitle}</title>
          <meta name="description" content={notFoundPageDescription} />
          <meta property="og:title" content={notFoundPageTitle} />
          <meta property="og:description" content={notFoundPageDescription} />
          <meta name="twitter:title" content={notFoundPageTitle} />
          <meta name="twitter:description" content={notFoundPageDescription} />
        </Helmet>

        <Header 
          onOpenSourceManager={handleOpenSourceManager}
          data-testid="header"
        />
        
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
          <Link href="/">
            <Button 
              variant="ghost" 
              className="mb-6"
              data-testid="button-back-home"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to All Stories
            </Button>
          </Link>
          
          <div className="mb-8">
            <span className="text-6xl mb-4 block" aria-hidden="true">🔍</span>
            <h1 className="text-3xl font-bold text-foreground mb-4" data-testid="text-category-not-found">
              Category Not Found
            </h1>
            <p className="text-muted-foreground text-lg mb-8">
              The category "{categorySlug.replace(/-/g, " ")}" doesn't exist.
            </p>
          </div>

          <div className="space-y-4">
            <p className="text-sm text-muted-foreground mb-6">Browse our available categories:</p>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <Link href="/category/data-centers">
                <Button variant="outline" className="w-full" data-testid="link-category-data-centers-alt">
                  🖥️ Data Centers
                </Button>
              </Link>
              <Link href="/category/climate">
                <Button variant="outline" className="w-full" data-testid="link-category-climate-alt">
                  🌡️ Climate
                </Button>
              </Link>
              <Link href="/category/energy">
                <Button variant="outline" className="w-full" data-testid="link-category-energy-alt">
                  ⚡ Energy
                </Button>
              </Link>
              <Link href="/category/water">
                <Button variant="outline" className="w-full" data-testid="link-category-water-alt">
                  💧 Water
                </Button>
              </Link>
              <Link href="/category/public-lands">
                <Button variant="outline" className="w-full" data-testid="link-category-public-lands-alt">
                  🏞️ Public Lands
                </Button>
              </Link>
              <Link href="/category/environment">
                <Button variant="outline" className="w-full" data-testid="link-category-environment-alt">
                  🌍 Environment
                </Button>
              </Link>
              <Link href="/category/wildlife">
                <Button variant="outline" className="w-full" data-testid="link-category-wildlife-alt">
                  🦁 Wildlife
                </Button>
              </Link>
            </div>
          </div>

          {/* Source Manager Modal */}
          <SourceManagerModal
            isOpen={isSourceManagerOpen}
            onClose={handleCloseSourceManager}
          />

          <ChatWidget />
        </div>
      </div>
    );
  }

  // Only fetch articles for known categories
  const { data: articles = [], isLoading } = useArticles({
    search: searchQuery,
    categories: categoryInfo.filterValue ? [categoryInfo.filterValue] : [],
    sourceIds: selectedSources,
  });

  // Reset display limit when filters change
  useEffect(() => {
    setDisplayLimit(ARTICLES_PER_PAGE);
  }, [searchQuery, selectedSources, categorySlug]);

  const { data: allSources = [], isLoading: sourcesLoading } = useSources();

  // Filter to only show active sources in dropdown
  const activeSources = allSources.filter(source => source.isActive === "true").sort((a, b) => a.name.localeCompare(b.name));

  const handleSearch = (query: string) => {
    setSearchQuery(query);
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

  const handleLoadMore = () => {
    setDisplayLimit(prev => prev + ARTICLES_PER_PAGE);
  };

  // Slice articles to show only up to displayLimit
  const displayedArticles = articles.slice(0, displayLimit);
  const hasMore = articles.length > displayLimit;

  const pageTitle = `${categoryInfo.title} News | Environmental Journalism`;
  const pageDescription = categoryInfo.description;
  const pageUrl = `https://newscompass.media/category/${categorySlug}`;
  const keywords = `${categoryInfo.title}, environmental journalism, nonprofit news, investigative reporting, climate news, conservation`;

  return (
    <div className="min-h-screen bg-background eco-bg" data-testid="category-page">
      <Helmet>
        <title>{pageTitle}</title>
        <meta name="description" content={pageDescription} />
        <meta name="keywords" content={keywords} />
        <link rel="canonical" href={pageUrl} />
        
        {/* Open Graph / Facebook */}
        <meta property="og:type" content="website" />
        <meta property="og:url" content={pageUrl} />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={pageDescription} />
        <meta property="og:site_name" content="News Compass" />
        
        {/* Twitter */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:url" content={pageUrl} />
        <meta name="twitter:title" content={pageTitle} />
        <meta name="twitter:description" content={pageDescription} />
      </Helmet>

      <Header 
        onOpenSourceManager={handleOpenSourceManager}
        data-testid="header"
      />
      
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        {/* Page Header with Back Button */}
        <div className="mb-6">
          <Link href="/">
            <Button 
              variant="ghost" 
              className="mb-4 -ml-3 hover:bg-muted"
              data-testid="button-back-home"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to All Stories
            </Button>
          </Link>
          
          <div className="flex items-center gap-3 mb-2">
            <span className="text-4xl" aria-hidden="true">{categoryInfo.emoji}</span>
            <h1 className="text-3xl font-bold text-foreground" data-testid="text-category-title">
              {categoryInfo.title}
            </h1>
          </div>
          <p className="text-muted-foreground text-lg" data-testid="text-category-description">
            {categoryInfo.description}
          </p>
        </div>

        {/* Search Bar and Filters */}
        <div className="mb-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <input
                type="text"
                placeholder="Search articles..."
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                className="w-full px-4 py-2 border border-input rounded-lg focus:outline-none focus:ring-2 focus:ring-ring bg-background"
                data-testid="input-search"
              />
            </div>
            <div className="w-full sm:w-64">
              <Select
                value={selectedSources.length === 1 ? selectedSources[0] : "all"}
                onValueChange={(value) => handleSourceFilter(value === "all" ? [] : [value])}
              >
                <SelectTrigger className="w-full" data-testid="select-source">
                  <SelectValue placeholder="All Sources" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" data-testid="select-item-source-all">All Sources</SelectItem>
                  {activeSources.map((source) => (
                    <SelectItem key={source.id} value={source.id} data-testid={`select-item-source-${source.id}`}>
                      {source.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Articles Count */}
        {!isLoading && (
          <div className="mb-4">
            <p className="text-sm text-muted-foreground" data-testid="text-article-count">
              {articles.length === 0 
                ? `No articles found for ${categoryInfo.title.toLowerCase()}`
                : `Showing ${displayedArticles.length} of ${articles.length} ${articles.length === 1 ? 'article' : 'articles'}`
              }
            </p>
          </div>
        )}

        {/* Articles Grid */}
        <ArticleGrid
          articles={displayedArticles}
          onArticleSelect={handleArticleSelect}
          isLoading={isLoading}
          viewMode="grid"
        />

        {/* Load More Button */}
        {hasMore && !isLoading && (
          <div className="flex justify-center mt-8">
            <Button
              onClick={handleLoadMore}
              variant="outline"
              size="lg"
              className="px-8"
              data-testid="button-load-more"
            >
              Load More Articles
            </Button>
          </div>
        )}

        {/* Article Modal */}
        {selectedArticle && (
          <ArticleModal
            article={selectedArticle}
            isOpen={!!selectedArticle}
            onClose={handleCloseArticle}
          />
        )}

        {/* Source Manager Modal */}
        <SourceManagerModal
          isOpen={isSourceManagerOpen}
          onClose={handleCloseSourceManager}
        />

        {/* Chat Widget */}
        <ChatWidget />
      </div>
    </div>
  );
}
