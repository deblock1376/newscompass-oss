import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DragDropContext, Droppable, Draggable } from "react-beautiful-dnd";
import { GripVertical, LogOut, Calendar, ExternalLink, Image as ImageIcon, Trash2, Plus, RefreshCcw, Edit, Globe, Tags, Sparkles, Mail, Copy, Check, Pencil, X, Users, Settings, Palette } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { type Article, type Source, type Section, type AiPrompt, type SiteConfig, type Category, DEFAULT_AI_PROMPTS } from "@shared/schema";
import { formatDistanceToNow, format, subDays } from "date-fns";
import SourceManagerModal from "@/components/source-manager-modal";
import { useToast } from "@/hooks/use-toast";
import { useSources } from "@/hooks/use-sources";
import { Textarea } from "@/components/ui/textarea";
import { trackEvent } from "@/lib/analytics";
import ReactMarkdown from "react-markdown";

export default function AdminPage() {
  const [password, setPassword] = useState("");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authError, setAuthError] = useState("");
  const [isSourceManagerOpen, setIsSourceManagerOpen] = useState(false);
  const [editingSource, setEditingSource] = useState<Source | null>(null);
  const [activeTab, setActiveTab] = useState("articles");
  const [editingCategoriesArticle, setEditingCategoriesArticle] = useState<Article | null>(null);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [isSectionFormOpen, setIsSectionFormOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<Section | null>(null);
  const [sectionFormData, setSectionFormData] = useState({ name: "", slug: "", description: "", hidden: false, showImages: false });
  const [managingSourcesForSection, setManagingSourcesForSection] = useState<Section | null>(null);
  const [selectedSourcesForSection, setSelectedSourcesForSection] = useState<string[]>([]);
  const [articleUrl, setArticleUrl] = useState("");
  const [selectedSourceForUrl, setSelectedSourceForUrl] = useState<string>("");
  const [editedPrompts, setEditedPrompts] = useState<Record<string, string>>({});
  const [selectedSectionForOrdering, setSelectedSectionForOrdering] = useState<string>("");
  const [isReorderingArticles, setIsReorderingArticles] = useState(false);
  const [orderedSectionArticles, setOrderedSectionArticles] = useState<Article[]>([]);
  const [showImagePreviews, setShowImagePreviews] = useState(false);
  const [isNewsletterOpen, setIsNewsletterOpen] = useState(false);
  const [newsletterContent, setNewsletterContent] = useState<{ newsletter: string; subject: string; previewText: string } | null>(null);
  const [copiedNewsletter, setCopiedNewsletter] = useState(false);
  const [editingTitleArticleId, setEditingTitleArticleId] = useState<string | null>(null);
  const [editedTitleValue, setEditedTitleValue] = useState("");
  const [newsletterCategory, setNewsletterCategory] = useState<string>("");
  const [isBlueSkyOpen, setIsBlueSkyOpen] = useState(false);
  const [blueSkyContent, setBlueSkyContent] = useState<{ post: string; articleIds: string[]; collaborationMentioned: string } | null>(null);
  const [copiedBlueSky, setCopiedBlueSky] = useState(false);
  const [isSharedReportingOpen, setIsSharedReportingOpen] = useState(false);
  const [isTopicSelectionOpen, setIsTopicSelectionOpen] = useState(false);
  const [sharedReportingTopics, setSharedReportingTopics] = useState<Array<{
    id: string;
    name: string;
    description: string;
    newsrooms: string[];
    articleCount: number;
    articleIds: string[];
  }>>([]);
  const [selectedTopic, setSelectedTopic] = useState<{
    id: string;
    name: string;
    articleIds: string[];
  } | null>(null);
  const [sharedReportingContent, setSharedReportingContent] = useState<{
    title: string;
    content: string;
    summary: string;
    topicIdentified: string;
    sourcesUsed: Array<{ name: string; articleTitle: string; url: string }>;
    suggestedCategories: string[];
  } | null>(null);
  const [sharedReportingImageUrl, setSharedReportingImageUrl] = useState("");
  const [siteSettings, setSiteSettings] = useState({
    siteName: "",
    siteTagline: "",
    siteDescription: "",
    logoUrl: "",
    primaryColor: "#22c55e",
    sourceDiversity: true
  });
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [newCategoryForm, setNewCategoryForm] = useState({ name: "", slug: "", emoji: "📰", color: "#6b7280" });
  const [selectedArticleIds, setSelectedArticleIds] = useState<Set<string>>(new Set());
  const [isGeneratingFromSelected, setIsGeneratingFromSelected] = useState(false);
  const [articleCategoryFilter, setArticleCategoryFilter] = useState<string>("all");
  const [articlePublisherFilter, setArticlePublisherFilter] = useState<string>("all");
  const { toast } = useToast();

  // Check if already authenticated on page load
  useEffect(() => {
    checkAuthStatus();
  }, []);

  const checkAuthStatus = async () => {
    try {
      const response = await fetch("/api/admin/articles", { credentials: "include" });
      if (response.ok) {
        setIsAuthenticated(true);
      }
    } catch (error) {
      // Not authenticated
    }
  };

  const { data: articles, isLoading } = useQuery<Article[]>({
    queryKey: ["/api/admin/articles"],
    enabled: isAuthenticated,
  });

  const { data: sources, isLoading: sourcesLoading } = useSources();

  const { data: sections, isLoading: sectionsLoading } = useQuery<Section[]>({
    queryKey: ["/api/sections"],
    enabled: isAuthenticated,
  });

  const { data: aiPrompts, isLoading: promptsLoading } = useQuery<AiPrompt[]>({
    queryKey: ["/api/admin/prompts"],
    enabled: isAuthenticated,
  });

  const { data: sectionArticles, isLoading: sectionArticlesLoading } = useQuery<Article[]>({
    queryKey: [`/api/sections/${selectedSectionForOrdering}/articles`],
    enabled: isAuthenticated && !!selectedSectionForOrdering,
  });

  const { data: siteConfig } = useQuery<SiteConfig>({
    queryKey: ["/api/config"],
    enabled: isAuthenticated,
  });

  const { data: dbCategories, isLoading: categoriesLoading } = useQuery<Category[]>({
    queryKey: ["/api/categories"],
    enabled: isAuthenticated,
  });

  // Update ordered articles when section articles change
  useEffect(() => {
    if (sectionArticles) {
      setOrderedSectionArticles(sectionArticles);
    }
  }, [sectionArticles]);

  // Sync site settings form with fetched config
  useEffect(() => {
    if (siteConfig) {
      setSiteSettings({
        siteName: siteConfig.siteName || "",
        siteTagline: siteConfig.siteTagline || "",
        siteDescription: siteConfig.siteDescription || "",
        logoUrl: siteConfig.logoUrl || "",
        primaryColor: siteConfig.primaryColor || "#22c55e",
        sourceDiversity: siteConfig.sourceDiversity !== false
      });
    }
  }, [siteConfig]);

  const authMutation = useMutation({
    mutationFn: async (password: string) => {
      const response = await apiRequest("POST", "/api/admin/auth", { password });
      return response.json();
    },
    onSuccess: () => {
      setIsAuthenticated(true);
      setAuthError("");
      queryClient.invalidateQueries({ queryKey: ["/api/admin/articles"] });
    },
    onError: () => {
      setAuthError("Invalid password");
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/admin/logout", {});
      return response.json();
    },
    onSuccess: () => {
      setIsAuthenticated(false);
      queryClient.clear();
    },
  });

  const reorderMutation = useMutation({
    mutationFn: async (articleOrders: Array<{ id: string; displayOrder: number }>) => {
      const response = await apiRequest("POST", "/api/admin/reorder", { articleOrders });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/articles"] });
      queryClient.invalidateQueries({ queryKey: ["/api/articles"] });
    },
  });

  const toggleImageMutation = useMutation({
    mutationFn: async ({ articleId, showImage }: { articleId: string; showImage: boolean }) => {
      const response = await apiRequest("POST", "/api/admin/article/toggle-image", { 
        articleId, 
        showImage 
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/articles"] });
      queryClient.invalidateQueries({ queryKey: ["/api/articles"] });
    },
  });

  const deleteArticleMutation = useMutation({
    mutationFn: async (articleId: string) => {
      const response = await apiRequest("DELETE", `/api/admin/articles/${articleId}`);
      return response.ok;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/articles"] });
      queryClient.invalidateQueries({ queryKey: ["/api/articles"] });
    },
  });

  const scrapeMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/scrape"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/articles"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/articles"] });
      toast({
        title: "Success",
        description: "Articles scraped successfully from all sources",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to scrape articles",
        variant: "destructive",
      });
    },
  });

  const newsletterMutation = useMutation({
    mutationFn: async (category?: string) => {
      // Only include category in the payload if it's a valid non-empty value (not "all" or empty)
      const payload = category && category !== "all" ? { category } : {};
      const response = await apiRequest("POST", "/api/admin/newsletter", payload);
      return response.json();
    },
    onSuccess: (data) => {
      setNewsletterContent(data);
      setIsNewsletterOpen(true);
      toast({
        title: "Newsletter Generated",
        description: newsletterCategory ? `Your ${newsletterCategory} newsletter is ready` : "Your newsletter is ready to copy",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to generate newsletter",
        variant: "destructive",
      });
    },
  });

  const copyNewsletter = async () => {
    if (newsletterContent) {
      await navigator.clipboard.writeText(newsletterContent.newsletter);
      setCopiedNewsletter(true);
      setTimeout(() => setCopiedNewsletter(false), 2000);
      toast({
        title: "Copied!",
        description: "Newsletter copied to clipboard",
      });
    }
  };

  const blueSkyMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/admin/bluesky-post");
      return response.json();
    },
    onSuccess: (data) => {
      setBlueSkyContent(data);
      setIsBlueSkyOpen(true);
      toast({
        title: "BlueSky Post Generated",
        description: "Your post is ready to copy",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to generate BlueSky post",
        variant: "destructive",
      });
    },
  });

  const copyBlueSky = async () => {
    if (blueSkyContent) {
      await navigator.clipboard.writeText(blueSkyContent.post);
      setCopiedBlueSky(true);
      setTimeout(() => setCopiedBlueSky(false), 2000);
      toast({
        title: "Copied!",
        description: "BlueSky post copied to clipboard",
      });
    }
  };

  const discoverTopicsMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/admin/shared-reporting/topics");
      return response.json();
    },
    onSuccess: (data) => {
      setSharedReportingTopics(data.topics || []);
      setSelectedTopic(null);
      setIsTopicSelectionOpen(true);
      if (!data.topics || data.topics.length === 0) {
        toast({
          title: "No Topics Found",
          description: "Could not identify distinct topics from recent articles.",
          variant: "destructive",
        });
      }
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to discover topics",
        variant: "destructive",
      });
    },
  });

  const sharedReportingMutation = useMutation({
    mutationFn: async (params?: { topic?: string; articleIds?: string[] }) => {
      const response = await apiRequest("POST", "/api/admin/shared-reporting", params || {});
      return response.json();
    },
    onSuccess: (data) => {
      setSharedReportingContent(data);
      setSharedReportingImageUrl("");
      setIsTopicSelectionOpen(false);
      setIsSharedReportingOpen(true);
      setSelectedTopic(null);
      toast({
        title: "Article Generated",
        description: `Found shared reporting on: ${data.topicIdentified}`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to generate shared reporting article",
        variant: "destructive",
      });
    },
  });

  const saveSharedReportingMutation = useMutation({
    mutationFn: async (articleData: {
      title: string;
      content: string;
      summary: string;
      categories: string[];
      imageUrl: string | null;
    }) => {
      const response = await apiRequest("POST", "/api/admin/shared-reporting/save", articleData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/articles"] });
      queryClient.invalidateQueries({ queryKey: ["/api/articles"] });
      setIsSharedReportingOpen(false);
      setSharedReportingContent(null);
      setSharedReportingImageUrl("");
      toast({
        title: "Article Saved",
        description: "Shared reporting article has been saved successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save shared reporting article",
        variant: "destructive",
      });
    },
  });

  const updateSiteConfigMutation = useMutation({
    mutationFn: async (config: typeof siteSettings) => {
      const response = await apiRequest("PUT", "/api/admin/config", config);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/config"] });
      toast({
        title: "Success",
        description: "Site settings updated successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update site settings",
        variant: "destructive",
      });
    },
  });

  const createCategoryMutation = useMutation({
    mutationFn: async (category: typeof newCategoryForm) => {
      const response = await apiRequest("POST", "/api/admin/categories", category);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/categories"] });
      setNewCategoryForm({ name: "", slug: "", emoji: "📰", color: "#6b7280" });
      toast({
        title: "Success",
        description: "Category created successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create category",
        variant: "destructive",
      });
    },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: async ({ id, ...updates }: { id: string } & Partial<Category>) => {
      const response = await apiRequest("PUT", `/api/admin/categories/${id}`, updates);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/categories"] });
      setEditingCategory(null);
      toast({
        title: "Success",
        description: "Category updated successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update category",
        variant: "destructive",
      });
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/admin/categories/${id}`);
      return response.ok;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/categories"] });
      toast({
        title: "Success",
        description: "Category deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete category",
        variant: "destructive",
      });
    },
  });

  const deleteSourceMutation = useMutation({
    mutationFn: async (sourceId: string) => {
      const response = await apiRequest("DELETE", `/api/sources/${sourceId}`);
      return response.ok;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sources"] });
      toast({
        title: "Success",
        description: "Source deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete source",
        variant: "destructive",
      });
    },
  });

  const updateAuthorCategoriesMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/admin/update-author-categories");
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Success",
        description: data.message || "Author categories updated",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update author categories",
        variant: "destructive",
      });
    },
  });

  const updateCategoriesMutation = useMutation({
    mutationFn: async ({ articleId, categories }: { articleId: string; categories: string[] }) => {
      const response = await apiRequest("POST", "/api/admin/article/update-categories", { 
        articleId, 
        categories 
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/articles"] });
      queryClient.invalidateQueries({ queryKey: ["/api/articles"] });
      toast({
        title: "Success",
        description: "Categories updated successfully",
      });
      setEditingCategoriesArticle(null);
      setSelectedCategories([]);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update categories",
        variant: "destructive",
      });
    },
  });

  const updateTitleMutation = useMutation({
    mutationFn: async ({ articleId, customTitle }: { articleId: string; customTitle: string | null }) => {
      const response = await apiRequest("POST", "/api/admin/article/update-title", { 
        articleId, 
        customTitle 
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/articles"] });
      queryClient.invalidateQueries({ queryKey: ["/api/articles"] });
      toast({
        title: "Success",
        description: "Headline updated successfully",
      });
      setEditingTitleArticleId(null);
      setEditedTitleValue("");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update headline",
        variant: "destructive",
      });
    },
  });

  // Section mutations
  const createSectionMutation = useMutation({
    mutationFn: async (data: { name: string; slug: string; description?: string; hidden?: boolean; showImages?: boolean }) => {
      const response = await apiRequest("POST", "/api/sections", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sections"] });
      toast({
        title: "Success",
        description: "Section created successfully",
      });
      setIsSectionFormOpen(false);
      setSectionFormData({ name: "", slug: "", description: "", hidden: false, showImages: false });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create section",
        variant: "destructive",
      });
    },
  });

  const updateSectionMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: { name?: string; slug?: string; description?: string; hidden?: boolean; showImages?: boolean } }) => {
      const response = await apiRequest("PUT", `/api/sections/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sections"] });
      toast({
        title: "Success",
        description: "Section updated successfully",
      });
      setEditingSection(null);
      setIsSectionFormOpen(false);
      setSectionFormData({ name: "", slug: "", description: "", hidden: false, showImages: false });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update section",
        variant: "destructive",
      });
    },
  });

  const deleteSectionMutation = useMutation({
    mutationFn: async (sectionId: string) => {
      const response = await apiRequest("DELETE", `/api/sections/${sectionId}`);
      return response.ok;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sections"] });
      toast({
        title: "Success",
        description: "Section deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete section",
        variant: "destructive",
      });
    },
  });

  const assignSourceMutation = useMutation({
    mutationFn: async ({ sectionId, sourceId }: { sectionId: string; sourceId: string }) => {
      const response = await apiRequest("POST", `/api/sections/${sectionId}/sources/${sourceId}`, {});
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sections"] });
      toast({
        title: "Success",
        description: "Source assigned to section",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to assign source",
        variant: "destructive",
      });
    },
  });

  const removeSourceMutation = useMutation({
    mutationFn: async ({ sectionId, sourceId }: { sectionId: string; sourceId: string }) => {
      const response = await apiRequest("DELETE", `/api/sections/${sectionId}/sources/${sourceId}`);
      return response.ok;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sections"] });
      toast({
        title: "Success",
        description: "Source removed from section",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to remove source",
        variant: "destructive",
      });
    },
  });

  const importUrlMutation = useMutation({
    mutationFn: async ({ url, sourceId }: { url: string; sourceId?: string }) => {
      const response = await apiRequest("POST", "/api/scrape/url", { url, sourceId });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/articles"] });
      queryClient.invalidateQueries({ queryKey: ["/api/articles"] });
      toast({
        title: "Success",
        description: "Article imported successfully and auto-categorized with AI",
      });
      setArticleUrl("");
      setSelectedSourceForUrl("");
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to import article",
        variant: "destructive",
      });
    },
  });

  const updatePromptMutation = useMutation({
    mutationFn: async ({ key, promptText }: { key: string; promptText: string }) => {
      const response = await apiRequest("PUT", `/api/admin/prompts/${key}`, { promptText });
      return response.json();
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/prompts"] });
      toast({
        title: "Success",
        description: "AI prompt updated successfully",
      });
      // Only remove the saved prompt from editedPrompts, preserve others
      setEditedPrompts(prev => {
        const newEdited = { ...prev };
        delete newEdited[variables.key];
        return newEdited;
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update prompt",
        variant: "destructive",
      });
    },
  });

  const saveSectionArticleOrderMutation = useMutation({
    mutationFn: async (articleOrders: Array<{ articleId: string; displayOrder: number }>) => {
      if (!selectedSectionForOrdering) throw new Error("No section selected");
      return apiRequest("PUT", `/api/sections/${selectedSectionForOrdering}/article-order`, { articleOrders });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/sections/${selectedSectionForOrdering}/articles`] });
      toast({
        title: "Success",
        description: "Article order saved successfully",
      });
      setIsReorderingArticles(false);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save article order",
        variant: "destructive",
      });
    },
  });

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    trackEvent('login_attempt', 'admin', 'login_button');
    authMutation.mutate(password);
  };

  const handleEditCategories = (article: Article) => {
    setEditingCategoriesArticle(article);
    setSelectedCategories(article.categories || []);
  };

  const handleSaveCategories = () => {
    if (!editingCategoriesArticle) return;
    updateCategoriesMutation.mutate({
      articleId: editingCategoriesArticle.id,
      categories: selectedCategories
    });
  };

  const handleToggleCategory = (category: string) => {
    setSelectedCategories(prev => 
      prev.includes(category)
        ? prev.filter(c => c !== category)
        : [...prev, category]
    );
  };

  const handleDragEnd = (result: any) => {
    if (!result.destination || !articles) return;

    const reorderedArticles = Array.from(articles);
    const [removed] = reorderedArticles.splice(result.source.index, 1);
    reorderedArticles.splice(result.destination.index, 0, removed);

    const articleOrders = reorderedArticles.map((article, index) => ({
      id: article.id,
      displayOrder: index,
    }));

    reorderMutation.mutate(articleOrders);
  };

  const handleOrderChange = (articleId: string, newPosition: number) => {
    if (!articles) return;
    
    // Validate the new position
    const position = Math.max(1, Math.min(newPosition, articles.length));
    const currentIndex = articles.findIndex(a => a.id === articleId);
    
    if (currentIndex === -1 || position === currentIndex + 1) return;
    
    // Create new order
    const reorderedArticles = Array.from(articles);
    const [removed] = reorderedArticles.splice(currentIndex, 1);
    reorderedArticles.splice(position - 1, 0, removed);

    const articleOrders = reorderedArticles.map((article, index) => ({
      id: article.id,
      displayOrder: index,
    }));

    reorderMutation.mutate(articleOrders);
  };

  const handleSectionArticleDragEnd = (result: any) => {
    if (!result.destination) return;

    const items = Array.from(orderedSectionArticles);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);

    setOrderedSectionArticles(items);
  };

  const handleSaveSectionArticleOrder = () => {
    const articleOrders = orderedSectionArticles.map((article, index) => ({
      articleId: article.id,
      displayOrder: index,
    }));
    saveSectionArticleOrderMutation.mutate(articleOrders);
  };

  const handleCancelSectionArticleReorder = () => {
    setIsReorderingArticles(false);
    if (sectionArticles) {
      setOrderedSectionArticles(sectionArticles);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-center">Admin Access</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <Input
                  type="password"
                  placeholder="Enter admin password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  data-testid="input-admin-password"
                />
                {authError && (
                  <p className="text-sm text-destructive mt-1">{authError}</p>
                )}
              </div>
              <Button
                type="submit"
                className="w-full"
                disabled={authMutation.isPending}
                data-testid="button-admin-login"
              >
                {authMutation.isPending ? "Authenticating..." : "Login"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b border-border bg-card">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-2xl font-bold text-primary">Admin Panel</h1>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                className="bg-green-600 hover:bg-green-700 text-white border-green-600 hover:border-green-700"
                onClick={() => { trackEvent('scrape_articles', 'admin', 'gather_button'); scrapeMutation.mutate(); }}
                disabled={scrapeMutation.isPending}
                data-testid="button-scrape"
              >
                <RefreshCcw className={`h-4 w-4 mr-2 ${scrapeMutation.isPending ? 'animate-spin' : ''}`} />
                {scrapeMutation.isPending ? "Gathering..." : "Gather"}
              </Button>
              <div className="flex items-center gap-1">
                <Select value={newsletterCategory || "all"} onValueChange={setNewsletterCategory} disabled={categoriesLoading}>
                  <SelectTrigger className="w-[160px] h-9" data-testid="select-newsletter-category">
                    <SelectValue placeholder={categoriesLoading ? "Loading..." : "All Categories"} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {!categoriesLoading && dbCategories && dbCategories.length > 0 ? (
                      dbCategories.map((cat) => (
                        <SelectItem key={cat.id} value={cat.name} data-testid={`newsletter-category-${cat.slug}`}>
                          {cat.emoji} {cat.name}
                        </SelectItem>
                      ))
                    ) : !categoriesLoading ? (
                      <SelectItem value="_none" disabled>No categories defined</SelectItem>
                    ) : null}
                  </SelectContent>
                </Select>
                <Button
                  variant="outline"
                  className="bg-blue-600 hover:bg-blue-700 text-white border-blue-600 hover:border-blue-700"
                  onClick={() => { trackEvent('generate_newsletter', 'admin', newsletterCategory || 'all'); newsletterMutation.mutate(newsletterCategory && newsletterCategory !== "all" ? newsletterCategory : undefined); }}
                  disabled={newsletterMutation.isPending || categoriesLoading}
                  data-testid="button-newsletter"
                >
                  <Mail className={`h-4 w-4 mr-2 ${newsletterMutation.isPending ? 'animate-pulse' : ''}`} />
                  {newsletterMutation.isPending ? "Generating..." : "Newsletter"}
                </Button>
              </div>
              <Button
                variant="outline"
                className="bg-sky-500 hover:bg-sky-600 text-white border-sky-500 hover:border-sky-600"
                onClick={() => { trackEvent('generate_bluesky_post', 'admin', 'bluesky_button'); blueSkyMutation.mutate(); }}
                disabled={blueSkyMutation.isPending}
                data-testid="button-bluesky"
              >
                <Globe className={`h-4 w-4 mr-2 ${blueSkyMutation.isPending ? 'animate-pulse' : ''}`} />
                {blueSkyMutation.isPending ? "Generating..." : "BlueSky"}
              </Button>
              <Button
                variant="outline"
                className="bg-purple-600 hover:bg-purple-700 text-white border-purple-600 hover:border-purple-700"
                onClick={() => { trackEvent('generate_shared_reporting', 'admin', 'shared_reporting_button'); discoverTopicsMutation.mutate(); }}
                disabled={discoverTopicsMutation.isPending || sharedReportingMutation.isPending}
                data-testid="button-shared-reporting"
              >
                <Users className={`h-4 w-4 mr-2 ${discoverTopicsMutation.isPending ? 'animate-pulse' : ''}`} />
                {discoverTopicsMutation.isPending ? "Finding Topics..." : sharedReportingMutation.isPending ? "Generating..." : "Shared Reporting"}
              </Button>
              <Button
                variant="outline"
                onClick={() => { trackEvent('logout', 'admin', 'logout_button'); logoutMutation.mutate(); }}
                disabled={logoutMutation.isPending}
                data-testid="button-admin-logout"
              >
                <LogOut className="h-4 w-4 mr-2" />
                Logout
              </Button>
            </div>
          </div>
          
          <Tabs value={activeTab} onValueChange={(tab) => { trackEvent('tab_change', 'admin', tab); setActiveTab(tab); }} className="w-full">
            <TabsList className="grid w-full grid-cols-6 max-w-6xl">
              <TabsTrigger value="articles" data-testid="tab-articles">Articles</TabsTrigger>
              <TabsTrigger value="sources" data-testid="tab-sources">Sources</TabsTrigger>
              <TabsTrigger value="sections" data-testid="tab-sections">Sections</TabsTrigger>
              <TabsTrigger value="prompts" data-testid="tab-prompts">Prompts</TabsTrigger>
              <TabsTrigger value="article-order" data-testid="tab-article-order">Article Order</TabsTrigger>
              <TabsTrigger value="settings" data-testid="tab-settings">Settings</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>

      <div className="max-w-6xl mx-auto p-4">
        <Tabs value={activeTab} onValueChange={(tab) => { trackEvent('tab_change', 'admin', tab); setActiveTab(tab); }} className="w-full">
          <TabsContent value="articles" className="mt-0">
        <div className="space-y-6">
          {/* URL Import Section */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Plus className="h-4 w-4" />
                Import Article from URL
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="article-url">Article URL</Label>
                <Input
                  id="article-url"
                  placeholder="https://example.com/article"
                  value={articleUrl}
                  onChange={(e) => setArticleUrl(e.target.value)}
                  data-testid="input-article-url"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="source-selector">Select Source (Optional)</Label>
                <Select value={selectedSourceForUrl} onValueChange={setSelectedSourceForUrl}>
                  <SelectTrigger id="source-selector" data-testid="select-source-for-url">
                    <SelectValue placeholder="Auto-detect source..." />
                  </SelectTrigger>
                  <SelectContent>
                    {sources?.map((source) => (
                      <SelectItem key={source.id} value={source.id} data-testid={`source-option-${source.id}`}>
                        {source.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                onClick={() => { trackEvent('import_article', 'admin'); importUrlMutation.mutate({ url: articleUrl, sourceId: selectedSourceForUrl || undefined }); }}
                disabled={!articleUrl || importUrlMutation.isPending}
                data-testid="button-import-url"
              >
                {importUrlMutation.isPending ? "Importing..." : "Import Article"}
              </Button>
            </CardContent>
          </Card>

          {/* Existing Articles Section */}
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold mb-1">Manage Articles</h2>
              <p className="text-sm text-muted-foreground">
                View and manage imported articles. Select articles with checkboxes to generate a shared report.
              </p>
            </div>
            <div className="flex flex-col items-end gap-1">
              <div className="flex items-center gap-2">
                <Label htmlFor="article-publisher-filter" className="text-sm whitespace-nowrap">Publisher:</Label>
                <Select value={articlePublisherFilter} onValueChange={setArticlePublisherFilter}>
                  <SelectTrigger id="article-publisher-filter" className="w-[180px]" data-testid="select-article-publisher-filter">
                    <SelectValue placeholder="All Publishers" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Publishers</SelectItem>
                    {sources?.map((source) => (
                      <SelectItem key={source.id} value={source.id} data-testid={`publisher-filter-${source.id}`}>
                        {source.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Label htmlFor="article-category-filter" className="text-sm whitespace-nowrap">Topic:</Label>
                <Select value={articleCategoryFilter} onValueChange={setArticleCategoryFilter}>
                  <SelectTrigger id="article-category-filter" className="w-[180px]" data-testid="select-article-category-filter">
                    <SelectValue placeholder="All Topics" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Topics</SelectItem>
                    {dbCategories?.map((category) => (
                      <SelectItem key={category.id} value={category.name} data-testid={`category-filter-${category.slug}`}>
                        {category.emoji} {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {(articleCategoryFilter !== "all" || articlePublisherFilter !== "all") && (
                <span className="text-xs text-muted-foreground">Drag to reorder is disabled while filtering</span>
              )}
            </div>
          </div>

          {/* Selected Articles Bar */}
          {selectedArticleIds.size > 0 && (
            <Card className="mb-4 bg-primary/5 border-primary/20">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Badge variant="secondary" className="text-sm">
                      {selectedArticleIds.size} article{selectedArticleIds.size !== 1 ? 's' : ''} selected
                    </Badge>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedArticleIds(new Set())}
                    >
                      Clear selection
                    </Button>
                  </div>
                  <Button
                    onClick={async () => {
                      if (selectedArticleIds.size < 2) {
                        toast({
                          title: "Not enough articles",
                          description: "Please select at least 2 articles to generate a shared report.",
                          variant: "destructive"
                        });
                        return;
                      }
                      setIsGeneratingFromSelected(true);
                      try {
                        const response = await apiRequest("POST", "/api/admin/shared-reporting", {
                          articleIds: Array.from(selectedArticleIds)
                        });
                        const data = await response.json();
                        if (!response.ok) {
                          throw new Error(data.message || "Failed to generate shared report");
                        }
                        setSharedReportingContent(data);
                        setIsSharedReportingOpen(true);
                        setSelectedArticleIds(new Set());
                        toast({
                          title: "Shared Report Generated",
                          description: `Generated report from ${selectedArticleIds.size} selected articles.`
                        });
                      } catch (error: any) {
                        toast({
                          title: "Error",
                          description: error.message || "Failed to generate shared report",
                          variant: "destructive"
                        });
                      } finally {
                        setIsGeneratingFromSelected(false);
                      }
                    }}
                    disabled={isGeneratingFromSelected || selectedArticleIds.size < 2}
                    className="gap-2"
                  >
                    <Sparkles className="h-4 w-4" />
                    {isGeneratingFromSelected ? "Generating..." : "Generate Shared Report"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

        {isLoading ? (
          <div className="text-center py-8">Loading articles...</div>
        ) : !articles?.length ? (
          <div className="text-center py-8 text-muted-foreground">
            No articles found.
          </div>
        ) : (
          <DragDropContext onDragEnd={handleDragEnd}>
            <Droppable droppableId="articles">
              {(provided) => (
                <div
                  {...provided.droppableProps}
                  ref={provided.innerRef}
                  className="space-y-3"
                >
                  {articles
                    .filter((article) => {
                      if (articlePublisherFilter !== "all" && article.sourceId !== articlePublisherFilter) return false;
                      if (articleCategoryFilter === "all") return true;
                      return article.categories?.includes(articleCategoryFilter);
                    })
                    .map((article, index) => (
                    <Draggable key={article.id} draggableId={article.id} index={index} isDragDisabled={articleCategoryFilter !== "all" || articlePublisherFilter !== "all"}>
                      {(provided, snapshot) => (
                        <Card
                          ref={provided.innerRef}
                          {...provided.draggableProps}
                          className={`transition-shadow ${
                            snapshot.isDragging ? "shadow-lg" : ""
                          }`}
                          data-testid={`article-card-${article.id}`}
                        >
                          <CardContent className="p-4">
                            <div className="flex items-start gap-4">
                              <div className="flex items-center gap-2">
                                {(() => {
                                  const thirtyDaysAgo = subDays(new Date(), 30);
                                  const articleDate = article.publishedAt ? new Date(article.publishedAt) : null;
                                  const isWithin30Days = articleDate && articleDate >= thirtyDaysAgo;
                                  return (
                                    <Checkbox
                                      checked={selectedArticleIds.has(article.id)}
                                      onCheckedChange={(checked) => {
                                        const newSelected = new Set(selectedArticleIds);
                                        if (checked) {
                                          newSelected.add(article.id);
                                        } else {
                                          newSelected.delete(article.id);
                                        }
                                        setSelectedArticleIds(newSelected);
                                      }}
                                      onClick={(e) => e.stopPropagation()}
                                      data-testid={`checkbox-select-article-${article.id}`}
                                      className="mt-1"
                                      disabled={!isWithin30Days}
                                      title={!isWithin30Days ? "Only articles from the past 30 days can be selected for shared reports" : undefined}
                                    />
                                  );
                                })()}
                                <div
                                  {...provided.dragHandleProps}
                                  className="mt-1 text-muted-foreground hover:text-primary cursor-grab active:cursor-grabbing"
                                >
                                  <GripVertical className="h-5 w-5" />
                                </div>
                              </div>
                              
                              {article.imageUrl && (
                                <div className="flex-shrink-0">
                                  <div className="w-24 h-24 rounded overflow-hidden bg-muted border border-border">
                                    <img 
                                      src={article.imageUrl} 
                                      alt={article.title}
                                      className="w-full h-full object-cover"
                                      onError={(e) => {
                                        e.currentTarget.style.display = 'none';
                                        e.currentTarget.parentElement!.innerHTML = '<div class="w-full h-full flex items-center justify-center text-muted-foreground"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg></div>';
                                      }}
                                    />
                                  </div>
                                </div>
                              )}
                              
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-4">
                                  <div className="flex-1">
                                    {editingTitleArticleId === article.id ? (
                                      <div className="mb-2">
                                        <div className="flex items-center gap-2 mb-1">
                                          <Input
                                            value={editedTitleValue}
                                            onChange={(e) => setEditedTitleValue(e.target.value)}
                                            placeholder="Enter custom headline..."
                                            className="flex-1"
                                            autoFocus
                                            data-testid={`input-edit-title-${article.id}`}
                                            onKeyDown={(e) => {
                                              if (e.key === 'Enter') {
                                                updateTitleMutation.mutate({
                                                  articleId: article.id,
                                                  customTitle: editedTitleValue.trim() || null
                                                });
                                              } else if (e.key === 'Escape') {
                                                setEditingTitleArticleId(null);
                                                setEditedTitleValue("");
                                              }
                                            }}
                                          />
                                          <Button
                                            size="sm"
                                            onClick={() => {
                                              updateTitleMutation.mutate({
                                                articleId: article.id,
                                                customTitle: editedTitleValue.trim() || null
                                              });
                                            }}
                                            disabled={updateTitleMutation.isPending}
                                            data-testid={`button-save-title-${article.id}`}
                                          >
                                            <Check className="h-4 w-4" />
                                          </Button>
                                          <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => {
                                              setEditingTitleArticleId(null);
                                              setEditedTitleValue("");
                                            }}
                                            data-testid={`button-cancel-title-${article.id}`}
                                          >
                                            <X className="h-4 w-4" />
                                          </Button>
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                          Original: {article.title}
                                          {article.customTitle && " • Clear the field to remove custom headline"}
                                        </p>
                                      </div>
                                    ) : (
                                      <div className="flex items-start gap-2 mb-1">
                                        <h3 className="font-medium text-foreground line-clamp-2 flex-1">
                                          {article.customTitle || article.title}
                                          {article.customTitle && (
                                            <span className="ml-2 text-xs text-blue-500 font-normal">(edited)</span>
                                          )}
                                        </h3>
                                        <Button
                                          variant="ghost"
                                          size="sm"
                                          className="h-6 w-6 p-0 flex-shrink-0"
                                          onClick={() => {
                                            setEditingTitleArticleId(article.id);
                                            setEditedTitleValue(article.customTitle || article.title);
                                          }}
                                          title="Edit headline"
                                          data-testid={`button-edit-title-${article.id}`}
                                        >
                                          <Pencil className="h-3 w-3" />
                                        </Button>
                                      </div>
                                    )}
                                    
                                    <div className="flex items-center gap-2 mb-2">
                                      <div className="flex items-center gap-1.5">
                                        <Label htmlFor={`order-${article.id}`} className="text-xs text-muted-foreground">
                                          Position:
                                        </Label>
                                        <Input
                                          id={`order-${article.id}`}
                                          type="number"
                                          min="1"
                                          max={articles.length}
                                          defaultValue={index + 1}
                                          key={`${article.id}-${index}`}
                                          onBlur={(e) => {
                                            const newPos = parseInt(e.target.value);
                                            if (!isNaN(newPos) && newPos !== index + 1) {
                                              handleOrderChange(article.id, newPos);
                                            }
                                          }}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                              const newPos = parseInt(e.currentTarget.value);
                                              if (!isNaN(newPos) && newPos !== index + 1) {
                                                handleOrderChange(article.id, newPos);
                                              }
                                            }
                                          }}
                                          className="w-16 h-7 text-xs text-center"
                                          data-testid={`input-order-${article.id}`}
                                        />
                                        <span className="text-xs text-muted-foreground">
                                          of {articles.length}
                                        </span>
                                      </div>
                                      {article.publishedAt && (
                                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                          <Calendar className="h-3 w-3" />
                                          {formatDistanceToNow(new Date(article.publishedAt), { addSuffix: true })}
                                        </div>
                                      )}
                                      {article.sourceId && sources && (
                                        <Badge variant="outline" className="text-xs">
                                          {sources.find(s => s.id === article.sourceId)?.name || "Unknown"}
                                        </Badge>
                                      )}
                                    </div>
                                    
                                    {article.summary && (
                                      <p className="text-sm text-muted-foreground line-clamp-2 mb-2">
                                        {article.summary}
                                      </p>
                                    )}
                                    
                                    {article.categories && article.categories.length > 0 && (
                                      <div className="flex flex-wrap gap-1 mb-3">
                                        {article.categories.slice(0, 3).map((category, idx) => (
                                          <Badge key={idx} variant="outline" className="text-xs">
                                            {category}
                                          </Badge>
                                        ))}
                                        {article.categories.length > 3 && (
                                          <Badge variant="outline" className="text-xs">
                                            +{article.categories.length - 3} more
                                          </Badge>
                                        )}
                                      </div>
                                    )}
                                    
                                    <div className="flex items-center gap-2 pt-2 border-t border-border">
                                      <Switch
                                        id={`show-image-${article.id}`}
                                        checked={article.showImage || false}
                                        disabled={!article.imageUrl}
                                        onCheckedChange={(checked) => {
                                          toggleImageMutation.mutate({
                                            articleId: article.id,
                                            showImage: checked,
                                          });
                                        }}
                                        data-testid={`switch-show-image-${article.id}`}
                                      />
                                      <Label 
                                        htmlFor={`show-image-${article.id}`}
                                        className={`text-sm cursor-pointer flex items-center gap-1 ${!article.imageUrl ? 'text-muted-foreground/50' : 'text-muted-foreground'}`}
                                      >
                                        <ImageIcon className="h-3 w-3" />
                                        Show image on site {!article.imageUrl && '(no image)'}
                                      </Label>
                                    </div>
                                  </div>
                                  
                                  <div className="flex gap-1">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => handleEditCategories(article)}
                                      data-testid={`button-edit-categories-${article.id}`}
                                      title="Edit categories"
                                    >
                                      <Tags className="h-4 w-4" />
                                    </Button>
                                    {article.sourceUrl && (
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => window.open(article.sourceUrl, '_blank')}
                                        data-testid={`button-view-article-${article.id}`}
                                      >
                                        <ExternalLink className="h-4 w-4" />
                                      </Button>
                                    )}
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (confirm(`Are you sure you want to delete "${article.title}"? This cannot be undone.`)) {
                                          trackEvent('delete_article', 'admin');
                                          deleteArticleMutation.mutate(article.id);
                                        }
                                      }}
                                      data-testid={`button-delete-article-${article.id}`}
                                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </div>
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
        )}

        {reorderMutation.isPending && (
          <div className="fixed bottom-4 right-4 bg-primary text-primary-foreground px-4 py-2 rounded shadow-lg">
            Updating order...
          </div>
        )}
        </div>
          </TabsContent>

          <TabsContent value="sources" className="mt-0">
            <div className="mb-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold mb-2">Manage Sources</h2>
                  <p className="text-sm text-muted-foreground">
                    Add, edit, or delete news sources. Only active sources will be scraped.
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => updateAuthorCategoriesMutation.mutate()}
                    disabled={updateAuthorCategoriesMutation.isPending}
                    data-testid="button-update-author-categories"
                  >
                    <Users className="h-4 w-4 mr-2" />
                    {updateAuthorCategoriesMutation.isPending ? "Updating..." : "Update Author Topics"}
                  </Button>
                  <Button
                    onClick={() => { trackEvent('add_source', 'admin'); setIsSourceManagerOpen(true); }}
                    data-testid="button-add-source"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Source
                  </Button>
                </div>
              </div>
            </div>

            {sourcesLoading ? (
              <div className="text-center py-8">Loading sources...</div>
            ) : !sources?.length ? (
              <div className="text-center py-8 text-muted-foreground">
                No sources found. Add a source to get started.
              </div>
            ) : (
              <div className="grid gap-4">
                {sources.map((source) => (
                  <Card key={source.id} data-testid={`source-card-${source.id}`}>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <h3 className="font-medium text-foreground">{source.name}</h3>
                            <Badge variant={source.isActive === "true" ? "default" : "secondary"}>
                              {source.isActive === "true" ? "Active" : "Inactive"}
                            </Badge>
                          </div>
                          
                          <div className="space-y-1 text-sm">
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <Globe className="h-3 w-3" />
                              <a 
                                href={source.url} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="hover:text-primary hover:underline"
                                data-testid={`link-source-url-${source.id}`}
                              >
                                {source.url}
                              </a>
                            </div>
                            {source.rssUrl && (
                              <div className="flex items-center gap-2 text-muted-foreground text-xs">
                                RSS: {source.rssUrl}
                              </div>
                            )}
                          </div>
                          
                          {source.categories && source.categories.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-2">
                              {source.categories.map((category, idx) => (
                                <Badge key={idx} variant="outline" className="text-xs">
                                  {category}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                        
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setEditingSource(source)}
                            data-testid={`button-edit-source-${source.id}`}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (confirm(`Are you sure you want to delete "${source.name}"? This cannot be undone.`)) {
                                deleteSourceMutation.mutate(source.id);
                              }
                            }}
                            data-testid={`button-delete-source-${source.id}`}
                            className="text-destructive hover:text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="sections" className="mt-0">
            <div className="mb-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold mb-2">Manage Sections</h2>
                  <p className="text-sm text-muted-foreground">
                    Create sections to organize your sources (e.g., "American Journalism Project", "State Legislature News").
                  </p>
                </div>
                <Button
                  onClick={() => {
                    setIsSectionFormOpen(true);
                    setEditingSection(null);
                    setSectionFormData({ name: "", slug: "", description: "", hidden: false, showImages: false });
                  }}
                  data-testid="button-add-section"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add Section
                </Button>
              </div>
            </div>

            {sectionsLoading ? (
              <div className="text-center py-8">Loading sections...</div>
            ) : !sections?.length ? (
              <div className="text-center py-8 text-muted-foreground">
                No sections found. Add a section to get started.
              </div>
            ) : (
              <div className="grid gap-4">
                {sections.map((section) => (
                  <Card key={section.id} data-testid={`section-card-${section.id}`}>
                    <CardContent className="p-4">
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1">
                            <h3 className="font-medium text-foreground">{section.name}</h3>
                            <p className="text-sm text-muted-foreground">/{section.slug}</p>
                            {section.description && (
                              <p className="text-sm text-muted-foreground mt-1">{section.description}</p>
                            )}
                          </div>
                          
                          <div className="flex gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingSection(section);
                                setSectionFormData({
                                  name: section.name,
                                  slug: section.slug,
                                  description: section.description || "",
                                  hidden: section.hidden || false,
                                  showImages: section.showImages || false,
                                });
                                setIsSectionFormOpen(true);
                              }}
                              data-testid={`button-edit-section-${section.id}`}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                if (confirm(`Are you sure you want to delete "${section.name}"? This cannot be undone.`)) {
                                  deleteSectionMutation.mutate(section.id);
                                }
                              }}
                              data-testid={`button-delete-section-${section.id}`}
                              className="text-destructive hover:text-destructive hover:bg-destructive/10"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>

                        <div className="border-t pt-3">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-sm font-medium">Assigned Sources</span>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={async () => {
                                const response = await fetch(`/api/sections/${section.id}/sources`);
                                const sectionSources = await response.json();
                                setSelectedSourcesForSection(sectionSources.map((s: Source) => s.id));
                                setManagingSourcesForSection(section);
                              }}
                              data-testid={`button-manage-sources-${section.id}`}
                            >
                              Manage Sources
                            </Button>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="prompts" className="mt-0">
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-semibold mb-2">AI Prompts</h2>
                <p className="text-sm text-muted-foreground">
                  Customize the AI prompts used for article curation and categorization. Changes are cached for 5 minutes.
                </p>
              </div>

              {promptsLoading ? (
                <div className="text-center py-8">Loading prompts...</div>
              ) : (
                <div className="space-y-4">
                  {aiPrompts?.map((prompt) => {
                    const edited = editedPrompts[prompt.promptKey] !== undefined;
                    const currentText = edited ? editedPrompts[prompt.promptKey] : prompt.promptText;
                    const characterCount = currentText.length;
                    
                    // Get display name for prompt
                    const getPromptDisplayName = (key: string) => {
                      switch (key) {
                        case 'curation': return 'Article Curation';
                        case 'categorization': return 'Article Categorization';
                        case 'collaboration': return 'Collaboration Analysis';
                        case 'category_summary': return 'Category Summary';
                        case 'newsletter': return 'Newsletter Generator';
                        default: return key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, ' ');
                      }
                    };
                    
                    const getPromptDescription = (key: string) => {
                      switch (key) {
                        case 'curation': return 'Used for editorial analysis and article scoring';
                        case 'categorization': return 'Used for automatic article categorization';
                        case 'collaboration': return 'Used for identifying newsroom partnership opportunities';
                        case 'category_summary': return 'Used for generating summaries on category pages';
                        case 'newsletter': return 'Used for generating the weekly NewsCompass newsletter';
                        default: return prompt.description || 'AI prompt configuration';
                      }
                    };
                    
                    return (
                      <Card key={prompt.promptKey}>
                        <CardHeader>
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <CardTitle className="text-base capitalize flex items-center gap-2">
                                {getPromptDisplayName(prompt.promptKey)}
                                {edited && (
                                  <Badge variant="secondary" className="ml-2">
                                    <Sparkles className="h-3 w-3 mr-1" />
                                    Modified
                                  </Badge>
                                )}
                              </CardTitle>
                              <p className="text-xs text-muted-foreground mt-1">
                                {getPromptDescription(prompt.promptKey)}
                              </p>
                            </div>
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <Textarea
                            value={currentText}
                            onChange={(e) => {
                              setEditedPrompts(prev => ({
                                ...prev,
                                [prompt.promptKey]: e.target.value
                              }));
                            }}
                            className="min-h-32 font-mono text-xs"
                            placeholder="Enter prompt text..."
                            data-testid={`textarea-prompt-${prompt.promptKey}`}
                          />
                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>{characterCount} characters</span>
                            {edited && (
                              <div className="flex gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    setEditedPrompts(prev => {
                                      const newEdited = { ...prev };
                                      delete newEdited[prompt.promptKey];
                                      return newEdited;
                                    });
                                  }}
                                  data-testid={`button-cancel-prompt-${prompt.promptKey}`}
                                >
                                  Cancel
                                </Button>
                                <Button
                                  size="sm"
                                  onClick={() => {
                                    trackEvent('save_prompt', 'admin');
                                    updatePromptMutation.mutate({
                                      key: prompt.promptKey,
                                      promptText: editedPrompts[prompt.promptKey]
                                    });
                                  }}
                                  disabled={updatePromptMutation.isPending}
                                  data-testid={`button-save-prompt-${prompt.promptKey}`}
                                >
                                  {updatePromptMutation.isPending ? 'Saving...' : 'Save'}
                                </Button>
                              </div>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="article-order" className="mt-0">
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-semibold mb-2">Manage Section Article Order</h2>
                <p className="text-sm text-muted-foreground">
                  Select a section to customize the order of articles displayed on that section page.
                </p>
              </div>

              <div>
                <Label htmlFor="section-selector">Select Section</Label>
                <select
                  id="section-selector"
                  value={selectedSectionForOrdering}
                  onChange={(e) => {
                    setSelectedSectionForOrdering(e.target.value);
                    setIsReorderingArticles(false);
                  }}
                  className="w-full mt-1 px-3 py-2 bg-background border border-input rounded-md"
                  data-testid="select-section-for-ordering"
                >
                  <option value="">-- Select a section --</option>
                  {sections?.map((section) => (
                    <option key={section.id} value={section.id}>
                      {section.name} {section.hidden ? "(Hidden)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              {selectedSectionForOrdering && (
                <>
                  {sectionArticlesLoading ? (
                    <div className="text-center py-8">Loading articles...</div>
                  ) : !orderedSectionArticles || orderedSectionArticles.length === 0 ? (
                    <Card>
                      <CardContent className="p-8 text-center text-muted-foreground">
                        No articles found in this section.
                      </CardContent>
                    </Card>
                  ) : (
                    <>
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-4">
                          <p className="text-sm text-muted-foreground">
                            {orderedSectionArticles.length} article{orderedSectionArticles.length !== 1 ? 's' : ''} in this section
                          </p>
                          <div className="flex items-center gap-2">
                            <Switch
                              id="show-image-previews"
                              checked={showImagePreviews}
                              onCheckedChange={setShowImagePreviews}
                              data-testid="switch-image-previews"
                            />
                            <Label htmlFor="show-image-previews" className="text-sm cursor-pointer">
                              Show image previews
                            </Label>
                          </div>
                        </div>
                        {!isReorderingArticles ? (
                          <Button
                            onClick={() => setIsReorderingArticles(true)}
                            data-testid="button-start-reordering"
                          >
                            <GripVertical className="h-4 w-4 mr-2" />
                            Reorder Articles
                          </Button>
                        ) : (
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              onClick={handleCancelSectionArticleReorder}
                              disabled={saveSectionArticleOrderMutation.isPending}
                              data-testid="button-cancel-reordering"
                            >
                              Cancel
                            </Button>
                            <Button
                              onClick={handleSaveSectionArticleOrder}
                              disabled={saveSectionArticleOrderMutation.isPending}
                              data-testid="button-save-reordering"
                            >
                              {saveSectionArticleOrderMutation.isPending ? "Saving..." : "Save Order"}
                            </Button>
                          </div>
                        )}
                      </div>

                      {isReorderingArticles ? (
                        <DragDropContext onDragEnd={handleSectionArticleDragEnd}>
                          <Droppable droppableId="section-articles">
                            {(provided) => (
                              <div
                                {...provided.droppableProps}
                                ref={provided.innerRef}
                                className="space-y-2"
                              >
                                {orderedSectionArticles.map((article, index) => (
                                  <Draggable key={article.id} draggableId={article.id} index={index}>
                                    {(provided, snapshot) => (
                                      <Card
                                        ref={provided.innerRef}
                                        {...provided.draggableProps}
                                        data-testid={`draggable-article-${article.id}`}
                                        className={snapshot.isDragging ? "shadow-lg" : ""}
                                      >
                                        <CardContent className="p-4">
                                          <div className="flex gap-3 items-start">
                                            <div
                                              {...provided.dragHandleProps}
                                              className="flex items-center cursor-grab active:cursor-grabbing"
                                            >
                                              <GripVertical className="h-5 w-5 text-muted-foreground" />
                                            </div>
                                            {showImagePreviews && article.imageUrl && (
                                              <div className="flex-shrink-0">
                                                <img
                                                  src={article.imageUrl}
                                                  alt={article.title}
                                                  className="w-24 h-16 object-cover rounded"
                                                  data-testid={`article-image-${article.id}`}
                                                />
                                              </div>
                                            )}
                                            <div className="flex-1 min-w-0">
                                              <h3 className="font-medium text-sm line-clamp-2">
                                                {article.title}
                                              </h3>
                                              {article.publishedAt && (
                                                <p className="text-xs text-muted-foreground mt-1">
                                                  {format(new Date(article.publishedAt), "MMM d, yyyy")}
                                                </p>
                                              )}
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
                        <div className="space-y-2">
                          {orderedSectionArticles.map((article, index) => (
                            <Card key={article.id} data-testid={`article-item-${article.id}`}>
                              <CardContent className="p-4">
                                <div className="flex gap-3 items-start">
                                  <span className="text-sm text-muted-foreground font-medium">
                                    {index + 1}.
                                  </span>
                                  {showImagePreviews && article.imageUrl && (
                                    <div className="flex-shrink-0">
                                      <img
                                        src={article.imageUrl}
                                        alt={article.title}
                                        className="w-24 h-16 object-cover rounded"
                                        data-testid={`article-image-${article.id}`}
                                      />
                                    </div>
                                  )}
                                  <div className="flex-1 min-w-0">
                                    <h3 className="font-medium text-sm line-clamp-2">
                                      {article.title}
                                    </h3>
                                    {article.publishedAt && (
                                      <p className="text-xs text-muted-foreground mt-1">
                                        {format(new Date(article.publishedAt), "MMM d, yyyy")}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          </TabsContent>

          <TabsContent value="settings" className="mt-0">
            <div className="space-y-6">
              {/* Site Branding */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Settings className="h-5 w-5" />
                    Site Branding
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="site-name">Site Name</Label>
                      <Input
                        id="site-name"
                        value={siteSettings.siteName}
                        onChange={(e) => setSiteSettings({ ...siteSettings, siteName: e.target.value })}
                        placeholder="NewsCompass"
                        data-testid="input-site-name"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="site-tagline">Tagline</Label>
                      <Input
                        id="site-tagline"
                        value={siteSettings.siteTagline}
                        onChange={(e) => setSiteSettings({ ...siteSettings, siteTagline: e.target.value })}
                        placeholder="Curated journalism from independent newsrooms"
                        data-testid="input-site-tagline"
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="site-description">Site Description (for SEO)</Label>
                    <Textarea
                      id="site-description"
                      value={siteSettings.siteDescription}
                      onChange={(e) => setSiteSettings({ ...siteSettings, siteDescription: e.target.value })}
                      placeholder="A news aggregation platform for quality journalism"
                      rows={2}
                      data-testid="input-site-description"
                    />
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="logo-url">Logo URL (optional)</Label>
                      <Input
                        id="logo-url"
                        value={siteSettings.logoUrl}
                        onChange={(e) => setSiteSettings({ ...siteSettings, logoUrl: e.target.value })}
                        placeholder="https://example.com/logo.png"
                        data-testid="input-logo-url"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="primary-color">Primary Color</Label>
                      <div className="flex gap-2">
                        <Input
                          id="primary-color"
                          type="color"
                          value={siteSettings.primaryColor}
                          onChange={(e) => setSiteSettings({ ...siteSettings, primaryColor: e.target.value })}
                          className="w-16 h-10 p-1"
                          data-testid="input-primary-color"
                        />
                        <Input
                          value={siteSettings.primaryColor}
                          onChange={(e) => setSiteSettings({ ...siteSettings, primaryColor: e.target.value })}
                          placeholder="#22c55e"
                          className="flex-1"
                          data-testid="input-primary-color-text"
                        />
                      </div>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="source-diversity" className="flex items-center gap-2">
                      Source Diversity
                      <span className="text-xs text-muted-foreground">(space out articles from the same organization)</span>
                    </Label>
                    <div className="flex items-center gap-3">
                      <input
                        id="source-diversity"
                        type="checkbox"
                        checked={siteSettings.sourceDiversity}
                        onChange={(e) => setSiteSettings({ ...siteSettings, sourceDiversity: e.target.checked })}
                        className="w-5 h-5 rounded border-gray-300"
                        data-testid="checkbox-source-diversity"
                      />
                      <span className="text-sm text-muted-foreground">
                        {siteSettings.sourceDiversity ? "Enabled - articles are interleaved to show variety" : "Disabled - articles appear in chronological order"}
                      </span>
                    </div>
                  </div>
                  
                  <Button
                    onClick={() => { trackEvent('save_settings', 'admin'); updateSiteConfigMutation.mutate(siteSettings); }}
                    disabled={updateSiteConfigMutation.isPending}
                    data-testid="button-save-site-settings"
                  >
                    {updateSiteConfigMutation.isPending ? "Saving..." : "Save Site Settings"}
                  </Button>
                </CardContent>
              </Card>

              {/* Category Management */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Palette className="h-5 w-5" />
                    Manage Categories
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* New Category Form */}
                  <div className="p-4 bg-muted rounded-lg space-y-3">
                    <h4 className="font-medium text-sm">Add New Category</h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <div className="space-y-1">
                        <Label htmlFor="new-cat-name" className="text-xs">Name</Label>
                        <Input
                          id="new-cat-name"
                          value={newCategoryForm.name}
                          onChange={(e) => setNewCategoryForm({ 
                            ...newCategoryForm, 
                            name: e.target.value,
                            slug: e.target.value.toLowerCase().replace(/\s+/g, '-')
                          })}
                          placeholder="Wildlife"
                          data-testid="input-new-category-name"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="new-cat-slug" className="text-xs">Slug</Label>
                        <Input
                          id="new-cat-slug"
                          value={newCategoryForm.slug}
                          onChange={(e) => setNewCategoryForm({ ...newCategoryForm, slug: e.target.value })}
                          placeholder="wildlife"
                          data-testid="input-new-category-slug"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="new-cat-emoji" className="text-xs">Emoji</Label>
                        <Input
                          id="new-cat-emoji"
                          value={newCategoryForm.emoji}
                          onChange={(e) => setNewCategoryForm({ ...newCategoryForm, emoji: e.target.value })}
                          placeholder="🦁"
                          data-testid="input-new-category-emoji"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="new-cat-color" className="text-xs">Color</Label>
                        <div className="flex gap-1">
                          <Input
                            id="new-cat-color"
                            type="color"
                            value={newCategoryForm.color}
                            onChange={(e) => setNewCategoryForm({ ...newCategoryForm, color: e.target.value })}
                            className="w-10 h-9 p-1"
                            data-testid="input-new-category-color"
                          />
                          <Button
                            size="sm"
                            onClick={() => createCategoryMutation.mutate(newCategoryForm)}
                            disabled={!newCategoryForm.name || !newCategoryForm.slug || createCategoryMutation.isPending}
                            data-testid="button-add-category"
                          >
                            <Plus className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Existing Categories */}
                  <div className="space-y-2">
                    {dbCategories?.map((cat) => (
                      <div 
                        key={cat.id} 
                        className="flex items-center gap-3 p-3 border rounded-lg"
                        data-testid={`category-row-${cat.id}`}
                      >
                        <div 
                          className="w-6 h-6 rounded flex items-center justify-center text-sm"
                          style={{ backgroundColor: cat.color || '#6b7280' }}
                        >
                          {cat.emoji}
                        </div>
                        <div className="flex-1">
                          <span className="font-medium">{cat.name}</span>
                          <span className="text-xs text-muted-foreground ml-2">/{cat.slug}</span>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingCategory(cat)}
                          data-testid={`button-edit-category-${cat.id}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            if (confirm(`Delete category "${cat.name}"?`)) {
                              deleteCategoryMutation.mutate(cat.id);
                            }
                          }}
                          data-testid={`button-delete-category-${cat.id}`}
                        >
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Self-Hosting Info */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Globe className="h-5 w-5" />
                    Self-Hosting Information
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    This application can be self-hosted on any platform that supports Node.js. 
                    See the DEPLOYMENT.md file for detailed instructions.
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div className="p-3 bg-muted rounded-lg">
                      <h4 className="font-medium mb-1">Required Environment Variables</h4>
                      <ul className="text-muted-foreground space-y-1">
                        <li>• DATABASE_URL (PostgreSQL)</li>
                        <li>• ADMIN_PASSWORD</li>
                        <li>• ANTHROPIC_API_KEY</li>
                      </ul>
                    </div>
                    <div className="p-3 bg-muted rounded-lg">
                      <h4 className="font-medium mb-1">Docker Support</h4>
                      <p className="text-muted-foreground">
                        A Dockerfile is included for container-based deployment. 
                        Build with: <code className="bg-background px-1 rounded">docker build -t newscompass .</code>
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Category Edit Modal */}
      <Dialog open={!!editingCategory} onOpenChange={(open) => !open && setEditingCategory(null)}>
        <DialogContent data-testid="dialog-edit-category">
          <DialogHeader>
            <DialogTitle>Edit Category</DialogTitle>
          </DialogHeader>
          {editingCategory && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input
                  value={editingCategory.name}
                  onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })}
                  data-testid="input-edit-category-name"
                />
              </div>
              <div className="space-y-2">
                <Label>Slug</Label>
                <Input
                  value={editingCategory.slug}
                  onChange={(e) => setEditingCategory({ ...editingCategory, slug: e.target.value })}
                  data-testid="input-edit-category-slug"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Emoji</Label>
                  <Input
                    value={editingCategory.emoji || ""}
                    onChange={(e) => setEditingCategory({ ...editingCategory, emoji: e.target.value })}
                    data-testid="input-edit-category-emoji"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Color</Label>
                  <div className="flex gap-2">
                    <Input
                      type="color"
                      value={editingCategory.color || "#6b7280"}
                      onChange={(e) => setEditingCategory({ ...editingCategory, color: e.target.value })}
                      className="w-16"
                      data-testid="input-edit-category-color"
                    />
                    <Input
                      value={editingCategory.color || ""}
                      onChange={(e) => setEditingCategory({ ...editingCategory, color: e.target.value })}
                      className="flex-1"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingCategory(null)}>Cancel</Button>
            <Button 
              onClick={() => {
                if (editingCategory) {
                  const { id, ...updates } = editingCategory;
                  updateCategoryMutation.mutate({ id, ...updates });
                }
              }}
              disabled={updateCategoryMutation.isPending}
              data-testid="button-save-edit-category"
            >
              {updateCategoryMutation.isPending ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <SourceManagerModal 
        isOpen={isSourceManagerOpen || !!editingSource} 
        onClose={() => {
          setIsSourceManagerOpen(false);
          setEditingSource(null);
        }}
        editingSource={editingSource}
      />

      {/* Category Edit Dialog */}
      <Dialog open={!!editingCategoriesArticle} onOpenChange={(open) => !open && setEditingCategoriesArticle(null)}>
        <DialogContent data-testid="dialog-edit-categories">
          <DialogHeader>
            <DialogTitle>Edit Article Categories</DialogTitle>
            <DialogDescription>
              Select all categories that apply to this article. Categories help readers find related content.
            </DialogDescription>
          </DialogHeader>
          
          {editingCategoriesArticle && (
            <div className="space-y-4">
              <div className="text-sm font-medium text-foreground line-clamp-2">
                {editingCategoriesArticle.title}
              </div>
              
              <div className="space-y-3">
                {dbCategories?.map((cat) => (
                  <div key={cat.id} className="flex items-center space-x-2">
                    <Checkbox
                      id={`category-${cat.slug}`}
                      checked={selectedCategories.includes(cat.name)}
                      onCheckedChange={() => handleToggleCategory(cat.name)}
                      data-testid={`checkbox-category-${cat.slug}`}
                    />
                    <Label
                      htmlFor={`category-${cat.slug}`}
                      className="text-sm font-normal cursor-pointer flex items-center gap-2"
                    >
                      <span>{cat.emoji}</span>
                      {cat.name}
                    </Label>
                  </div>
                ))}
                {(!dbCategories || dbCategories.length === 0) && (
                  <p className="text-sm text-muted-foreground italic">
                    No categories defined. Add categories in Settings tab.
                  </p>
                )}
              </div>
              
              {selectedCategories.length === 0 && (
                <p className="text-sm text-muted-foreground italic">
                  Select at least one category for this article
                </p>
              )}
            </div>
          )}
          
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditingCategoriesArticle(null)}
              data-testid="button-cancel-categories"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveCategories}
              disabled={selectedCategories.length === 0 || updateCategoriesMutation.isPending}
              data-testid="button-save-categories"
            >
              {updateCategoriesMutation.isPending ? "Saving..." : "Save Categories"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Section Form Dialog */}
      <Dialog open={isSectionFormOpen} onOpenChange={setIsSectionFormOpen}>
        <DialogContent data-testid="dialog-section-form">
          <DialogHeader>
            <DialogTitle>{editingSection ? "Edit Section" : "Create New Section"}</DialogTitle>
            <DialogDescription>
              Sections help organize sources into groups like "American Journalism Project" or "State Legislature News".
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <Label htmlFor="section-name">Section Name</Label>
              <Input
                id="section-name"
                value={sectionFormData.name}
                onChange={(e) => setSectionFormData({ ...sectionFormData, name: e.target.value })}
                placeholder="e.g., American Journalism Project"
                data-testid="input-section-name"
              />
            </div>
            
            <div>
              <Label htmlFor="section-slug">URL Slug</Label>
              <Input
                id="section-slug"
                value={sectionFormData.slug}
                onChange={(e) => setSectionFormData({ ...sectionFormData, slug: e.target.value.toLowerCase().replace(/\s+/g, '-') })}
                placeholder="e.g., american-journalism-project"
                data-testid="input-section-slug"
              />
              <p className="text-xs text-muted-foreground mt-1">
                This will be the URL: /section/{sectionFormData.slug || 'your-slug'}
              </p>
            </div>
            
            <div>
              <Label htmlFor="section-description">Description (Optional)</Label>
              <Input
                id="section-description"
                value={sectionFormData.description}
                onChange={(e) => setSectionFormData({ ...sectionFormData, description: e.target.value })}
                placeholder="Brief description of this section"
                data-testid="input-section-description"
              />
            </div>
            
            <div className="flex items-center space-x-2">
              <Checkbox
                id="section-hidden"
                checked={sectionFormData.hidden}
                onCheckedChange={(checked) => setSectionFormData({ ...sectionFormData, hidden: checked as boolean })}
                data-testid="checkbox-section-hidden"
              />
              <Label htmlFor="section-hidden" className="text-sm font-normal cursor-pointer">
                Hidden section (won't appear in homepage navigation)
              </Label>
            </div>
            
            <div className="flex items-center space-x-2">
              <Checkbox
                id="section-show-images"
                checked={sectionFormData.showImages}
                onCheckedChange={(checked) => setSectionFormData({ ...sectionFormData, showImages: checked as boolean })}
                data-testid="checkbox-section-show-images"
              />
              <Label htmlFor="section-show-images" className="text-sm font-normal cursor-pointer">
                Show article images on section page
              </Label>
            </div>
          </div>
          
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsSectionFormOpen(false);
                setEditingSection(null);
                setSectionFormData({ name: "", slug: "", description: "", hidden: false, showImages: false });
              }}
              data-testid="button-cancel-section"
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (editingSection) {
                  updateSectionMutation.mutate({
                    id: editingSection.id,
                    data: sectionFormData
                  });
                } else {
                  trackEvent('add_section', 'admin');
                  createSectionMutation.mutate(sectionFormData);
                }
              }}
              disabled={!sectionFormData.name || !sectionFormData.slug || createSectionMutation.isPending || updateSectionMutation.isPending}
              data-testid="button-save-section"
            >
              {(createSectionMutation.isPending || updateSectionMutation.isPending) ? "Saving..." : editingSection ? "Update Section" : "Create Section"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Source Assignment Dialog */}
      <Dialog open={!!managingSourcesForSection} onOpenChange={(open) => !open && setManagingSourcesForSection(null)}>
        <DialogContent data-testid="dialog-manage-section-sources" className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Manage Sources for {managingSourcesForSection?.name}</DialogTitle>
            <DialogDescription>
              Select which sources should appear in this section. Sources can appear in multiple sections.
            </DialogDescription>
          </DialogHeader>
          
          <ScrollArea className="h-96">
            <div className="space-y-2 pr-4">
              {sources?.map((source) => (
                <div key={source.id} className="flex items-center space-x-2 p-2 hover:bg-muted rounded">
                  <Checkbox
                    id={`source-${source.id}`}
                    checked={selectedSourcesForSection.includes(source.id)}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        setSelectedSourcesForSection([...selectedSourcesForSection, source.id]);
                      } else {
                        setSelectedSourcesForSection(selectedSourcesForSection.filter(id => id !== source.id));
                      }
                    }}
                    data-testid={`checkbox-source-${source.id}`}
                  />
                  <Label
                    htmlFor={`source-${source.id}`}
                    className="text-sm font-normal cursor-pointer flex-1"
                  >
                    <div className="flex flex-col">
                      <span>{source.name}</span>
                      <span className="text-xs text-muted-foreground">{source.url}</span>
                    </div>
                  </Label>
                </div>
              ))}
            </div>
          </ScrollArea>
          
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setManagingSourcesForSection(null)}
              data-testid="button-cancel-source-assignment"
            >
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (!managingSourcesForSection) return;
                
                const response = await fetch(`/api/sections/${managingSourcesForSection.id}/sources`);
                const currentSources = await response.json();
                const currentSourceIds = currentSources.map((s: Source) => s.id);
                
                const toAdd = selectedSourcesForSection.filter(id => !currentSourceIds.includes(id));
                const toRemove = currentSourceIds.filter((id: string) => !selectedSourcesForSection.includes(id));
                
                for (const sourceId of toAdd) {
                  await assignSourceMutation.mutateAsync({ sectionId: managingSourcesForSection.id, sourceId });
                }
                
                for (const sourceId of toRemove) {
                  await removeSourceMutation.mutateAsync({ sectionId: managingSourcesForSection.id, sourceId });
                }
                
                setManagingSourcesForSection(null);
              }}
              disabled={assignSourceMutation.isPending || removeSourceMutation.isPending}
              data-testid="button-save-source-assignment"
            >
              {(assignSourceMutation.isPending || removeSourceMutation.isPending) ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Newsletter Modal */}
      <Dialog open={isNewsletterOpen} onOpenChange={setIsNewsletterOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Generated Newsletter
            </DialogTitle>
            <DialogDescription>
              {newsletterContent && (
                <div className="mt-2 space-y-1">
                  <p><strong>Subject:</strong> {newsletterContent.subject}</p>
                  <p><strong>Preview:</strong> {newsletterContent.previewText}</p>
                </div>
              )}
            </DialogDescription>
          </DialogHeader>
          
          <ScrollArea className="flex-1 max-h-[60vh] mt-4">
            <div className="pr-4">
              {newsletterContent && (
                <pre className="whitespace-pre-wrap font-mono text-sm bg-muted p-4 rounded-lg">
                  {newsletterContent.newsletter}
                </pre>
              )}
            </div>
          </ScrollArea>
          
          <DialogFooter className="mt-4">
            <Button
              variant="outline"
              onClick={() => setIsNewsletterOpen(false)}
              data-testid="button-close-newsletter"
            >
              Close
            </Button>
            <Button
              onClick={() => { trackEvent('copy_newsletter', 'admin'); copyNewsletter(); }}
              className="bg-blue-600 hover:bg-blue-700"
              data-testid="button-copy-newsletter"
            >
              {copiedNewsletter ? (
                <>
                  <Check className="h-4 w-4 mr-2" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 mr-2" />
                  Copy Newsletter
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* BlueSky Post Modal */}
      <Dialog open={isBlueSkyOpen} onOpenChange={setIsBlueSkyOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Globe className="h-5 w-5 text-sky-500" />
              Generated BlueSky Post
            </DialogTitle>
            <DialogDescription>
              Ready to share on BlueSky. The post includes a collaboration opportunity.
            </DialogDescription>
          </DialogHeader>
          
          <div className="mt-4 space-y-4">
            {blueSkyContent && (
              <>
                <div className="bg-sky-50 dark:bg-sky-900/20 border border-sky-200 dark:border-sky-800 rounded-lg p-4">
                  <p className="text-base whitespace-pre-wrap">{blueSkyContent.post}</p>
                  <p className="text-xs text-muted-foreground mt-2">
                    {blueSkyContent.post.length}/300 characters
                  </p>
                </div>
                
                {blueSkyContent.collaborationMentioned && (
                  <div className="text-sm text-muted-foreground">
                    <strong>Collaboration highlighted:</strong> {blueSkyContent.collaborationMentioned}
                  </div>
                )}
              </>
            )}
          </div>
          
          <DialogFooter className="mt-4">
            <Button
              variant="outline"
              onClick={() => setIsBlueSkyOpen(false)}
              data-testid="button-close-bluesky"
            >
              Close
            </Button>
            <Button
              onClick={() => { trackEvent('copy_bluesky', 'admin'); copyBlueSky(); }}
              className="bg-sky-500 hover:bg-sky-600"
              data-testid="button-copy-bluesky"
            >
              {copiedBlueSky ? (
                <>
                  <Check className="h-4 w-4 mr-2" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 mr-2" />
                  Copy Post
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Topic Selection Modal */}
      <Dialog open={isTopicSelectionOpen} onOpenChange={setIsTopicSelectionOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-purple-600" />
              Select a Topic for Shared Reporting
            </DialogTitle>
            <DialogDescription>
              Choose a topic to generate a synthesized article from multiple newsroom coverage.
            </DialogDescription>
          </DialogHeader>
          
          <div className="mt-4 space-y-3 max-h-[60vh] overflow-y-auto">
            {sharedReportingTopics.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No topics found. Try again later.</p>
            ) : (
              sharedReportingTopics.map((topic) => (
                <div
                  key={topic.id}
                  className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                    selectedTopic?.id === topic.id 
                      ? 'border-purple-600 bg-purple-50 dark:bg-purple-950' 
                      : 'hover:border-gray-400 dark:hover:border-gray-600'
                  }`}
                  onClick={() => setSelectedTopic({ id: topic.id, name: topic.name, articleIds: topic.articleIds })}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-semibold text-base">{topic.name}</h3>
                      <p className="text-sm text-muted-foreground mt-1">{topic.description}</p>
                      <div className="flex flex-wrap gap-1 mt-2">
                        {topic.newsrooms.map((newsroom) => (
                          <Badge key={newsroom} variant="outline" className="text-xs">
                            {newsroom}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <Badge variant="secondary" className="ml-2 shrink-0">
                      {topic.articleCount} articles
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </div>
          
          <DialogFooter className="mt-4">
            <Button
              variant="outline"
              onClick={() => setIsTopicSelectionOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (selectedTopic) {
                  sharedReportingMutation.mutate({
                    topic: selectedTopic.name,
                    articleIds: selectedTopic.articleIds
                  });
                }
              }}
              className="bg-purple-600 hover:bg-purple-700"
              disabled={!selectedTopic || sharedReportingMutation.isPending}
            >
              {sharedReportingMutation.isPending ? (
                <>Generating...</>
              ) : (
                <>Generate Article</>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Shared Reporting Article Modal */}
      <Dialog open={isSharedReportingOpen} onOpenChange={setIsSharedReportingOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-purple-600" />
              Shared Reporting Article
            </DialogTitle>
            <DialogDescription>
              {sharedReportingContent?.topicIdentified && (
                <>Topic identified: <strong>{sharedReportingContent.topicIdentified}</strong></>
              )}
            </DialogDescription>
          </DialogHeader>
          
          <div className="mt-4 space-y-4">
            {sharedReportingContent && (
              <>
                <div>
                  <Label className="text-sm font-medium">Headline</Label>
                  <h2 className="text-xl font-bold mt-1">{sharedReportingContent.title}</h2>
                </div>

                <div>
                  <Label className="text-sm font-medium">Summary</Label>
                  <p className="text-muted-foreground mt-1">{sharedReportingContent.summary}</p>
                </div>

                <div>
                  <Label className="text-sm font-medium">Article Content</Label>
                  <div className="mt-2 bg-gray-50 dark:bg-gray-900 border rounded-lg p-4 prose prose-sm dark:prose-invert max-w-none">
                    <ReactMarkdown>{sharedReportingContent.content}</ReactMarkdown>
                  </div>
                </div>

                <div>
                  <Label className="text-sm font-medium">Sources Used ({sharedReportingContent.sourcesUsed.length})</Label>
                  <div className="mt-2 space-y-1">
                    {sharedReportingContent.sourcesUsed.map((source, index) => (
                      <div key={index} className="text-sm flex items-center gap-2">
                        <Badge variant="outline" className="text-xs">{source.name}</Badge>
                        <a href={source.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline truncate">
                          {source.articleTitle}
                        </a>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <Label className="text-sm font-medium">Suggested Categories</Label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {sharedReportingContent.suggestedCategories.map((cat) => (
                      <Badge key={cat} variant="secondary">{cat}</Badge>
                    ))}
                  </div>
                </div>

                <div>
                  <Label htmlFor="shared-reporting-image" className="text-sm font-medium">Article Image URL (optional)</Label>
                  <Input
                    id="shared-reporting-image"
                    placeholder="https://example.com/image.jpg"
                    value={sharedReportingImageUrl}
                    onChange={(e) => setSharedReportingImageUrl(e.target.value)}
                    className="mt-1"
                  />
                  {sharedReportingImageUrl && (
                    <div className="mt-2">
                      <img
                        src={sharedReportingImageUrl}
                        alt="Article preview"
                        className="max-h-40 rounded-lg object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
          
          <DialogFooter className="mt-4">
            <Button
              variant="outline"
              onClick={() => setIsSharedReportingOpen(false)}
              data-testid="button-close-shared-reporting"
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                trackEvent('save_shared_reporting', 'admin');
                if (sharedReportingContent) {
                  saveSharedReportingMutation.mutate({
                    title: sharedReportingContent.title,
                    content: sharedReportingContent.content,
                    summary: sharedReportingContent.summary,
                    categories: sharedReportingContent.suggestedCategories,
                    imageUrl: sharedReportingImageUrl || null,
                  });
                }
              }}
              className="bg-purple-600 hover:bg-purple-700"
              disabled={saveSharedReportingMutation.isPending}
              data-testid="button-save-shared-reporting"
            >
              {saveSharedReportingMutation.isPending ? (
                <>Saving...</>
              ) : (
                <>
                  <Check className="h-4 w-4 mr-2" />
                  Save as Article
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}