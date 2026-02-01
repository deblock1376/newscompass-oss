import { useQuery } from "@tanstack/react-query";
import { useRoute } from "wouter";
import { Helmet } from "react-helmet-async";
import Header from "@/components/header";
import SourceManagerModal from "@/components/source-manager-modal";
import ChatWidget from "@/components/chat-widget";
import { useState, useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { Calendar, Users, ArrowLeft } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

interface SharedReportingArticle {
  id: string;
  title: string;
  customTitle?: string | null;
  summary?: string | null;
  content?: string | null;
  categories: string[];
  imageUrl?: string | null;
  showImage?: boolean;
  publishedAt?: string | null;
  source?: {
    id: string;
    name: string;
  } | null;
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
  result = result.replace(/(?<![*_])\*([^*]+)\*(?![*_])/g, '<em class="italic">$1</em>');
  result = result.replace(/(?<![*_])_([^_]+)_(?![*_])/g, '<em class="italic">$1</em>');
  result = result.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" class="text-green-600 hover:underline" target="_blank" rel="noopener noreferrer">$1</a>');
  
  const paragraphs = result.split('\n\n');
  result = paragraphs.map(p => {
    if (p.startsWith('<h') || p.startsWith('<ul') || p.startsWith('<ol') || 
        p.startsWith('<li') || p.startsWith('<blockquote') || p.startsWith('</')) {
      return p;
    }
    const trimmed = p.trim();
    if (trimmed && !trimmed.startsWith('<')) {
      return `<p class="mb-4 leading-relaxed">${trimmed}</p>`;
    }
    return p;
  }).join('\n');
  
  return result;
}

export default function SharedReportingArticlePage() {
  const [, params] = useRoute("/shared-reporting/:timestamp");
  const timestamp = params?.timestamp;
  
  const [showSourceManager, setShowSourceManager] = useState(false);

  const { data: article, isLoading, error } = useQuery<SharedReportingArticle>({
    queryKey: ['/api/shared-reporting', timestamp],
    enabled: !!timestamp,
  });

  const handleOpenSourceManager = () => {
    setShowSourceManager(true);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header onOpenSourceManager={handleOpenSourceManager} />
        <div className="max-w-4xl mx-auto px-4 py-12">
          <div className="animate-pulse">
            <div className="h-10 bg-muted rounded w-3/4 mb-4"></div>
            <div className="h-4 bg-muted rounded w-1/4 mb-8"></div>
            <div className="space-y-3">
              <div className="h-4 bg-muted rounded"></div>
              <div className="h-4 bg-muted rounded"></div>
              <div className="h-4 bg-muted rounded w-5/6"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !article) {
    return (
      <div className="min-h-screen bg-background">
        <Helmet>
          <title>Article Not Found | News Compass</title>
        </Helmet>
        <Header onOpenSourceManager={handleOpenSourceManager} />
        <div className="max-w-4xl mx-auto px-4 py-12">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-foreground mb-4">Article Not Found</h1>
            <p className="text-muted-foreground mb-6">This shared reporting article could not be found.</p>
            <Link href="/">
              <Button variant="outline">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Home
              </Button>
            </Link>
          </div>
        </div>
        <SourceManagerModal isOpen={showSourceManager} onClose={() => setShowSourceManager(false)} />
        <ChatWidget />
      </div>
    );
  }

  const displayTitle = article.customTitle || article.title;

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>{displayTitle} | Shared Reporting | News Compass</title>
        <meta name="description" content={article.summary || `Shared reporting article: ${displayTitle}`} />
      </Helmet>
      
      <Header onOpenSourceManager={handleOpenSourceManager} />
      
      <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Link href="/" className="inline-flex items-center gap-2 text-green-600 hover:text-green-700 mb-6">
          <ArrowLeft className="w-4 h-4" />
          Back to Articles
        </Link>

        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl p-6 mb-8">
          <div className="flex items-center gap-2 mb-3">
            <Users className="w-5 h-5" />
            <span className="font-medium">Shared Reporting</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold mb-4">{displayTitle}</h1>
          
          {article.publishedAt && (
            <div className="flex items-center gap-2 text-blue-100">
              <Calendar className="w-4 h-4" />
              <span>{formatDate(article.publishedAt)}</span>
            </div>
          )}
        </div>

        {article.categories && article.categories.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-6">
            {article.categories.map((category) => (
              <Badge key={category} variant="secondary" className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100">
                {category}
              </Badge>
            ))}
          </div>
        )}

        {article.imageUrl && article.showImage && (
          <div className="mb-8">
            <img 
              src={article.imageUrl} 
              alt={displayTitle}
              className="w-full h-auto rounded-lg shadow-md"
            />
          </div>
        )}

        {article.summary && (
          <div className="bg-muted/50 border-l-4 border-green-600 p-4 mb-8 rounded-r-lg">
            <p className="text-lg text-foreground font-medium italic">{article.summary}</p>
          </div>
        )}

        {article.content && (
          <div 
            className="prose prose-lg max-w-none text-foreground"
            dangerouslySetInnerHTML={{ __html: renderMarkdown(article.content) }}
          />
        )}

        <div className="mt-12 pt-8 border-t border-border">
          <p className="text-sm text-muted-foreground">
            This article was synthesized from shared reporting across multiple newsrooms to provide comprehensive coverage on this topic.
          </p>
        </div>
      </article>

      <SourceManagerModal isOpen={showSourceManager} onClose={() => setShowSourceManager(false)} />
      <ChatWidget />
    </div>
  );
}
