import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import Header from "@/components/header";
import SourceManagerModal from "@/components/source-manager-modal";
import ChatWidget from "@/components/chat-widget";
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

type Actionability = "time-sensitive" | "act-this-week" | "monitoring-only";

interface CollaborationOpportunity {
  topic: string;
  feedsInvolved: string[];
  opportunity: string;
  impact: string;
  actionability?: Actionability;
  recencyNote?: string;
}

interface CollaborationResponse {
  opportunities: CollaborationOpportunity[];
  summary: string;
  generatedAt?: string;
}

function renderMarkdown(text: string): string {
  let escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
  
  const lines = escaped.split('\n');
  const processed: string[] = [];
  let inList = false;
  let listType: 'ul' | 'ol' | null = null;
  
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    
    const headerMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (headerMatch) {
      const level = headerMatch[1].length;
      const content = headerMatch[2];
      const sizes = ['text-2xl', 'text-xl', 'text-lg', 'text-base', 'text-sm', 'text-sm'];
      const weights = ['font-bold', 'font-bold', 'font-semibold', 'font-semibold', 'font-medium', 'font-medium'];
      processed.push(`<h${level} class="${sizes[level - 1]} ${weights[level - 1]} text-foreground mt-6 mb-3 first:mt-0">${content}</h${level}>`);
      continue;
    }
    
    const quoteMatch = line.match(/^>\s+(.+)$/);
    if (quoteMatch) {
      const content = quoteMatch[1];
      processed.push(`<blockquote class="border-l-4 border-green-600 pl-4 py-2 my-4 italic text-muted-foreground bg-green-50 dark:bg-green-950/20">${content}</blockquote>`);
      continue;
    }
    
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
    
    if (inList && !ulMatch && !olMatch) {
      processed.push(`</${listType}>`);
      inList = false;
      listType = null;
    }
    
    if (line.trim()) {
      processed.push(line);
    } else {
      processed.push('');
    }
  }
  
  if (inList) {
    processed.push(`</${listType}>`);
  }
  
  let result = processed.join('\n');
  
  result = result.replace(/\*\*(.+?)\*\*/g, '<strong class="font-bold text-foreground">$1</strong>');
  result = result.replace(/__(.+?)__/g, '<strong class="font-bold text-foreground">$1</strong>');
  
  result = result.replace(/(?<!\*)\*(?!\*)([^*]+?)(?<!\*)\*(?!\*)/g, '<em class="italic">$1</em>');
  result = result.replace(/(?<!_)_(?!_)([^_]+?)(?<!_)_(?!_)/g, '<em class="italic">$1</em>');
  
  result = result.replace(/`([^`]+?)`/g, '<code class="px-2 py-1 bg-muted rounded text-sm font-mono text-green-700 dark:text-green-400">$1</code>');
  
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

export default function Collaborate() {
  const [isSourceManagerOpen, setIsSourceManagerOpen] = useState(false);
  const { toast } = useToast();
  
  const { data: collaborationData, isLoading, error, isError } = useQuery<CollaborationResponse>({
    queryKey: ["/api/collaborate"],
    retry: 1
  });

  useEffect(() => {
    if (isError) {
      toast({
        title: "Error Loading Collaboration Analysis",
        description: "Unable to load collaboration opportunities. Please try again later.",
        variant: "destructive"
      });
    }
  }, [isError, toast]);
  
  const handleOpenSourceManager = () => {
    setIsSourceManagerOpen(true);
  };
  
  const handleCloseSourceManager = () => {
    setIsSourceManagerOpen(false);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background eco-bg" data-testid="collaborate-page">
        <Header onOpenSourceManager={handleOpenSourceManager} />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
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
    <div className="min-h-screen bg-background eco-bg" data-testid="collaborate-page">
      <Header onOpenSourceManager={handleOpenSourceManager} />
      
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-blue-600 to-indigo-500 rounded-xl flex items-center justify-center shadow-md">
              <Users className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-foreground">Collaboration Opportunities</h1>
              <p className="text-muted-foreground">Strategic partnerships across newsrooms for stronger journalism</p>
            </div>
          </div>
          <Link href="/authors" className="inline-flex items-center gap-2 text-green-600 hover:text-green-700 font-medium mb-4">
            <Users className="w-4 h-4" />
            Browse Authors & Journalists
          </Link>
        </div>

        {collaborationData?.summary && (
          <div className="bg-card border border-border shadow-sm rounded-xl overflow-hidden mb-8">
            <div className="p-8">
              <div className="max-w-[65ch] mx-auto">
                <div 
                  className="prose-like text-base text-foreground markdown-content"
                  dangerouslySetInnerHTML={{ 
                    __html: renderMarkdown(collaborationData.summary)
                  }}
                  data-testid="collaboration-summary-content"
                />
              </div>
            </div>
          </div>
        )}

        {isError ? (
          <div className="bg-card border border-red-200 dark:border-red-800 rounded-xl p-8 text-center">
            <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-8 h-8 text-red-600 dark:text-red-400" />
            </div>
            <h3 className="text-lg font-medium text-foreground mb-2">Analysis Unavailable</h3>
            <p className="text-muted-foreground">
              Unable to load collaboration analysis. Please check your connection and try again.
            </p>
          </div>
        ) : collaborationData?.opportunities && collaborationData.opportunities.length > 0 ? (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold text-foreground mb-4">Detailed Opportunities</h2>
            {collaborationData.opportunities.map((opportunity, index) => (
              <Card key={index} className="border-border" data-testid={`opportunity-card-${index}`}>
                <CardHeader>
                  <CardTitle className="text-lg flex items-start gap-3">
                    <span className="flex-shrink-0 w-8 h-8 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded-full flex items-center justify-center text-sm font-bold">
                      {index + 1}
                    </span>
                    <span className="flex-1">{opportunity.topic}</span>
                    {opportunity.actionability && (
                      <Badge 
                        className={`text-xs ${
                          opportunity.actionability === 'time-sensitive' 
                            ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
                            : opportunity.actionability === 'act-this-week'
                            ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300'
                            : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
                        }`}
                        data-testid={`actionability-badge-${index}`}
                      >
                        {opportunity.actionability === 'time-sensitive' ? '🔥 Time-Sensitive' 
                          : opportunity.actionability === 'act-this-week' ? '⏰ Act This Week'
                          : '👀 Monitoring Only'}
                      </Badge>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <h4 className="font-semibold text-sm text-muted-foreground mb-2">Newsrooms Involved</h4>
                    <div className="flex flex-wrap gap-2">
                      {opportunity.feedsInvolved.map((feed, idx) => (
                        <Badge key={idx} variant="secondary" className="text-xs" data-testid={`feed-badge-${index}-${idx}`}>
                          {feed}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  
                  <div>
                    <h4 className="font-semibold text-sm text-muted-foreground mb-2">Collaboration Opportunity</h4>
                    <p className="text-foreground" data-testid={`opportunity-text-${index}`}>{opportunity.opportunity}</p>
                  </div>
                  
                  <div>
                    <h4 className="font-semibold text-sm text-muted-foreground mb-2">Potential Audience Impact</h4>
                    <p className="text-foreground" data-testid={`impact-text-${index}`}>{opportunity.impact}</p>
                  </div>
                  
                  {opportunity.recencyNote && (
                    <div className="pt-2 border-t border-border">
                      <p className="text-sm text-muted-foreground italic" data-testid={`recency-note-${index}`}>
                        📅 {opportunity.recencyNote}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
              <Users className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-medium text-foreground mb-2">No Collaboration Opportunities Found</h3>
            <p className="text-muted-foreground">Analysis is currently unavailable or no opportunities were identified. Please check back later.</p>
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
