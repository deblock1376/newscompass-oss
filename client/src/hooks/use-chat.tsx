import { useState, useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type ChatQuery, type ChatResponse, type ChatMessage } from "@shared/schema";

interface ChatState {
  messages: ChatMessage[];
  conversationId: string | null;
  isOpen: boolean;
  followUpSuggestions: string[];
}

interface ChatHook {
  // State
  chatState: ChatState;
  isLoading: boolean;
  
  // Actions
  sendMessage: (message: string, mode?: ChatQuery['mode']) => Promise<void>;
  openChat: () => void;
  closeChat: () => void;
  clearChat: () => void;
  
  // Suggestions
  suggestedQueries: string[];
  isLoadingSuggestions: boolean;
}

export function useChat(): ChatHook {
  const queryClient = useQueryClient();
  const [chatState, setChatState] = useState<ChatState>({
    messages: [],
    conversationId: null,
    isOpen: false,
    followUpSuggestions: [],
  });

  // Fetch suggested queries
  const { data: suggestions = [], isLoading: isLoadingSuggestions } = useQuery({
    queryKey: ["/api/chat/suggestions"],
    queryFn: async () => {
      const response = await fetch("/api/chat/suggestions", { credentials: "include" });
      if (!response.ok) {
        throw new Error(`${response.status}: ${response.statusText}`);
      }
      const data = await response.json();
      return data.suggestions as string[];
    },
  });

  // Chat mutation for sending messages
  const chatMutation = useMutation({
    mutationFn: async ({ message, mode = "list" }: { message: string; mode?: ChatQuery['mode'] }) => {
      const body: ChatQuery = {
        query: message,
        mode,
        conversationId: chatState.conversationId || undefined,
        previousQueries: chatState.messages
          .filter(m => m.type === "user")
          .map(m => m.content)
          .slice(-5), // Keep last 5 user messages for context
        maxResults: 10,
      };

      const response = await fetch("/api/chat/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        throw new Error(`${response.status}: ${response.statusText}`);
      }

      return response.json() as Promise<ChatResponse>;
    },
    onSuccess: (response, { message }) => {
      const userMessage: ChatMessage = {
        id: generateMessageId(),
        type: "user",
        content: message,
        timestamp: new Date().toISOString(),
        articleReferences: [],
      };

      const assistantMessage: ChatMessage = {
        id: generateMessageId(),
        type: "assistant",
        content: response.response,
        timestamp: new Date().toISOString(),
        articleReferences: response.articleReferences.map(ref => ref.id),
      };

      setChatState(prev => ({
        ...prev,
        conversationId: response.conversationId,
        messages: [...prev.messages, userMessage, assistantMessage],
        followUpSuggestions: response.suggestedQueries || [],
      }));

      // Invalidate suggestions to get fresh ones
      queryClient.invalidateQueries({ queryKey: ["/api/chat/suggestions"] });
    },
  });

  const sendMessage = useCallback(async (message: string, mode: ChatQuery['mode'] = "list") => {
    if (!message.trim()) return;
    await chatMutation.mutateAsync({ message, mode });
  }, [chatMutation]);

  const openChat = useCallback(() => {
    setChatState(prev => ({ ...prev, isOpen: true }));
  }, []);

  const closeChat = useCallback(() => {
    setChatState(prev => ({ ...prev, isOpen: false }));
  }, []);

  const clearChat = useCallback(() => {
    setChatState(prev => ({
      ...prev,
      messages: [],
      conversationId: null,
      followUpSuggestions: [],
    }));
  }, []);

  return {
    chatState,
    isLoading: chatMutation.isPending,
    sendMessage,
    openChat,
    closeChat,
    clearChat,
    suggestedQueries: suggestions,
    isLoadingSuggestions,
  };
}

// Helper function to generate unique message IDs
function generateMessageId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}