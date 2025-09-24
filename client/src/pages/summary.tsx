import { useCuratedArticles } from "@/hooks/use-articles";
import Header from "@/components/header";
import SourceManagerModal from "@/components/source-manager-modal";
import ChatWidget from "@/components/chat-widget";
import { useState } from "react";

// Safe markdown link renderer - only converts [text](url) to secure <a> tags with protocol validation
function renderMarkdownLinks(text: string): string {
  // Escape HTML to prevent XSS
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
  
  // Convert only markdown links [text](url) to safe anchor tags with protocol validation
  return escaped.replace(
    /\[([^\]]+)\]\(([^)]+)\)/g,
    (match, linkText, url) => {
      // Only allow http: and https: protocols for security
      const trimmedUrl = url.trim();
      if (trimmedUrl.startsWith('http://') || trimmedUrl.startsWith('https://')) {
        return `<a href="${trimmedUrl}" target="_blank" rel="noopener noreferrer nofollow" class="text-primary hover:brightness-110 underline font-medium underline-offset-2 transition-all duration-200">${linkText}</a>`;
      }
      // Return plain text for invalid protocols
      return `${linkText}`;
    }
  );
}

export default function Summary() {
  const [isSourceManagerOpen, setIsSourceManagerOpen] = useState(false);
  
  const { data: curationData, isLoading } = useCuratedArticles({});
  
  const editorialSummary = curationData?.summary || "";
  
  const handleOpenSourceManager = () => {
    setIsSourceManagerOpen(true);
  };
  
  const handleCloseSourceManager = () => {
    setIsSourceManagerOpen(false);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background eco-bg" data-testid="summary-page">
        <Header onOpenSourceManager={handleOpenSourceManager} />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-muted rounded w-3/4"></div>
            <div className="h-4 bg-muted rounded w-1/2"></div>
            <div className="space-y-3 mt-8">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="h-4 bg-muted rounded"></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background eco-bg" data-testid="summary-page">
      <Header onOpenSourceManager={handleOpenSourceManager} />
      
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Page Header */}
        <div className="mb-8">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-green-600 to-emerald-500 rounded-xl flex items-center justify-center shadow-md">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div>
              <h1 className="text-3xl font-bold text-foreground">Today's Editorial Analysis</h1>
              <p className="text-muted-foreground">Comprehensive AI-curated analysis of breaking stories</p>
            </div>
          </div>
        </div>

        {/* Editorial Summary Content */}
        {editorialSummary ? (
          <div className="bg-card border border-border shadow-sm rounded-xl overflow-hidden">
            <div className="p-8">
              <div className="max-w-[65ch] mx-auto">
                <div 
                  className="prose-like text-base leading-relaxed text-foreground"
                  dangerouslySetInnerHTML={{ 
                    __html: renderMarkdownLinks(editorialSummary)
                      .replace(/\n\n/g, '</p><p class="mb-4">')
                      .replace(/^/, '<p class="mb-4">')
                      .replace(/$/, '</p>')
                      .replace(/\n/g, '<br>')
                  }}
                  data-testid="editorial-summary-content"
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="text-center py-12">
            <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-foreground mb-2">No Editorial Analysis Available</h3>
            <p className="text-muted-foreground">AI analysis is currently unavailable. Please check back later.</p>
          </div>
        )}
      </div>

      <SourceManagerModal
        isOpen={isSourceManagerOpen}
        onClose={handleCloseSourceManager}
        data-testid="source-manager-modal"
      />

      <ChatWidget />
    </div>
  );
}