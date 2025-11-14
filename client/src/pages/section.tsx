import { useQuery } from "@tanstack/react-query";
import { useParams, Link } from "wouter";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { type Section, type Article, type Source } from "@shared/schema";
import { Helmet } from "react-helmet-async";

export default function SectionPage() {
  const { slug } = useParams<{ slug: string }>();

  const { data: sections } = useQuery<Section[]>({
    queryKey: ["/api/sections"],
  });

  const section = sections?.find(s => s.slug === slug);

  const { data: sources, isLoading: sourcesLoading } = useQuery<Source[]>({
    queryKey: [`/api/sections/${section?.id}/sources`],
    enabled: !!section?.id,
  });

  const { data: articles, isLoading: articlesLoading } = useQuery<Article[]>({
    queryKey: [`/api/sections/${section?.id}/articles`],
    enabled: !!section?.id,
  });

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
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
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

            <div className="mb-6">
              <h2 className="text-lg font-semibold mb-3">Articles</h2>
              {!articles || articles.length === 0 ? (
                <Card>
                  <CardContent className="p-8 text-center text-muted-foreground">
                    No articles found from sources in this section.
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4">
                  {articles.map((article) => (
                    <Card key={article.id} data-testid={`article-card-${article.id}`}>
                      <CardContent className="p-6">
                        <div className="space-y-3">
                          {section?.showImages && article.imageUrl && (
                            <div className="mb-4">
                              <img
                                src={article.imageUrl}
                                alt={article.title}
                                className="w-full h-64 object-cover rounded-md"
                                data-testid={`article-image-${article.id}`}
                              />
                            </div>
                          )}
                          <div>
                            <h3 className="text-xl font-semibold mb-2 line-clamp-2">
                              <a
                                href={article.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:underline"
                                data-testid={`link-article-${article.id}`}
                              >
                                {article.title}
                              </a>
                            </h3>
                            {article.summary && (
                              <p className="text-muted-foreground line-clamp-3">{article.summary}</p>
                            )}
                          </div>

                          <div className="flex flex-wrap gap-2 items-center text-sm text-muted-foreground">
                            {article.publishedAt && (
                              <span>{format(new Date(article.publishedAt), "MMM d, yyyy")}</span>
                            )}
                            {article.categories && article.categories.length > 0 && (
                              <div className="flex gap-1">
                                {article.categories.map((cat) => (
                                  <Badge key={cat} variant="outline" className="text-xs">
                                    {cat}
                                  </Badge>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
