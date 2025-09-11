import { Filter, Globe, Settings, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useSources } from "@/hooks/use-sources";
import { useState, useEffect } from "react";

interface SidebarProps {
  selectedCategories: string[];
  onCategoryChange: (categories: string[]) => void;
  onSourceChange: (sourceIds: string[]) => void;
  onOpenSourceManager: () => void;
}

const availableCategories = [
  { name: "Environment", count: 12 },
  { name: "Education", count: 8 },
  { name: "Healthcare", count: 15 },
  { name: "Social Justice", count: 22 },
  { name: "Poverty", count: 7 },
  { name: "Food Security", count: 9 },
  { name: "Community", count: 18 },
];

export default function Sidebar({
  selectedCategories,
  onCategoryChange,
  onSourceChange,
  onOpenSourceManager,
}: SidebarProps) {
  const { data: sources = [] } = useSources();
  const [selectedSourceIds, setSelectedSourceIds] = useState<string[]>([]);

  const handleCategoryToggle = (categoryName: string) => {
    const newCategories = selectedCategories.includes(categoryName)
      ? selectedCategories.filter(c => c !== categoryName)
      : [...selectedCategories, categoryName];
    onCategoryChange(newCategories);
  };

  const handleSourceToggle = (sourceId: string) => {
    const newSourceIds = selectedSourceIds.includes(sourceId)
      ? selectedSourceIds.filter(id => id !== sourceId)
      : [...selectedSourceIds, sourceId];
    setSelectedSourceIds(newSourceIds);
    onSourceChange(newSourceIds);
  };

  return (
    <aside className="lg:col-span-1" data-testid="sidebar">
      <div className="sticky top-24 space-y-6">
        {/* Category Filters */}
        <div className="bg-card rounded-lg border border-border p-6" data-testid="category-filters">
          <h3 className="font-semibold text-foreground mb-4 flex items-center">
            <Filter className="mr-2 h-4 w-4 text-primary" />
            Categories
          </h3>
          <div className="space-y-2">
            {availableCategories.map((category) => (
              <label
                key={category.name}
                className="flex items-center space-x-3 cursor-pointer group"
                data-testid={`category-filter-${category.name.toLowerCase()}`}
              >
                <Checkbox
                  checked={selectedCategories.includes(category.name)}
                  onCheckedChange={() => handleCategoryToggle(category.name)}
                />
                <span className="text-sm text-muted-foreground group-hover:text-foreground transition-colors">
                  {category.name}
                </span>
                <span className="text-xs text-muted-foreground ml-auto">
                  ({category.count})
                </span>
              </label>
            ))}
          </div>
          <Button
            variant="link"
            className="text-primary text-sm mt-3 p-0 h-auto"
            data-testid="button-show-all-categories"
          >
            View all categories
          </Button>
        </div>

        {/* News Sources */}
        <div className="bg-card rounded-lg border border-border p-6" data-testid="news-sources">
          <h3 className="font-semibold text-foreground mb-4 flex items-center justify-between">
            <span className="flex items-center">
              <Globe className="mr-2 h-4 w-4 text-primary" />
              News Sources
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={onOpenSourceManager}
              data-testid="button-manage-sources"
            >
              <Settings className="h-3 w-3" />
            </Button>
          </h3>
          <div className="space-y-3">
            {sources.map((source) => (
              <div
                key={source.id}
                className="flex items-center justify-between p-2 rounded-lg hover:bg-accent transition-colors group"
                data-testid={`source-item-${source.id}`}
              >
                <label className="flex items-center space-x-3 cursor-pointer flex-1">
                  <Checkbox
                    checked={selectedSourceIds.includes(source.id)}
                    onCheckedChange={() => handleSourceToggle(source.id)}
                  />
                  <div className="w-6 h-6 bg-primary/10 rounded flex items-center justify-center">
                    <i className="fas fa-newspaper text-primary text-xs"></i>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {source.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {source.categories?.join(", ") || "No categories"}
                    </p>
                  </div>
                </label>
              </div>
            ))}
          </div>
          <Button
            variant="outline"
            className="w-full mt-4 border-2 border-dashed"
            onClick={onOpenSourceManager}
            data-testid="button-add-new-source"
          >
            <Plus className="mr-2 h-4 w-4" />
            Add New Source
          </Button>
        </div>
      </div>
    </aside>
  );
}
