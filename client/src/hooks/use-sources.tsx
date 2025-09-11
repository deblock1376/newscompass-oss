import { useQuery } from "@tanstack/react-query";
import { type Source } from "@shared/schema";

export function useSources() {
  return useQuery<Source[]>({
    queryKey: ["/api/sources"],
    queryFn: async () => {
      const response = await fetch("/api/sources", { credentials: "include" });
      if (!response.ok) {
        throw new Error(`${response.status}: ${response.statusText}`);
      }
      return response.json();
    },
  });
}

export function useSource(id: string) {
  return useQuery<Source>({
    queryKey: ["/api/sources", id],
    queryFn: async () => {
      const response = await fetch(`/api/sources/${id}`, { credentials: "include" });
      if (!response.ok) {
        throw new Error(`${response.status}: ${response.statusText}`);
      }
      return response.json();
    },
  });
}
