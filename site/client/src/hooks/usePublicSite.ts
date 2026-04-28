import { trpc } from "@/lib/trpc";

export function usePublicSiteSnapshot() {
  const query = trpc.sitePublic.snapshot.useQuery(undefined, {
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  return {
    data: query.data,
    site: query.data?.site ?? null,
    events: query.data?.events ?? [],
    loginUrl: query.data?.loginUrl ?? "",
    appUrl: query.data?.appUrl ?? "",
    realtimeUrl: query.data?.realtimeUrl ?? query.data?.appUrl ?? "",
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  };
}
