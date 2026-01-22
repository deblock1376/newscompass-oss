import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useParams } from "wouter";
import { ArrowLeft, User, FileText, Tag, Filter, X, Users, Sparkles, Lightbulb, CheckCircle2, Loader2, Square, CheckSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { type Author, type Section, type Source } from "@shared/schema";
import { Helmet } from "react-helmet-async";
import ChatWidget from "@/components/chat-widget";
import { useState, useMemo } from "react";
import { apiRequest } from "@/lib/queryClient";
import { trackEvent } from "@/lib/analytics";
import { useToast } from "@/hooks/use-toast";
import ReactMarkdown from "react-markdown";

const CATEGORY_COLORS: Record<string, string> = {
  "Environment": "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  "Climate": "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  "Wildlife": "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  "Policy": "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  "Water": "bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200",
  "Energy": "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  "Conservation": "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
  "Health": "bg-pink-100 text-pink-800 dark:bg-pink-900 dark:text-pink-200",
  "Extinction": "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
};

function getCategoryColor(category: string): string {
  return CATEGORY_COLORS[category] || "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200";
}

interface SelectableAuthorCardProps {
  author: Author;
  isSelected: boolean;
  isSelectionMode: boolean;
  onToggleSelect: (authorId: string) => void;
  sourceNames: Map<string, string>;
}

function SelectableAuthorCard({ author, isSelected, isSelectionMode, onToggleSelect, sourceNames }: SelectableAuthorCardProps) {
  const handleCheckboxClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onToggleSelect(author.id);
  };

  return (
    <Link href={`/author/${author.slug}`}>
      <Card 
        className={`h-full transition-all cursor-pointer hover:shadow-md ${
          isSelected ? 'ring-2 ring-primary shadow-md bg-primary/5' : ''
        }`}
        data-testid={`card-author-${author.id}`}
      >
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <div 
              className="flex-shrink-0 relative cursor-pointer group"
              onClick={handleCheckboxClick}
              title={isSelected ? "Remove from selection" : "Select for collaboration analysis"}
              data-testid={`checkbox-author-${author.id}`}
            >
              <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
                isSelected ? 'bg-primary/20 ring-2 ring-primary' : 'bg-primary/10 group-hover:bg-primary/20'
              }`}>
                <User className={`h-6 w-6 ${isSelected ? 'text-primary' : 'text-primary'}`} />
              </div>
              <div className={`absolute -top-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center transition-all ${
                isSelected 
                  ? 'bg-primary text-primary-foreground' 
                  : 'bg-background border-2 border-muted-foreground/30 group-hover:border-primary'
              }`}>
                {isSelected ? (
                  <CheckSquare className="h-3 w-3" />
                ) : (
                  <Square className="h-3 w-3 text-muted-foreground/50 group-hover:text-primary" />
                )}
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-lg truncate hover:text-primary" data-testid={`text-author-name-${author.id}`}>
                {author.name}
              </h3>
            <div className="flex items-center gap-1 text-sm text-muted-foreground mt-1">
              <FileText className="h-4 w-4" />
              <span data-testid={`text-article-count-${author.id}`}>
                {author.articleCount ?? 0} {(author.articleCount ?? 0) === 1 ? "article" : "articles"}
              </span>
            </div>
            
            {(() => {
              const authorSourceIds = (author as any).sourceIds as string[] | undefined;
              const publicationNames = authorSourceIds
                ?.map(id => sourceNames.get(id))
                .filter(Boolean) as string[] | undefined;
              
              if (publicationNames && publicationNames.length > 0) {
                return (
                  <div className="text-sm text-muted-foreground mt-1 truncate" data-testid={`text-publication-${author.id}`}>
                    {publicationNames.slice(0, 2).join(", ")}
                    {publicationNames.length > 2 && ` +${publicationNames.length - 2}`}
                  </div>
                );
              }
              return null;
            })()}
            
            {author.categories && author.categories.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {author.categories.slice(0, 3).map((category) => (
                  <Badge 
                    key={category}
                    variant="secondary"
                    className={`text-xs ${getCategoryColor(category)}`}
                    data-testid={`badge-category-${author.id}-${category}`}
                  >
                    {category}
                  </Badge>
                ))}
                {author.categories.length > 3 && (
                  <Badge variant="outline" className="text-xs">
                    +{author.categories.length - 3}
                  </Badge>
                )}
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
    </Link>
  );
}

function AuthorCardSkeleton() {
  return (
    <Card className="h-full">
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <Skeleton className="w-12 h-12 rounded-full" />
          <div className="flex-1">
            <Skeleton className="h-6 w-32 mb-2" />
            <Skeleton className="h-4 w-20" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

interface CollaborationAnalysis {
  opportunities: Array<{
    storyIdea: string;
    rationale: string;
    sharedTopics: string[];
    complementaryExpertise: string;
  }>;
  summary: string;
  sharedThemes: string[];
  authorSynopsis: Array<{ name: string; expertise: string }>;
}

interface CollaborationModalProps {
  isOpen: boolean;
  onClose: () => void;
  analysis: CollaborationAnalysis | null;
  isLoading: boolean;
  error: string | null;
  selectedAuthors: Author[];
  onRetry: () => void;
}

function CollaborationModal({ isOpen, onClose, analysis, isLoading, error, selectedAuthors, onRetry }: CollaborationModalProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Collaboration Analysis
          </DialogTitle>
          <DialogDescription>
            AI-powered analysis of collaboration opportunities between{" "}
            {selectedAuthors.map(a => a.name).join(", ")}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
            <p className="text-muted-foreground">Analyzing author collaboration potential...</p>
            <p className="text-sm text-muted-foreground mt-1">This may take a few moments</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-12">
            <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center mb-4">
              <X className="h-6 w-6 text-destructive" />
            </div>
            <p className="text-muted-foreground text-center mb-4">{error}</p>
            <Button variant="outline" onClick={onRetry}>
              Try Again
            </Button>
          </div>
        ) : analysis ? (
          <div className="space-y-6">
            <div className="bg-primary/5 rounded-lg p-4">
              <h3 className="font-semibold mb-2">Summary</h3>
              <p className="text-sm text-muted-foreground">{analysis.summary}</p>
            </div>

            {analysis.authorSynopsis.length > 0 && (
              <div>
                <h3 className="font-semibold mb-3 flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  Author Expertise
                </h3>
                <div className="grid gap-2">
                  {analysis.authorSynopsis.map((author, idx) => (
                    <div key={idx} className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <User className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium">{author.name}</p>
                        <p className="text-sm text-muted-foreground">{author.expertise}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {analysis.sharedThemes.length > 0 && (
              <div>
                <h3 className="font-semibold mb-3">Shared Themes</h3>
                <div className="flex flex-wrap gap-2">
                  {analysis.sharedThemes.map((theme, idx) => (
                    <Badge key={idx} variant="secondary">{theme}</Badge>
                  ))}
                </div>
              </div>
            )}

            {analysis.opportunities.length > 0 && (
              <div>
                <h3 className="font-semibold mb-3 flex items-center gap-2">
                  <Lightbulb className="h-4 w-4" />
                  Story Ideas ({analysis.opportunities.length})
                </h3>
                <div className="space-y-4">
                  {analysis.opportunities.map((opp, idx) => (
                    <Card key={idx} className="border-l-4 border-l-primary">
                      <CardContent className="p-4">
                        <h4 className="font-medium mb-2">{opp.storyIdea}</h4>
                        <p className="text-sm text-muted-foreground mb-3">{opp.rationale}</p>
                        
                        {opp.sharedTopics.length > 0 && (
                          <div className="mb-2">
                            <span className="text-xs font-medium text-muted-foreground">Topics: </span>
                            {opp.sharedTopics.map((topic, i) => (
                              <Badge key={i} variant="outline" className="text-xs mr-1">{topic}</Badge>
                            ))}
                          </div>
                        )}
                        
                        {opp.complementaryExpertise && (
                          <p className="text-xs text-muted-foreground italic">
                            {opp.complementaryExpertise}
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            No analysis available
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function AuthorsPage() {
  const { sectionSlug } = useParams<{ sectionSlug?: string }>();
  const isSection = !!sectionSlug;
  const { toast } = useToast();
  
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [selectedSource, setSelectedSource] = useState<string>("");
  const [selectedAuthorIds, setSelectedAuthorIds] = useState<Set<string>>(new Set());
  const [isCollaborationModalOpen, setIsCollaborationModalOpen] = useState(false);
  const [collaborationAnalysis, setCollaborationAnalysis] = useState<CollaborationAnalysis | null>(null);
  const [isHeadlineCollabModalOpen, setIsHeadlineCollabModalOpen] = useState(false);
  const [headlineCollabData, setHeadlineCollabData] = useState<{ opportunities: Array<{ topic: string; feedsInvolved: string[]; opportunity: string; impact: string }>; summary: string } | null>(null);

  const { data: section } = useQuery<Section>({
    queryKey: ["/api/sections/slug", sectionSlug],
    queryFn: async () => {
      const response = await fetch(`/api/sections/slug/${sectionSlug}`);
      if (!response.ok) throw new Error("Section not found");
      return response.json();
    },
    enabled: isSection,
  });

  const { data: authors = [], isLoading } = useQuery<Author[]>({
    queryKey: isSection ? ["/api/authors/section", sectionSlug] : ["/api/authors"],
    queryFn: async () => {
      const url = isSection 
        ? `/api/authors/section/${sectionSlug}`
        : `/api/authors`;
      const response = await fetch(url);
      if (!response.ok) throw new Error("Failed to fetch authors");
      return response.json();
    },
  });

  const { data: sources = [] } = useQuery<Source[]>({
    queryKey: ["/api/sources", { excludeHidden: true }],
    queryFn: async () => {
      const response = await fetch("/api/sources?excludeHidden=true");
      if (!response.ok) throw new Error("Failed to fetch sources");
      return response.json();
    },
  });

  const [collaborationError, setCollaborationError] = useState<string | null>(null);
  
  const collaborationMutation = useMutation({
    mutationFn: async (authorIds: string[]) => {
      const response = await apiRequest("POST", "/api/authors/analyze-collaboration", { authorIds });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || "Failed to analyze collaboration");
      }
      return response.json();
    },
    onSuccess: (data) => {
      setCollaborationError(null);
      setCollaborationAnalysis(data);
    },
    onError: (error: Error) => {
      setCollaborationError(error.message);
      console.error("Collaboration analysis error:", error);
    }
  });

  const headlineCollabMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/collaborate");
      if (!response.ok) {
        throw new Error("Failed to find collaboration opportunities");
      }
      return response.json();
    },
    onSuccess: (data) => {
      setHeadlineCollabData(data);
      setIsHeadlineCollabModalOpen(true);
      toast({
        title: "Collaboration Analysis Ready",
        description: `Found ${data.opportunities?.length || 0} collaboration opportunities`,
      });
    },
    onError: (error: Error) => {
      console.error("Headline collaboration error:", error);
      toast({
        title: "Error",
        description: "Failed to analyze collaboration opportunities. Please try again.",
        variant: "destructive",
      });
    }
  });

  const availableCategories = [
    "Data Centers",
    "Climate",
    "Energy",
    "Water",
    "Public Lands",
    "Environment",
    "Wildlife",
    "Extinction"
  ];

  const availableSources = useMemo(() => {
    return sources.filter(s => s.isActive).sort((a, b) => a.name.localeCompare(b.name));
  }, [sources]);

  const sourceNames = useMemo(() => {
    const map = new Map<string, string>();
    sources.forEach(s => map.set(s.id, s.name));
    return map;
  }, [sources]);

  const filteredAuthors = useMemo(() => {
    return authors.filter(author => {
      if (selectedCategory && !(author.categories || []).includes(selectedCategory)) {
        return false;
      }
      const authorSources = (author as any).sourceIds as string[] | undefined;
      if (selectedSource && authorSources && !authorSources.includes(selectedSource)) {
        return false;
      }
      return true;
    });
  }, [authors, selectedCategory, selectedSource]);

  const hasActiveFilters = selectedCategory || selectedSource;
  const isSelectionMode = selectedAuthorIds.size > 0;

  const clearFilters = () => {
    setSelectedCategory("");
    setSelectedSource("");
  };

  const toggleAuthorSelection = (authorId: string) => {
    setSelectedAuthorIds(prev => {
      const next = new Set(prev);
      if (next.has(authorId)) {
        next.delete(authorId);
      } else if (next.size < 5) {
        next.add(authorId);
      }
      return next;
    });
  };

  const clearSelection = () => {
    setSelectedAuthorIds(new Set());
  };

  const handleAnalyzeCollaboration = () => {
    if (selectedAuthorIds.size >= 2) {
      setCollaborationAnalysis(null);
      setCollaborationError(null);
      setIsCollaborationModalOpen(true);
      collaborationMutation.mutate(Array.from(selectedAuthorIds));
    }
  };

  const selectedAuthors = authors.filter(a => selectedAuthorIds.has(a.id));

  const authorsWithArticles = filteredAuthors.filter(a => (a.articleCount ?? 0) > 0);
  const authorsWithoutArticles = filteredAuthors.filter(a => (a.articleCount ?? 0) === 0);

  const pageTitle = isSection 
    ? `${section?.name || sectionSlug?.toUpperCase()} Authors`
    : "Explore Collaborations";
  
  const pageDescription = isSection
    ? `Browse journalists and authors from ${section?.name || sectionSlug?.toUpperCase()}.`
    : "Discover collaboration opportunities between journalists. Select authors to get AI-powered story ideas based on shared expertise and complementary beats.";

  const subtitleText = isSection
    ? `${authors.length} journalists from ${section?.name || sectionSlug?.toUpperCase()}`
    : `${authors.length} journalists from nonprofit newsrooms`;

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>{pageTitle} - NewsCompass</title>
        <meta name="description" content={pageDescription} />
      </Helmet>

      <div className="border-b bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/30 dark:to-emerald-950/30">
        <div className="max-w-6xl mx-auto p-4">
          <Link href="/">
            <Button variant="ghost" size="sm" className="mb-4" data-testid="button-back-home" onClick={() => trackEvent('navigate', 'authors', 'back_home')}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Home
            </Button>
          </Link>
          
          <div className="flex items-start gap-4 mb-4">
            <div className="flex-shrink-0 w-14 h-14 rounded-xl bg-gradient-to-br from-green-600 to-emerald-500 flex items-center justify-center shadow-lg">
              <Sparkles className="h-7 w-7 text-white" />
            </div>
            <div className="flex-1">
              <h1 className="text-3xl font-bold mb-1" data-testid="text-page-title">{pageTitle}</h1>
              <p className="text-muted-foreground">
                {isLoading ? "Loading..." : subtitleText}
              </p>
            </div>
            <Button
              onClick={() => { trackEvent('find_collaboration', 'authors', 'headline_based'); headlineCollabMutation.mutate(); }}
              disabled={headlineCollabMutation.isPending}
              className="bg-purple-600 hover:bg-purple-700 text-white"
              data-testid="button-find-collaboration"
            >
              {headlineCollabMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Users className="h-4 w-4 mr-2" />
              )}
              Find a Collaboration
            </Button>
          </div>

          {!isSection && (
            <div className="bg-white/70 dark:bg-background/70 rounded-lg p-4 border border-green-200 dark:border-green-800">
              <div className="flex items-start gap-3">
                <Lightbulb className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-foreground mb-1">Find your next collaboration partner</p>
                  <p className="text-sm text-muted-foreground">
                    Select 2-5 journalists to discover AI-powered story ideas based on their shared expertise, 
                    complementary beats, and potential partnership opportunities.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-6xl mx-auto p-4">
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Filter className="h-4 w-4" />
            <span>Filter by:</span>
          </div>
          
          <Select value={selectedCategory} onValueChange={(value) => { trackEvent('filter_change', 'authors', 'category'); setSelectedCategory(value); }}>
            <SelectTrigger className="w-[180px]" data-testid="select-category-filter">
              <SelectValue placeholder="Topic" />
            </SelectTrigger>
            <SelectContent>
              {availableCategories.map(category => (
                <SelectItem key={category} value={category} data-testid={`option-category-${category}`}>
                  {category}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={selectedSource} onValueChange={(value) => { trackEvent('filter_change', 'authors', 'source'); setSelectedSource(value); }}>
            <SelectTrigger className="w-[200px]" data-testid="select-source-filter">
              <SelectValue placeholder="Publication" />
            </SelectTrigger>
            <SelectContent>
              {availableSources.map(source => (
                <SelectItem key={source.id} value={source.id} data-testid={`option-source-${source.id}`}>
                  {source.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {hasActiveFilters && (
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => { trackEvent('clear_filters', 'authors'); clearFilters(); }}
              className="text-muted-foreground hover:text-foreground"
              data-testid="button-clear-filters"
            >
              <X className="h-4 w-4 mr-1" />
              Clear filters
            </Button>
          )}

          {hasActiveFilters && (
            <span className="text-sm text-muted-foreground ml-auto">
              Showing {filteredAuthors.length} of {authors.length} authors
            </span>
          )}
        </div>

        <div className="mb-4 p-2 bg-muted/30 rounded-lg flex items-center gap-2 text-xs text-muted-foreground">
          <Users className="h-3.5 w-3.5" />
          <span>Tip: Click cards to view articles, or click the checkbox to select for matchmaking.</span>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <AuthorCardSkeleton key={i} />
            ))}
          </div>
        ) : authors.length === 0 ? (
          <div className="text-center py-12">
            <User className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">No authors found{isSection ? ` in ${section?.name || sectionSlug}` : " yet"}.</p>
            <p className="text-sm text-muted-foreground mt-1">
              Authors are added when articles are scraped from sources.
            </p>
          </div>
        ) : (
          <>
            {authorsWithArticles.length > 0 && (
              <div className="mb-8">
                <h2 className="text-xl font-semibold mb-4 flex items-center gap-2" data-testid="text-active-authors-heading">
                  <Tag className="h-5 w-5" />
                  Active Authors ({authorsWithArticles.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {authorsWithArticles.map((author) => (
                    <SelectableAuthorCard
                      key={author.id}
                      author={author}
                      isSelected={selectedAuthorIds.has(author.id)}
                      isSelectionMode={isSelectionMode}
                      onToggleSelect={toggleAuthorSelection}
                      sourceNames={sourceNames}
                    />
                  ))}
                </div>
              </div>
            )}

            {authorsWithoutArticles.length > 0 && (
              <div>
                <h2 className="text-lg font-medium mb-4 text-muted-foreground" data-testid="text-inactive-authors-heading">
                  Authors Without Articles ({authorsWithoutArticles.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 opacity-60">
                  {authorsWithoutArticles.map((author) => (
                    <SelectableAuthorCard
                      key={author.id}
                      author={author}
                      isSelected={selectedAuthorIds.has(author.id)}
                      isSelectionMode={isSelectionMode}
                      onToggleSelect={toggleAuthorSelection}
                      sourceNames={sourceNames}
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {isSelectionMode && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
          <div className="bg-background border shadow-lg rounded-full px-4 py-2 flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="rounded-full">
                {selectedAuthorIds.size} selected
              </Badge>
              <span className="text-sm text-muted-foreground">
                {selectedAuthorIds.size < 2 && "(select at least 2)"}
                {selectedAuthorIds.size === 5 && "(max reached)"}
              </span>
            </div>
            
            <div className="h-6 w-px bg-border" />
            
            <Button
              variant="ghost"
              size="sm"
              onClick={() => { trackEvent('clear_selection', 'authors'); clearSelection(); }}
              data-testid="button-clear-selection"
            >
              <X className="h-4 w-4 mr-1" />
              Clear
            </Button>
            
            <Button
              size="sm"
              onClick={() => { trackEvent('analyze_collaboration', 'authors', 'author_based'); handleAnalyzeCollaboration(); }}
              disabled={selectedAuthorIds.size < 2 || collaborationMutation.isPending}
              data-testid="button-analyze-collaboration"
            >
              {collaborationMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-1 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4 mr-1" />
              )}
              Analyze Collaboration
            </Button>
          </div>
        </div>
      )}

      <CollaborationModal
        isOpen={isCollaborationModalOpen}
        onClose={() => setIsCollaborationModalOpen(false)}
        analysis={collaborationAnalysis}
        isLoading={collaborationMutation.isPending}
        error={collaborationError}
        selectedAuthors={selectedAuthors}
        onRetry={handleAnalyzeCollaboration}
      />

      <Dialog open={isHeadlineCollabModalOpen} onOpenChange={setIsHeadlineCollabModalOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-purple-600" />
              Collaboration Opportunities
            </DialogTitle>
            <DialogDescription>
              AI-powered analysis of potential collaborations based on current headlines across newsrooms.
            </DialogDescription>
          </DialogHeader>
          
          {headlineCollabMutation.isPending ? (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-purple-600 mb-4" />
              <p className="text-muted-foreground">Analyzing headlines for collaboration opportunities...</p>
            </div>
          ) : headlineCollabData ? (
            <div className="flex-1 overflow-y-auto pr-2">
              {headlineCollabData.summary && (
                <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg p-4 mb-4 prose prose-sm dark:prose-invert max-w-none prose-headings:text-purple-800 dark:prose-headings:text-purple-200 prose-headings:mt-2 prose-headings:mb-2 prose-p:my-2">
                  <ReactMarkdown>{headlineCollabData.summary}</ReactMarkdown>
                </div>
              )}
              
              {headlineCollabData.opportunities.length > 0 ? (
                <div className="space-y-4">
                  {headlineCollabData.opportunities.map((opp, index) => (
                    <Card key={index} className="border-l-4 border-l-purple-500">
                      <CardContent className="p-4">
                        <h4 className="font-semibold text-lg mb-2">{opp.topic}</h4>
                        <div className="flex flex-wrap gap-2 mb-3">
                          {opp.feedsInvolved.map((feed, i) => (
                            <Badge key={i} variant="secondary" className="bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200">
                              {feed}
                            </Badge>
                          ))}
                        </div>
                        <p className="text-sm text-muted-foreground mb-2">{opp.opportunity}</p>
                        <p className="text-xs font-medium text-purple-600 dark:text-purple-400">
                          Impact: {opp.impact}
                        </p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  No collaboration opportunities found at this time.
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              Click "Find a Collaboration" to discover opportunities.
            </div>
          )}
        </DialogContent>
      </Dialog>
      
      <ChatWidget />
    </div>
  );
}
