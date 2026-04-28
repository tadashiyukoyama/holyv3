import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { useAuthLocal } from "@/contexts/AuthLocalContext";

export function useRooms() {
  const { token } = useAuthLocal();
  return useQuery({
    queryKey: ["rooms"],
    queryFn: () => apiFetch<{ rooms: any[] }>("/api/tables/rooms", { token }),
  });
}

export function useTables(roomId?: string | null) {
  const { token } = useAuthLocal();
  return useQuery({
    queryKey: ["tables", roomId || "all"],
    queryFn: () =>
      apiFetch<{ tables: any[] }>(`/api/tables${roomId ? `?roomId=${roomId}` : ""}`, { token }),
  });
}

export function useReservations(date?: string, roomId?: string | null) {
  const { token } = useAuthLocal();
  const params = new URLSearchParams();
  if (date) params.set("date", date);
  if (roomId) params.set("roomId", roomId);
  const suffix = params.toString() ? `?${params.toString()}` : "";
  return useQuery({
    queryKey: ["reservations", date || "all", roomId || "all"],
    queryFn: () => apiFetch<{ reservations: any[] }>(`/api/reservations${suffix}`, { token }),
  });
}

export function useEvents() {
  const { token } = useAuthLocal();
  return useQuery({
    queryKey: ["events"],
    queryFn: () => apiFetch<{ events: any[] }>("/api/events", { token }),
  });
}

export function useWaitlist(roomId?: string | null) {
  const { token } = useAuthLocal();
  const params = new URLSearchParams();
  if (roomId) params.set("roomId", roomId);
  const suffix = params.toString() ? `?${params.toString()}` : "";
  return useQuery({
    queryKey: ["waitlist", roomId || "all"],
    queryFn: () => apiFetch<{ waitlist: any[] }>(`/api/waitlist${suffix}`, { token }),
  });
}

export function useCustomers(q?: string) {
  const { token } = useAuthLocal();
  return useQuery({
    queryKey: ["customers", q || ""],
    queryFn: () => apiFetch<{ customers: any[] }>(`/api/customers${q ? `?q=${encodeURIComponent(q)}` : ""}`, { token }),
  });
}

export function useSettings() {
  const { token } = useAuthLocal();
  return useQuery({
    queryKey: ["settings"],
    queryFn: () => apiFetch<{ settings: Record<string, string> }>("/api/settings", { token }),
  });
}

export function useMessagingStatus() {
  const { token } = useAuthLocal();
  return useQuery({
    queryKey: ["messaging_status"],
    queryFn: () => apiFetch<any>("/api/messaging/status", { token }),
  });
}

export function useMessagingChannels() {
  const { token } = useAuthLocal();
  return useQuery({
    queryKey: ["messaging_channels"],
    queryFn: () => apiFetch<{ channels: any[] }>("/api/messaging/channels", { token }),
  });
}

export function useMessagingConversations(filters?: { channelCode?: string; q?: string; status?: string; limit?: number; refetchInterval?: number | false }) {
  const { token } = useAuthLocal();
  const params = new URLSearchParams();
  if (filters?.channelCode) params.set("channelCode", filters.channelCode);
  if (filters?.q) params.set("q", filters.q);
  if (filters?.status) params.set("status", filters.status);
  if (filters?.limit) params.set("limit", String(filters.limit));
  const suffix = params.toString() ? `?${params.toString()}` : "";
  return useQuery({
    queryKey: ["messaging_conversations", filters?.channelCode || "all", filters?.q || "", filters?.status || "", filters?.limit || 20],
    queryFn: () => apiFetch<{ conversations: any[] }>(`/api/messaging/conversations${suffix}`, { token }),
    refetchInterval: filters?.refetchInterval ?? 6000,
    refetchIntervalInBackground: true,
  });
}

export function useConversationBundle(conversationId?: string | null, options?: { refetchInterval?: number | false }) {
  const { token } = useAuthLocal();
  return useQuery({
    queryKey: ["messaging_bundle", conversationId || "none"],
    queryFn: () => apiFetch<any>(`/api/messaging/conversations/${conversationId}`, { token }),
    enabled: !!conversationId,
    refetchInterval: conversationId ? options?.refetchInterval ?? 3000 : false,
    refetchIntervalInBackground: true,
  });
}

export function useMessagingAlerts(limit = 10) {
  const { token } = useAuthLocal();
  return useQuery({
    queryKey: ["messaging_alerts", limit],
    queryFn: () => apiFetch<{ alerts: any[] }>(`/api/messaging/alerts?limit=${limit}`, { token }),
  });
}

export function useManagerTasks(limit = 10) {
  const { token } = useAuthLocal();
  return useQuery({
    queryKey: ["manager_tasks", limit],
    queryFn: () => apiFetch<{ tasks: any[] }>(`/api/messaging/tasks?limit=${limit}`, { token }),
  });
}

export function useManagerDocuments(limit = 10) {
  const { token } = useAuthLocal();
  return useQuery({
    queryKey: ["manager_documents", limit],
    queryFn: () => apiFetch<{ documents: any[] }>(`/api/messaging/documents?limit=${limit}`, { token }),
  });
}

export function useManagerContacts(limit = 10) {
  const { token } = useAuthLocal();
  return useQuery({
    queryKey: ["manager_contacts", limit],
    queryFn: () => apiFetch<{ contacts: any[] }>(`/api/messaging/manager-contacts?limit=${limit}`, { token }),
  });
}

export function useOccupancy(date: string, time: string, roomId?: string | null) {
  const { token } = useAuthLocal();
  return useQuery({
    queryKey: ["occupancy", date, time, roomId || ""],
    queryFn: () =>
      apiFetch<{ tables: any[] }>(`/api/occupancy?date=${date}&time=${time}${roomId ? `&roomId=${roomId}` : ""}`, { token }),
    enabled: !!date && !!time,
    staleTime: 5000,
  });
}

export function useSupportTools() {
  const { token } = useAuthLocal();
  return useQuery({
    queryKey: ["support_tools"],
    queryFn: () => apiFetch<{ tools: any[] }>("/api/support/tools", { token }),
  });
}

export function useSupportScan() {
  const { token } = useAuthLocal();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<any>("/api/support/scan", { method: "POST", token }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["support_tools"] });
    },
  });
}

export function useAssignToTable() {
  const { token } = useAuthLocal();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: any) => apiFetch<any>("/api/assign/table", { method: "POST", body, token }),
    onSuccess: () => {
      qc.invalidateQueries();
    },
  });
}


