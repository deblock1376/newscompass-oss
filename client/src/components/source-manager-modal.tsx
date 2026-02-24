import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { X } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertSourceSchema, type InsertSource, type Source, type Section } from "@shared/schema";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface SourceManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingSource?: Source | null;
}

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

export default function SourceManagerModal({ isOpen, onClose, editingSource }: SourceManagerModalProps) {
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedSections, setSelectedSections] = useState<string[]>([]);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const isEditing = !!editingSource;
  
  // Fetch all sections
  const { data: sections = [] } = useQuery<Section[]>({
    queryKey: ["/api/sections"],
    enabled: isOpen,
  });
  
  // Fetch sections for the editing source
  const { data: sourceSections = [] } = useQuery<Section[]>({
    queryKey: ["/api/sources", editingSource?.id, "sections"],
    enabled: isOpen && !!editingSource,
  });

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

  // Populate form when editing
  useEffect(() => {
    if (editingSource) {
      form.reset({
        name: editingSource.name,
        url: editingSource.url,
        rssUrl: editingSource.rssUrl || "",
        categories: editingSource.categories || [],
        isActive: editingSource.isActive,
      });
      setSelectedCategories(editingSource.categories || []);
    } else {
      form.reset({
        name: "",
        url: "",
        rssUrl: "",
        categories: [],
        isActive: "true",
      });
      setSelectedCategories([]);
      setSelectedSections([]);
    }
  }, [editingSource, form]);

  // Update selected sections when source sections are loaded
  useEffect(() => {
    if (editingSource && sourceSections.length > 0) {
      setSelectedSections(sourceSections.map(s => s.id));
    }
  }, [editingSource?.id, sourceSections.length]);

  const createSourceMutation = useMutation({
    mutationFn: async (data: InsertSource & { sectionIds: string[] }) => {
      const response = await apiRequest("POST", "/api/sources", data);
      return response.json();
    },
    onSuccess: async (newSource) => {
      // Assign source to sections
      for (const sectionId of selectedSections) {
        await apiRequest("POST", `/api/sections/${sectionId}/sources/${newSource.id}`, {});
      }
      queryClient.invalidateQueries({ queryKey: ["/api/sources"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sections"] });
      toast({
        title: "Success",
        description: "Source added successfully",
      });
      handleClose();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to add source",
        variant: "destructive",
      });
    },
  });

  const updateSourceMutation = useMutation({
    mutationFn: async (data: InsertSource & { sectionIds: string[] }) => {
      const response = await apiRequest("PUT", `/api/sources/${editingSource?.id}`, data);
      return response.json();
    },
    onSuccess: async () => {
      if (!editingSource) return;
      
      // Update section assignments
      const currentSectionIds = sourceSections.map(s => s.id);
      const toAdd = selectedSections.filter(id => !currentSectionIds.includes(id));
      const toRemove = currentSectionIds.filter(id => !selectedSections.includes(id));
      
      for (const sectionId of toAdd) {
        await apiRequest("POST", `/api/sections/${sectionId}/sources/${editingSource.id}`, {});
      }
      
      for (const sectionId of toRemove) {
        await apiRequest("DELETE", `/api/sections/${sectionId}/sources/${editingSource.id}`, {});
      }
      
      queryClient.invalidateQueries({ queryKey: ["/api/sources"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sections"] });
      toast({
        title: "Success",
        description: "Source updated successfully",
      });
      handleClose();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update source",
        variant: "destructive",
      });
    },
  });

  const testConnectionMutation = useMutation({
    mutationFn: async (url: string) => {
      const response = await apiRequest("POST", "/api/admin/test-url", { url });
      const data = await response.json();
      if (!data.success) throw new Error(data.error || "Could not reach URL");
      return data;
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Connection test successful",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Connection failed",
        description: error.message || "Could not reach the URL",
        variant: "destructive",
      });
    },
  });

  const handleClose = () => {
    form.reset();
    setSelectedCategories([]);
    setSelectedSections([]);
    onClose();
  };

  const handleCategoryToggle = (category: string) => {
    const newCategories = selectedCategories.includes(category)
      ? selectedCategories.filter(c => c !== category)
      : [...selectedCategories, category];
    setSelectedCategories(newCategories);
    form.setValue("categories", newCategories);
  };

  const handleTestConnection = () => {
    const url = form.getValues("url");
    if (url) {
      testConnectionMutation.mutate(url);
    } else {
      toast({
        title: "Error",
        description: "Please enter a URL first",
        variant: "destructive",
      });
    }
  };

  const onSubmit = (data: InsertSource) => {
    const submissionData = {
      ...data,
      categories: selectedCategories,
      sectionIds: selectedSections,
    };
    
    if (isEditing) {
      updateSourceMutation.mutate(submissionData);
    } else {
      createSourceMutation.mutate(submissionData);
    }
  };

  const isPending = createSourceMutation.isPending || updateSourceMutation.isPending;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden" data-testid="source-manager-modal">
        <DialogHeader className="flex flex-row items-center justify-between">
          <DialogTitle>{isEditing ? "Edit Source" : "Add News Source"}</DialogTitle>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleClose}
            data-testid="button-close-modal"
          >
            <X className="h-4 w-4" />
          </Button>
        </DialogHeader>
        
        <div className="overflow-y-auto max-h-[calc(90vh-120px)]">
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 p-1">
            <div className="space-y-2">
              <Label htmlFor="name">Source Name</Label>
              <Input
                id="name"
                placeholder="e.g., ProPublica"
                {...form.register("name")}
                data-testid="input-source-name"
              />
              {form.formState.errors.name && (
                <p className="text-sm text-destructive">{form.formState.errors.name.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="url">Website URL</Label>
              <Input
                id="url"
                type="url"
                placeholder="https://www.propublica.org"
                {...form.register("url")}
                data-testid="input-source-url"
              />
              {form.formState.errors.url && (
                <p className="text-sm text-destructive">{form.formState.errors.url.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="rssUrl">RSS Feed URL (Optional)</Label>
              <Input
                id="rssUrl"
                type="url"
                placeholder="https://www.propublica.org/feeds/propublica/main"
                {...form.register("rssUrl")}
                data-testid="input-rss-url"
              />
            </div>

            <div className="space-y-2">
              <Label>Categories</Label>
              <div className="flex flex-wrap gap-2">
                {availableCategories.map((category) => (
                  <label
                    key={category}
                    className="flex items-center space-x-2 cursor-pointer"
                    data-testid={`category-checkbox-${category.toLowerCase()}`}
                  >
                    <Checkbox
                      checked={selectedCategories.includes(category)}
                      onCheckedChange={() => handleCategoryToggle(category)}
                    />
                    <span className="text-sm">{category}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Assign to Sections</Label>
              <p className="text-xs text-muted-foreground">
                <strong>Note:</strong> AJP sources are exclusive - they will only appear in the AJP section and nowhere else.
              </p>
              <ScrollArea className="h-32 border rounded-md p-2">
                <div className="space-y-2">
                  {sections.length === 0 ? (
                    <p className="text-sm text-muted-foreground italic">No sections available</p>
                  ) : (
                    sections.map((section) => {
                      const isAjp = section.slug === 'ajp';
                      const ajpSection = sections.find(s => s.slug === 'ajp');
                      const ajpSelected = ajpSection && selectedSections.includes(ajpSection.id);
                      const otherSectionsSelected = selectedSections.some(id => {
                        const s = sections.find(sec => sec.id === id);
                        return s && s.slug !== 'ajp';
                      });
                      
                      const isCurrentlySelected = selectedSections.includes(section.id);
                      
                      // Only disable checkboxes for NEW selections that would violate exclusivity
                      // Allow unchecking to resolve conflicts
                      const isDisabled = !isCurrentlySelected && (
                        (isAjp && otherSectionsSelected) || (!isAjp && ajpSelected)
                      );
                      
                      return (
                        <label
                          key={section.id}
                          className={`flex items-center space-x-2 ${isDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                          data-testid={`section-checkbox-${section.slug}`}
                        >
                          <Checkbox
                            checked={isCurrentlySelected}
                            disabled={isDisabled}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setSelectedSections([...selectedSections, section.id]);
                              } else {
                                setSelectedSections(selectedSections.filter(id => id !== section.id));
                              }
                            }}
                          />
                          <div className="flex-1">
                            <span className="text-sm">{section.name}</span>
                            {section.slug === 'ajp' && (
                              <span className="ml-2 text-xs text-amber-600 font-medium">(exclusive)</span>
                            )}
                            {section.hidden && section.slug !== 'ajp' && (
                              <span className="ml-2 text-xs text-muted-foreground italic">(hidden)</span>
                            )}
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>
              </ScrollArea>
            </div>

            <div className="flex space-x-3 pt-4">
              <Button
                type="submit"
                className="flex-1"
                disabled={isPending}
                data-testid={isEditing ? "button-update-source" : "button-add-source"}
              >
                {isPending 
                  ? (isEditing ? "Updating..." : "Adding...") 
                  : (isEditing ? "Update Source" : "Add Source")
                }
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleTestConnection}
                disabled={testConnectionMutation.isPending}
                data-testid="button-test-connection"
              >
                {testConnectionMutation.isPending ? "Testing..." : "Test Connection"}
              </Button>
            </div>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
