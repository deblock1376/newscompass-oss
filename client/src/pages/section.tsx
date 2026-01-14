import { useQuery } from "@tanstack/react-query";
import { useParams, Link } from "wouter";
import { ArrowLeft, Filter, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { type Section, type Article, type Source } from "@shared/schema";
import { Helmet } from "react-helmet-async";
import ArticleGrid from "@/components/article-grid";
import ChatWidget from "@/components/chat-widget";
import { useState } from "react";
import { trackEvent } from "@/lib/analytics";

export default function SectionPage() {
  const { slug } = useParams<{ slug: string }>();
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [selectedSourceId, setSelectedSourceId] = useState<string>("all");

  const { data: sections } = useQuery<Section[]>({
    queryKey: ["/api/sections"],
  });

  const section = sections?.find(s => s.slug === slug);

  const { data: sources, isLoading: sourcesLoading } = useQuery<Source[]>({
    queryKey: [`/api/sections/${section?.id}/sources`],
    enabled: !!section?.id,
  });

  const { data: articles = [], isLoading: articlesLoading } = useQuery<Article[]>({
    queryKey: [`/api/sections/${section?.id}/articles`, { daysBack: 90 }],
    enabled: !!section?.id,
    queryFn: async () => {
      const response = await fetch(`/api/sections/${section?.id}/articles?daysBack=90`);
      if (!response.ok) throw new Error('Failed to fetch articles');
      return response.json();
    },
  });

  // Filter articles by selected source
  const filteredArticles = selectedSourceId === "all" 
    ? articles 
    : articles.filter(article => article.sourceId === selectedSourceId);

  // Map articles to include showImage based on section setting
  const articlesWithShowImage = filteredArticles.map(article => ({
    ...article,
    showImage: section?.showImages || false,
  }));

  if (!slug) {
    return <div className="min-h-screen bg-background flex items-center justify-center">Invalid section</div>;
  }

  if (!section && sections) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">Section Not Found</h1>
          <Link href="/">
            <Button>Return Home</Button>
          </Link>
        </div>
      </div>
    );
  }

  const isLoading = !section || sourcesLoading || articlesLoading;

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>{section?.name || "Section"} - NewsHub</title>
        <meta name="description" content={section?.description || `View articles from ${section?.name}`} />
      </Helmet>

      <div className="border-b bg-card">
        <div className="max-w-6xl mx-auto p-4">
          <Link href="/">
            <Button variant="ghost" size="sm" className="mb-4" data-testid="button-back-home" onClick={() => trackEvent('navigate', 'section', 'home')}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Home
            </Button>
          </Link>
          
          <div>
            <h1 className="text-3xl font-bold mb-2" data-testid="text-section-name">{section?.name}</h1>
            {section?.description && (
              <p className="text-muted-foreground" data-testid="text-section-description">{section.description}</p>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto p-4">
        {/* Collaborate Button */}
        <div className="mb-6">
          <Link href="/collaborate">
            <Button
              className="w-full sm:w-auto bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold px-6 py-3 shadow-md"
              data-testid="button-collaborate"
              onClick={() => trackEvent('navigate', 'section', 'collaborate')}
            >
              <Users className="h-5 w-5 mr-2" />
              Find Collaboration Opportunities
            </Button>
          </Link>
        </div>

        {!isLoading && sources && sources.length > 0 && (
          <div className="mb-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold">Sources in this section</h2>
              <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-muted-foreground" />
                <Select
                  value={selectedSourceId}
                  onValueChange={(value) => {
                    setSelectedSourceId(value);
                    trackEvent('filter_change', 'section', value);
                  }}
                  disabled={sourcesLoading}
                >
                  <SelectTrigger className="w-48" data-testid="select-source-filter">
                    <SelectValue placeholder="Filter by source" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all" data-testid="source-option-all">
                      All Sources ({sources.length})
                    </SelectItem>
                    {sources.map((source) => (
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
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {sources.map((source) => (
                <Badge 
                  key={source.id} 
                  variant={selectedSourceId === source.id ? "default" : "secondary"}
                  className={selectedSourceId === source.id ? "bg-primary" : ""}
                  data-testid={`badge-source-${source.id}`}
                >
                  {source.name}
                </Badge>
              ))}
            </div>
          </div>
        )}

        <ArticleGrid
          articles={articlesWithShowImage}
          isLoading={isLoading}
          viewMode="grid"
          onArticleSelect={(article) => {
            setSelectedArticle(article);
            trackEvent('view_article', 'section', article.title);
          }}
          data-testid="article-grid"
        />
      </div>
      
      <ChatWidget />
    </div>
  );
}
