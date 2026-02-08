import { useQuery } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";

export function useDashboardStats(storeId: number) {
  return useQuery({
    queryKey: [api.dashboard.stats.path, storeId],
    queryFn: async () => {
      if (!storeId) return null;
      const url = `${api.dashboard.stats.path}?storeId=${storeId}`;
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch stats");
      return api.dashboard.stats.responses[200].parse(await res.json());
    },
    enabled: !!storeId,
  });
}

export function useDeadStock(storeId: number, days = 60) {
  return useQuery({
    queryKey: [api.dashboard.deadStock.path, storeId, days],
    queryFn: async () => {
      if (!storeId) return [];
      const url = `${api.dashboard.deadStock.path}?storeId=${storeId}&days=${days}`;
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch dead stock");
      return api.dashboard.deadStock.responses[200].parse(await res.json());
    },
    enabled: !!storeId,
  });
}

export function useReorderAlerts(storeId: number) {
  return useQuery({
    queryKey: [api.dashboard.reorder.path, storeId],
    queryFn: async () => {
      if (!storeId) return [];
      const url = `${api.dashboard.reorder.path}?storeId=${storeId}`;
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch reorder alerts");
      return api.dashboard.reorder.responses[200].parse(await res.json());
    },
    enabled: !!storeId,
  });
}
