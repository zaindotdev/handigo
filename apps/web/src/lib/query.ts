"use client";

import {
  QueryClient,
  MutationCache,
  QueryCache,
  type DefaultOptions,
} from "@tanstack/react-query";

const isDev = process.env.NODE_ENV !== "production";

const defaultOptions: DefaultOptions = {
  queries: {
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
    gcTime: 1000 * 60 * 5,
    staleTime: 1000 * 60 * 2,
  },
  mutations: {
    retry: false,
  },
};

export function createQueryClient() {
  return new QueryClient({
    defaultOptions,
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) => {
        console.error(
          `Mutation error${mutation.options.mutationKey ? ` [${mutation.options.mutationKey}]` : ""}:`,
          error,
        );
      },
      onSuccess: (data, _variables, _context, mutation) => {
        if (isDev) {
          console.log(
            `Mutation success${mutation.options.mutationKey ? ` [${mutation.options.mutationKey}]` : ""}:`,
            data,
          );
        }
      },
    }),
    queryCache: new QueryCache({
      onError: (error, query) => {
        console.error(`Query error [${JSON.stringify(query.queryKey)}]:`, error);
      },
      onSuccess: (data, query) => {
        if (isDev) {
          console.log(`Query success [${JSON.stringify(query.queryKey)}]:`, data);
        }
      },
    }),
  });
}
