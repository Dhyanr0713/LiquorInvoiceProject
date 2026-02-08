import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";

export function useInvoices(storeId: number) {
  return useQuery({
    queryKey: [api.invoices.list.path, storeId],
    queryFn: async () => {
      if (!storeId) return [];
      const url = `${api.invoices.list.path}?storeId=${storeId}`;
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch invoices");
      return api.invoices.list.responses[200].parse(await res.json());
    },
    enabled: !!storeId,
  });
}

export function useInvoice(id: number) {
  return useQuery({
    queryKey: [api.invoices.get.path, id],
    queryFn: async () => {
      const url = buildUrl(api.invoices.get.path, { id });
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch invoice");
      return api.invoices.get.responses[200].parse(await res.json());
    },
  });
}

export function useUploadInvoice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ storeId, file }: { storeId: number; file: File }) => {
      const formData = new FormData();
      formData.append("storeId", String(storeId));
      formData.append("file", file);

      const res = await fetch(api.invoices.upload.path, {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      
      if (!res.ok) throw new Error("Failed to upload invoice");
      return api.invoices.upload.responses[201].parse(await res.json());
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [api.invoices.list.path, variables.storeId] });
      queryClient.invalidateQueries({ queryKey: [api.dashboard.stats.path] });
    },
  });
}
