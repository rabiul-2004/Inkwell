import { QueryClient } from "@tanstack/react-query";

/**
 * One cache for all server state in the app.
 *
 * Chat data is refreshed by socket events rather than by aggressive polling,
 * so a short stale time keeps navigation instant without showing stale lists.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});
