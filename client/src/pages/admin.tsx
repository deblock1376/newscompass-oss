import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Trash2, Edit, Plus, RefreshCw, ExternalLink, Rss } from "lucide-react";
import { useSources } from "@/hooks/use-sources";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { insertSourceSchema, type InsertSource, type Source } from "@shared/schema";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

const availableCategories = [
  "Investigative",
  "Environment", 
  "Social Justice",
  "Education",
  "Healthcare",
  "Criminal Justice",
  "Poverty",
  "Food Security",
  "Community",
];

export default function Admin() {
  const [editingSource, setEditingSource] = useState<Source | null>(null);
  const [isAddingSource, setIsAddingSource] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [isScraping, setIsScraping] = useState(false);
  
  const { data: sources = [], isLoading } = useSources();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const form = useForm<InsertSource>({
    resolver: zodResolver(insertSourceSchema),
    defaultValues: {
      name: "",
      url: "",
      rssUrl: "",
      categories: [],
      isActive: "true",
    },
  });

  const createSourceMutation = useMutation({
    mutationFn: (data: InsertSource) => apiRequest("POST", "/api/sources", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sources"] });
      toast({ title: "Success", description: "Source added successfully" });
      handleCloseForm();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to add source", variant: "destructive" });
    },
  });

  const updateSourceMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<InsertSource> }) =>
      apiRequest("PUT", `/api/sources/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sources"] });
      toast({ title: "Success", description: "Source updated successfully" });
      handleCloseForm();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update source", variant: "destructive" });
    },
  });

  const deleteSourceMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/sources/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sources"] });
      toast({ title: "Success", description: "Source deleted successfully" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete source", variant: "destructive" });
    },
  });

  const scrapeAllMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/scrape"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/articles"] });
      toast({ title: "Success", description: "Scraping completed successfully" });
      setIsScraping(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Scraping failed", variant: "destructive" });
      setIsScraping(false);
    },
  });

  const scrapeSingleMutation = useMutation({
    mutationFn: (sourceId: string) => apiRequest("POST", `/api/scrape/${sourceId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/articles"] });
      toast({ title: "Success", description: "Source scraped successfully" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to scrape source", variant: "destructive" });
    },
  });

  const handleSubmit = (data: InsertSource) => {
    const formData = { ...data, categories: selectedCategories };
    
    if (editingSource) {
      updateSourceMutation.mutate({ id: editingSource.id, data: formData });
    } else {
      createSourceMutation.mutate(formData);
    }
  };

  const handleEdit = (source: Source) => {
    setEditingSource(source);
    setIsAddingSource(true);
    setSelectedCategories(Array.isArray(source.categories) ? source.categories : []);
    form.reset({
      name: source.name,
      url: source.url,
      rssUrl: source.rssUrl || "",
      isActive: source.isActive || "true",
    });
  };

  const handleCloseForm = () => {
    setEditingSource(null);
    setIsAddingSource(false);
    setSelectedCategories([]);
    form.reset();
  };

  const handleScrapeAll = () => {
    setIsScraping(true);
    scrapeAllMutation.mutate();
  };

  const handleCategoryChange = (category: string, checked: boolean) => {
    if (checked) {
      setSelectedCategories(prev => [...prev, category]);
    } else {
      setSelectedCategories(prev => prev.filter(c => c !== category));
    }
  };

  if (isLoading) {
    return <div className="p-8 text-center">Loading admin dashboard...</div>;
  }

  return (
    <div className="min-h-screen bg-background" data-testid="admin-page">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2" data-testid="admin-title">
            RSS Feed Administration
          </h1>
          <p className="text-muted-foreground">
            Manage news sources, RSS feeds, and scraping operations
          </p>
        </div>

        {/* Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div className="flex items-center space-x-4">
            <Button
              onClick={() => setIsAddingSource(true)}
              data-testid="button-add-source"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Source
            </Button>
            <Button
              onClick={handleScrapeAll}
              variant="outline"
              disabled={isScraping || scrapeAllMutation.isPending}
              data-testid="button-scrape-all"
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${(isScraping || scrapeAllMutation.isPending) ? 'animate-spin' : ''}`} />
              {isScraping || scrapeAllMutation.isPending ? 'Scraping...' : 'Scrape All Feeds'}
            </Button>
          </div>
          <div className="text-sm text-muted-foreground">
            {sources.length} sources configured
          </div>
        </div>

        {/* Add/Edit Source Form */}
        {isAddingSource && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>
                {editingSource ? 'Edit Source' : 'Add New Source'}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="name">Source Name</Label>
                    <Input
                      {...form.register("name")}
                      placeholder="e.g., ProPublica"
                      data-testid="input-source-name"
                    />
                    {form.formState.errors.name && (
                      <p className="text-sm text-destructive">{form.formState.errors.name.message}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="url">Website URL</Label>
                    <Input
                      {...form.register("url")}
                      placeholder="https://www.propublica.org"
                      data-testid="input-source-url"
                    />
                    {form.formState.errors.url && (
                      <p className="text-sm text-destructive">{form.formState.errors.url.message}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="rssUrl">RSS Feed URL</Label>
                  <Input
                    {...form.register("rssUrl")}
                    placeholder="https://www.propublica.org/feeds/propublica/main"
                    data-testid="input-rss-url"
                  />
                  {form.formState.errors.rssUrl && (
                    <p className="text-sm text-destructive">{form.formState.errors.rssUrl.message}</p>
                  )}
                </div>

                <div className="space-y-3">
                  <Label>Categories</Label>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {availableCategories.map((category) => (
                      <div key={category} className="flex items-center space-x-2">
                        <Checkbox
                          id={category}
                          checked={selectedCategories.includes(category)}
                          onCheckedChange={(checked) => handleCategoryChange(category, !!checked)}
                          data-testid={`checkbox-category-${category.toLowerCase().replace(' ', '-')}`}
                        />
                        <Label htmlFor={category} className="text-sm">
                          {category}
                        </Label>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end space-x-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleCloseForm}
                    data-testid="button-cancel"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={createSourceMutation.isPending || updateSourceMutation.isPending}
                    data-testid="button-save-source"
                  >
                    {editingSource ? 'Update' : 'Add'} Source
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Sources List */}
        <div className="grid gap-4">
          {sources.map((source) => (
            <Card key={source.id} className="p-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-3 mb-2">
                    <h3 className="text-lg font-semibold text-foreground" data-testid={`source-name-${source.id}`}>
                      {source.name}
                    </h3>
                    <Badge variant={source.isActive === "true" ? "default" : "secondary"}>
                      {source.isActive === "true" ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  
                  <div className="space-y-1 mb-3">
                    <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                      <ExternalLink className="h-4 w-4" />
                      <a href={source.url} target="_blank" rel="noopener noreferrer" className="hover:text-primary">
                        {source.url}
                      </a>
                    </div>
                    {source.rssUrl && (
                      <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                        <Rss className="h-4 w-4" />
                        <a href={source.rssUrl} target="_blank" rel="noopener noreferrer" className="hover:text-primary">
                          {source.rssUrl}
                        </a>
                      </div>
                    )}
                  </div>

                  {source.categories && Array.isArray(source.categories) && source.categories.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-3">
                      {source.categories.map((category) => (
                        <Badge key={category} variant="outline" className="text-xs">
                          {category}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center space-x-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => scrapeSingleMutation.mutate(source.id)}
                    disabled={scrapeSingleMutation.isPending}
                    data-testid={`button-scrape-${source.id}`}
                  >
                    <RefreshCw className={`h-4 w-4 ${scrapeSingleMutation.isPending ? 'animate-spin' : ''}`} />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleEdit(source)}
                    data-testid={`button-edit-${source.id}`}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => deleteSourceMutation.mutate(source.id)}
                    disabled={deleteSourceMutation.isPending}
                    data-testid={`button-delete-${source.id}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>

        {sources.length === 0 && (
          <Card className="p-8 text-center">
            <h3 className="text-lg font-semibold text-foreground mb-2">No Sources Configured</h3>
            <p className="text-muted-foreground mb-4">
              Add your first news source to start aggregating articles.
            </p>
            <Button onClick={() => setIsAddingSource(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Add First Source
            </Button>
          </Card>
        )}
      </div>
    </div>
  );
}