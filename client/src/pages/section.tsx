import { useQuery } from "@tanstack/react-query";
import { useParams, Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { type Section, type Article, type Source } from "@shared/schema";
import { Helmet } from "react-helmet-async";
import ArticleGrid from "@/components/article-grid";
import { useState } from "react";

export default function SectionPage() {
  const { slug } = useParams<{ slug: string }>();
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);

  const { data: sections } = useQuery<Section[]>({
    queryKey: ["/api/sections"],
  });

  const section = sections?.find(s => s.slug === slug);

  const { data: sources, isLoading: sourcesLoading } = useQuery<Source[]>({
    queryKey: [`/api/sections/${section?.id}/sources`],
    enabled: !!section?.id,
  });

  const { data: articles = [], isLoading: articlesLoading } = useQuery<Article[]>({
    queryKey: [`/api/sections/${section?.id}/articles`],
    enabled: !!section?.id,
  });

  // Map articles to include showImage based on section setting
  const articlesWithShowImage = articles.map(article => ({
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
            <Button variant="ghost" size="sm" className="mb-4" data-testid="button-back-home">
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
        {!isLoading && (
          <div className="mb-6">
            <h2 className="text-lg font-semibold mb-3">Sources in this section</h2>
            <div className="flex flex-wrap gap-2">
              {sources && sources.length > 0 ? (
                sources.map((source) => (
                  <Badge key={source.id} variant="secondary" data-testid={`badge-source-${source.id}`}>
                    {source.name}
                  </Badge>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No sources assigned to this section yet.</p>
              )}
            </div>
          </div>
        )}

        <ArticleGrid
          articles={articlesWithShowImage}
          isLoading={isLoading}
          viewMode="grid"
          onArticleSelect={setSelectedArticle}
          data-testid="article-grid"
        />
      </div>
    </div>
  );
}
