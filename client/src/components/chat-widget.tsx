import { useState } from "react";
import { MessageSquare, X, Loader2, ExternalLink, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { useChat } from "@/hooks/use-chat";
import { useArticle } from "@/hooks/use-articles";
import { useSources } from "@/hooks/use-sources";
import { type ChatMessage } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";

export default function ChatWidget() {
  const {
    chatState,
    isLoading,
    sendMessage,
    openChat,
    closeChat,
    clearChat,
    suggestedQueries,
  } = useChat();

  const [inputValue, setInputValue] = useState("");

  const handleSendMessage = async () => {
    if (!inputValue.trim()) return;
    
    await sendMessage(inputValue, "list");
    setInputValue("");
  };

  const handleSuggestedQuery = async (query: string) => {
    await sendMessage(query, "generate");
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  if (!chatState.isOpen) {
    return (
      <div className="fixed bottom-4 right-4 z-50">
        <Button
          onClick={openChat}
          size="lg"
          className="h-14 w-14 rounded-full bg-primary hover:bg-primary/90 shadow-lg hover:shadow-xl transition-all duration-200 group"
          data-testid="button-open-chat"
        >
          <MessageSquare className="h-6 w-6 group-hover:scale-110 transition-transform" />
        </Button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 w-96 max-w-[calc(100vw-2rem)]">
      <Card className="shadow-2xl border-border bg-card">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 bg-primary text-primary-foreground rounded-t-lg">
          <CardTitle className="text-lg font-semibold">News Compass AI</CardTitle>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={clearChat}
              className="h-8 w-8 p-0 text-primary-foreground hover:bg-primary-foreground/20"
              data-testid="button-clear-chat"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={closeChat}
              className="h-8 w-8 p-0 text-primary-foreground hover:bg-primary-foreground/20"
              data-testid="button-close-chat"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {/* Messages Area */}
          <ScrollArea className="h-80 p-4">
            {chatState.messages.length === 0 ? (
              <div className="text-center py-8">
                <MessageSquare className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="font-medium text-foreground mb-2">Welcome to News Compass AI</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Ask me anything about the latest news and articles
                </p>
                
                {/* Suggested Queries */}
                {suggestedQueries.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">Try asking:</p>
                    <div className="flex flex-wrap gap-2 justify-center">
                      {suggestedQueries.slice(0, 3).map((query, index) => (
                        <Badge
                          key={index}
                          variant="secondary"
                          className="cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors text-xs"
                          onClick={() => handleSuggestedQuery(query)}
                          data-testid={`suggested-query-${index}`}
                        >
                          {query}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4" data-testid="message-list">
                {chatState.messages.map((message) => (
                  <ChatMessageBubble key={message.id} message={message} />
                ))}
                {isLoading && (
                  <div className="flex justify-start">
                    <div className="bg-muted rounded-lg p-3 max-w-[80%]">
                      <Loader2 className="h-4 w-4 animate-spin" />
                    </div>
                  </div>
                )}
                
                {/* Follow-up suggestions after messages */}
                {!isLoading && chatState.followUpSuggestions && chatState.followUpSuggestions.length > 0 && (
                  <div className="pt-2 space-y-2">
                    <p className="text-xs text-muted-foreground">Continue the conversation:</p>
                    <div className="flex flex-wrap gap-2">
                      {chatState.followUpSuggestions.slice(0, 3).map((query, index) => (
                        <Badge
                          key={index}
                          variant="outline"
                          className="cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors text-xs"
                          onClick={() => handleSuggestedQuery(query)}
                          data-testid={`suggested-query-${index}`}
                        >
                          {query}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </ScrollArea>

          {/* Input Area */}
          <div className="border-t border-border p-4">
            <div className="flex gap-2">
              <Input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Ask about news..."
                disabled={isLoading}
                className="flex-1"
                data-testid="input-chat-message"
              />
              <Button
                onClick={handleSendMessage}
                disabled={isLoading || !inputValue.trim()}
                className="px-4"
                data-testid="button-send-message"
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ChatMessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.type === "user";
  
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[80%] rounded-lg p-3 ${
          isUser
            ? "bg-primary text-primary-foreground"
            : "bg-muted text-foreground"
        }`}
        data-testid={`message-${message.type}-${message.id}`}
      >
        <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
        {!isUser && message.articleReferences.length > 0 && (
          <div className="mt-2 pt-2 border-t border-border/20">
            <p className="text-xs opacity-80 mb-1">Referenced Articles:</p>
            <ArticleReferences articleIds={message.articleReferences} />
          </div>
        )}
      </div>
    </div>
  );
}

function ArticleReferences({ articleIds }: { articleIds: string[] }) {
  const { data: sources } = useSources();

  return (
    <div className="space-y-2 mt-2">
      {articleIds.slice(0, 3).map((articleId) => (
        <ArticleReferenceItem 
          key={articleId} 
          articleId={articleId} 
          sources={sources || []} 
        />
      ))}
      {articleIds.length > 3 && (
        <p className="text-xs opacity-60">
          +{articleIds.length - 3} more article{articleIds.length - 3 !== 1 ? 's' : ''}
        </p>
      )}
    </div>
  );
}

function ArticleReferenceItem({ 
  articleId, 
  sources 
}: { 
  articleId: string; 
  sources: Array<{ id: string; name: string }>;
}) {
  const { data: article, isLoading } = useArticle(articleId);

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 p-2 rounded border border-border/30">
        <Loader2 className="h-3 w-3 animate-spin opacity-60" />
        <span className="text-xs opacity-60">Loading article...</span>
      </div>
    );
  }

  if (!article) {
    return (
      <div className="flex items-center gap-2 p-2 rounded border border-border/30">
        <span className="text-xs opacity-60">Article not found</span>
      </div>
    );
  }

  const source = sources.find(s => s.id === article.sourceId);
  const sourceName = source?.name || "Unknown Source";

  const handleArticleClick = () => {
    if (article.sourceUrl) {
      window.open(article.sourceUrl, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div 
      className="group cursor-pointer p-2 rounded border border-border/30 hover:border-primary/30 hover:bg-muted/50 transition-all duration-200"
      onClick={handleArticleClick}
      data-testid={`article-reference-${articleId}`}
    >
      <div className="flex items-start gap-2">
        <ExternalLink className="h-3 w-3 mt-0.5 opacity-60 group-hover:opacity-100 group-hover:text-primary transition-colors" />
        <div className="flex-1 min-w-0">
          <h4 className="text-xs font-medium text-foreground group-hover:text-primary transition-colors line-clamp-2 leading-tight">
            {article.title}
          </h4>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs opacity-60">{sourceName}</span>
            {article.publishedAt && (
              <>
                <span className="text-xs opacity-40">•</span>
                <div className="flex items-center gap-1">
                  <Calendar className="h-2.5 w-2.5 opacity-40" />
                  <span className="text-xs opacity-60">
                    {formatDistanceToNow(new Date(article.publishedAt), { addSuffix: true })}
                  </span>
                </div>
              </>
            )}
          </div>
          {article.summary && (
            <p className="text-xs opacity-60 mt-1 line-clamp-2 leading-tight">
              {article.summary}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}