import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, Link } from "wouter";
import { ArrowLeft, Loader2, GripVertical, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { type Section, type Article, type Source } from "@shared/schema";
import { Helmet } from "react-helmet-async";
import { useState, useEffect } from "react";
import { DragDropContext, Droppable, Draggable, DropResult } from "react-beautiful-dnd";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export default function SectionPage() {
  const { slug } = useParams<{ slug: string }>();
  const { toast } = useToast();
  const [isAdmin, setIsAdmin] = useState(false);
  const [isReordering, setIsReordering] = useState(false);
  const [orderedArticles, setOrderedArticles] = useState<Article[]>([]);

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

  // Check if user is admin
  useEffect(() => {
    const checkAdmin = async () => {
      try {
        const response = await fetch("/api/admin/articles", { credentials: "include" });
        setIsAdmin(response.ok);
      } catch {
        setIsAdmin(false);
      }
    };
    checkAdmin();
  }, []);

  // Update ordered articles when articles change
  useEffect(() => {
    if (articles) {
      setOrderedArticles(articles);
    }
  }, [articles]);

  // Mutation to save article order
  const saveOrderMutation = useMutation({
    mutationFn: async (articleOrders: Array<{ articleId: string; displayOrder: number }>) => {
      if (!section?.id) throw new Error("No section ID");
      return apiRequest("PUT", `/api/sections/${section.id}/article-order`, { articleOrders });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/sections/${section?.id}/articles`] });
      toast({
        title: "Success",
        description: "Article order saved successfully",
      });
      setIsReordering(false);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save article order",
        variant: "destructive",
      });
    },
  });

  const handleDragEnd = (result: DropResult) => {
    if (!result.destination) return;

    const items = Array.from(orderedArticles);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);

    setOrderedArticles(items);
  };

  const handleSaveOrder = () => {
    const articleOrders = orderedArticles.map((article, index) => ({
      articleId: article.id,
      displayOrder: index,
    }));
    saveOrderMutation.mutate(articleOrders);
  };

  const handleCancelReorder = () => {
    setIsReordering(false);
    if (articles) {
      setOrderedArticles(articles);
    }
  };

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
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-lg font-semibold">Articles</h2>
                {isAdmin && articles && articles.length > 0 && (
                  <div className="flex gap-2">
                    {isReordering ? (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={handleCancelReorder}
                          disabled={saveOrderMutation.isPending}
                          data-testid="button-cancel-reorder"
                        >
                          <X className="h-4 w-4 mr-2" />
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          onClick={handleSaveOrder}
                          disabled={saveOrderMutation.isPending}
                          data-testid="button-save-order"
                        >
                          <Save className="h-4 w-4 mr-2" />
                          {saveOrderMutation.isPending ? "Saving..." : "Save Order"}
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setIsReordering(true)}
                        data-testid="button-reorder-articles"
                      >
                        <GripVertical className="h-4 w-4 mr-2" />
                        Reorder Articles
                      </Button>
                    )}
                  </div>
                )}
              </div>

              {!orderedArticles || orderedArticles.length === 0 ? (
                <Card>
                  <CardContent className="p-8 text-center text-muted-foreground">
                    No articles found from sources in this section.
                  </CardContent>
                </Card>
              ) : isReordering ? (
                <DragDropContext onDragEnd={handleDragEnd}>
                  <Droppable droppableId="articles">
                    {(provided) => (
                      <div
                        {...provided.droppableProps}
                        ref={provided.innerRef}
                        className="grid gap-4"
                      >
                        {orderedArticles.map((article, index) => (
                          <Draggable key={article.id} draggableId={article.id} index={index}>
                            {(provided, snapshot) => (
                              <Card
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                data-testid={`article-card-${article.id}`}
                                className={snapshot.isDragging ? "shadow-lg" : ""}
                              >
                                <CardContent className="p-6">
                                  <div className="flex gap-3">
                                    <div
                                      {...provided.dragHandleProps}
                                      className="flex items-center cursor-grab active:cursor-grabbing"
                                    >
                                      <GripVertical className="h-5 w-5 text-muted-foreground" />
                                    </div>
                                    <div className="flex-1 space-y-3">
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
                                  </div>
                                </CardContent>
                              </Card>
                            )}
                          </Draggable>
                        ))}
                        {provided.placeholder}
                      </div>
                    )}
                  </Droppable>
                </DragDropContext>
              ) : (
                <div className="grid gap-4">
                  {orderedArticles.map((article) => (
                    <Card key={article.id} data-testid={`article-card-${article.id}`}>
                      <CardContent className="p-6">
                        <div className="space-y-3">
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
