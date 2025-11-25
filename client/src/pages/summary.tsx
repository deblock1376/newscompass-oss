import { useCuratedArticles } from "@/hooks/use-articles";
import { Helmet } from "react-helmet-async";
import Header from "@/components/header";
import SourceManagerModal from "@/components/source-manager-modal";
import ChatWidget from "@/components/chat-widget";
import { useState } from "react";

// Comprehensive markdown renderer with XSS protection
function renderMarkdown(text: string): string {
  // Escape HTML to prevent XSS
  let escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
  
  // Split into lines for block-level processing
  const lines = escaped.split('\n');
  const processed: string[] = [];
  let inList = false;
  let listType: 'ul' | 'ol' | null = null;
  
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    
    // Headers (# ## ### etc)
    const headerMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (headerMatch) {
      const level = headerMatch[1].length;
      const content = headerMatch[2];
      const sizes = ['text-2xl', 'text-xl', 'text-lg', 'text-base', 'text-sm', 'text-sm'];
      const weights = ['font-bold', 'font-bold', 'font-semibold', 'font-semibold', 'font-medium', 'font-medium'];
      processed.push(`<h${level} class="${sizes[level - 1]} ${weights[level - 1]} text-foreground mt-6 mb-3 first:mt-0">${content}</h${level}>`);
      continue;
    }
    
    // Block quotes (> text)
    const quoteMatch = line.match(/^>\s+(.+)$/);
    if (quoteMatch) {
      const content = quoteMatch[1];
      processed.push(`<blockquote class="border-l-4 border-green-600 pl-4 py-2 my-4 italic text-muted-foreground bg-green-50 dark:bg-green-950/20">${content}</blockquote>`);
      continue;
    }
    
    // Unordered lists (- item or * item)
    const ulMatch = line.match(/^[\-\*]\s+(.+)$/);
    if (ulMatch) {
      if (!inList || listType !== 'ul') {
        if (inList) processed.push(`</${listType}>`);
        processed.push('<ul class="list-disc list-inside my-4 space-y-2">');
        inList = true;
        listType = 'ul';
      }
      processed.push(`<li class="text-foreground">${ulMatch[1]}</li>`);
      continue;
    }
    
    // Ordered lists (1. item)
    const olMatch = line.match(/^(\d+)\.\s+(.+)$/);
    if (olMatch) {
      if (!inList || listType !== 'ol') {
        if (inList) processed.push(`</${listType}>`);
        processed.push('<ol class="list-decimal list-inside my-4 space-y-2">');
        inList = true;
        listType = 'ol';
      }
      processed.push(`<li class="text-foreground">${olMatch[2]}</li>`);
      continue;
    }
    
    // Close list if we hit a non-list line
    if (inList && !ulMatch && !olMatch) {
      processed.push(`</${listType}>`);
      inList = false;
      listType = null;
    }
    
    // Regular paragraph
    if (line.trim()) {
      processed.push(line);
    } else {
      processed.push('');
    }
  }
  
  // Close any open list
  if (inList) {
    processed.push(`</${listType}>`);
  }
  
  let result = processed.join('\n');
  
  // Inline formatting (applied after block processing)
  
  // Bold: **text** or __text__
  result = result.replace(/\*\*(.+?)\*\*/g, '<strong class="font-bold text-foreground">$1</strong>');
  result = result.replace(/__(.+?)__/g, '<strong class="font-bold text-foreground">$1</strong>');
  
  // Italic: *text* or _text_ (but not in URLs or already processed)
  result = result.replace(/(?<!\*)\*(?!\*)([^*]+?)(?<!\*)\*(?!\*)/g, '<em class="italic">$1</em>');
  result = result.replace(/(?<!_)_(?!_)([^_]+?)(?<!_)_(?!_)/g, '<em class="italic">$1</em>');
  
  // Inline code: `code`
  result = result.replace(/`([^`]+?)`/g, '<code class="px-2 py-1 bg-muted rounded text-sm font-mono text-green-700 dark:text-green-400">$1</code>');
  
  // Links: [text](url) with protocol validation
  result = result.replace(
    /\[([^\]]+)\]\(([^)]+)\)/g,
    (match, linkText, url) => {
      const trimmedUrl = url.trim();
      if (trimmedUrl.startsWith('http://') || trimmedUrl.startsWith('https://')) {
        return `<a href="${trimmedUrl}" target="_blank" rel="noopener noreferrer nofollow" class="text-green-600 dark:text-green-400 hover:brightness-110 underline font-medium underline-offset-2 transition-all duration-200">${linkText}</a>`;
      }
      return linkText;
    }
  );
  
  // Paragraph wrapping (wrap non-block elements)
  const finalLines = result.split('\n');
  const wrapped: string[] = [];
  
  for (const line of finalLines) {
    const trimmed = line.trim();
    if (!trimmed) {
      wrapped.push('');
    } else if (
      trimmed.startsWith('<h') ||
      trimmed.startsWith('<ul') ||
      trimmed.startsWith('<ol') ||
      trimmed.startsWith('<li') ||
      trimmed.startsWith('<blockquote') ||
      trimmed.startsWith('</ul') ||
      trimmed.startsWith('</ol')
    ) {
      wrapped.push(line);
    } else {
      wrapped.push(`<p class="mb-4 leading-relaxed">${line}</p>`);
    }
  }
  
  return wrapped.join('\n');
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
        <Helmet>
          <title>AI-Curated Editorial Analysis | Environmental Journalism & News Product</title>
          <meta name="description" content="AI-powered editorial analysis of environmental journalism from nonprofit newsrooms. Discover trending climate stories, newsroom collaboration insights, and curated public lands reporting from independent local journalists." />
          <meta property="og:title" content="AI Editorial Analysis | Environmental Journalism" />
          <meta property="og:description" content="AI-powered editorial analysis featuring environmental journalism, newsroom collaboration insights, and curated climate reporting from independent nonprofit newsrooms." />
          <meta name="twitter:title" content="AI Editorial Analysis | Environmental Journalism" />
          <meta name="twitter:description" content="AI-powered editorial analysis featuring environmental journalism and newsroom collaboration insights from nonprofit newsrooms." />
        </Helmet>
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
      <Helmet>
        <title>AI-Curated Editorial Analysis | Environmental Journalism & News Product</title>
        <meta name="description" content="AI-powered editorial analysis of environmental journalism from nonprofit newsrooms. Discover trending climate stories, newsroom collaboration insights, and curated public lands reporting from independent local journalists." />
        <meta property="og:title" content="AI Editorial Analysis | Environmental Journalism" />
        <meta property="og:description" content="AI-powered editorial analysis featuring environmental journalism, newsroom collaboration insights, and curated climate reporting from independent nonprofit newsrooms." />
        <meta name="twitter:title" content="AI Editorial Analysis | Environmental Journalism" />
        <meta name="twitter:description" content="AI-powered editorial analysis featuring environmental journalism and newsroom collaboration insights from nonprofit newsrooms." />
      </Helmet>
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
                  className="prose-like text-base text-foreground markdown-content"
                  dangerouslySetInnerHTML={{ 
                    __html: renderMarkdown(editorialSummary)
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