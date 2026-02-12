import { useQuery, useMutation } from "@tanstack/react-query";
import { useStoreContext } from "@/hooks/use-store-context";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useState } from "react";
import { Loader2, Trash2, Plus, Calendar, AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import type { Product } from "@shared/schema";

const REASONS = [
  { value: "spill", label: "Spill" },
  { value: "breakage", label: "Breakage" },
  { value: "theft", label: "Theft" },
  { value: "adjustment", label: "Adjustment" },
];

export default function ShrinkagePage() {
  const { activeStoreId } = useStoreContext();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [productId, setProductId] = useState("");
  const [bottlesLost, setBottlesLost] = useState("");
  const [reason, setReason] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [floorPlanZone, setFloorPlanZone] = useState("");
  const [notes, setNotes] = useState("");
  const [summaryRange, setSummaryRange] = useState(30);

  const { data: products } = useQuery<Product[]>({
    queryKey: ["/api/products", { storeId: activeStoreId }],
    queryFn: async () => {
      const res = await fetch(`/api/products?storeId=${activeStoreId}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    enabled: !!activeStoreId
  });

  const { data: shrinkage, isLoading } = useQuery<any[]>({
    queryKey: ["/api/shrinkage", { storeId: activeStoreId }],
    queryFn: async () => {
      const res = await fetch(`/api/shrinkage?storeId=${activeStoreId}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    enabled: !!activeStoreId
  });

  const { data: summary } = useQuery<any>({
    queryKey: ["/api/dashboard/shrinkage-summary", { storeId: activeStoreId, days: summaryRange }],
    queryFn: async () => {
      const res = await fetch(`/api/dashboard/shrinkage-summary?storeId=${activeStoreId}&days=${summaryRange}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    enabled: !!activeStoreId
  });

  const { data: floorPlans } = useQuery<any[]>({
    queryKey: ["/api/floor-plans", { storeId: activeStoreId }],
    queryFn: async () => {
      const res = await fetch(`/api/floor-plans?storeId=${activeStoreId}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    enabled: !!activeStoreId
  });

  const allZones = floorPlans?.flatMap((fp: any) => fp.zones || []) || [];

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/shrinkage", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/shrinkage"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/shrinkage-summary"] });
      queryClient.invalidateQueries({ queryKey: ["/api/inventory"] });
      setOpen(false);
      resetForm();
      toast({ title: "Shrinkage event logged" });
    },
    onError: () => {
      toast({ title: "Failed to log shrinkage", variant: "destructive" });
    }
  });

  const resetForm = () => {
    setProductId("");
    setBottlesLost("");
    setReason("");
    setDate(new Date().toISOString().split("T")[0]);
    setFloorPlanZone("");
    setNotes("");
  };

  const handleSubmit = () => {
    if (!productId || !bottlesLost || !reason || !date) return;
    createMutation.mutate({
      storeId: activeStoreId,
      productId: Number(productId),
      bottlesLost: Number(bottlesLost),
      reason,
      date,
      floorPlanZone: floorPlanZone || null,
      notes: notes || null
    });
  };

  const prodMap = new Map(products?.map(p => [p.id, p]) || []);

  const reasonColor = (r: string) => {
    switch (r) {
      case "theft": return "destructive";
      case "breakage": return "secondary";
      case "spill": return "outline";
      default: return "secondary";
    }
  };

  if (isLoading) return <div className="h-96 flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-display font-bold text-foreground flex items-center gap-3" data-testid="text-page-title">
            <Trash2 className="text-red-600 w-8 h-8" />
            Inventory Shrinkage
          </h1>
          <p className="text-muted-foreground">Track and manage inventory losses.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-log-shrinkage">
              <Plus className="mr-2 w-4 h-4" /> Log Shrinkage
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Log Shrinkage Event</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-foreground">Product</label>
                <Select value={productId} onValueChange={setProductId}>
                  <SelectTrigger data-testid="select-shrinkage-product">
                    <SelectValue placeholder="Select product" />
                  </SelectTrigger>
                  <SelectContent>
                    {products?.map(p => (
                      <SelectItem key={p.id} value={String(p.id)}>{p.canonicalName} ({p.brand})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">Bottles Lost</label>
                <Input
                  type="number"
                  min="1"
                  placeholder="Number of bottles"
                  value={bottlesLost}
                  onChange={(e) => setBottlesLost(e.target.value)}
                  data-testid="input-bottles-lost"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">Reason</label>
                <Select value={reason} onValueChange={setReason}>
                  <SelectTrigger data-testid="select-shrinkage-reason">
                    <SelectValue placeholder="Select reason" />
                  </SelectTrigger>
                  <SelectContent>
                    {REASONS.map(r => (
                      <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">Date</label>
                <Input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  data-testid="input-shrinkage-date"
                />
              </div>
              {allZones.length > 0 && (
                <div>
                  <label className="text-sm font-medium text-foreground">Floor Zone (optional)</label>
                  <Select value={floorPlanZone} onValueChange={setFloorPlanZone}>
                    <SelectTrigger data-testid="select-shrinkage-zone">
                      <SelectValue placeholder="Select zone" />
                    </SelectTrigger>
                    <SelectContent>
                      {allZones.map((z: string) => (
                        <SelectItem key={z} value={z}>{z}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div>
                <label className="text-sm font-medium text-foreground">Notes (optional)</label>
                <Textarea
                  placeholder="Additional details..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  data-testid="input-shrinkage-notes"
                />
              </div>
              <Button
                className="w-full"
                onClick={handleSubmit}
                disabled={!productId || !bottlesLost || !reason || createMutation.isPending}
                data-testid="button-save-shrinkage"
              >
                {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Log Shrinkage
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[7, 30, 90].map(days => (
          <Card
            key={days}
            className={`cursor-pointer ${summaryRange === days ? "border-red-400" : ""}`}
            onClick={() => setSummaryRange(days)}
            data-testid={`card-shrinkage-summary-${days}`}
          >
            <CardContent className="p-5">
              <p className="text-sm text-muted-foreground">{days}-Day Shrinkage</p>
              <p className="text-2xl font-bold font-display mt-1">
                {summaryRange === days ? (summary?.totalLost || 0) : "..."}
              </p>
              <p className="text-xs text-muted-foreground mt-1">bottles lost</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Shrinkage History</CardTitle>
        </CardHeader>
        <CardContent>
          {shrinkage?.length === 0 ? (
            <div className="text-center py-10">
              <AlertCircle className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-20" />
              <p className="text-muted-foreground">No shrinkage events recorded yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {shrinkage?.map((s: any) => {
                const prod = prodMap.get(s.productId);
                return (
                  <div key={s.id} className="flex items-center justify-between border-b pb-3 last:border-0 last:pb-0" data-testid={`row-shrinkage-${s.id}`}>
                    <div className="space-y-1">
                      <p className="font-medium text-sm">{prod?.canonicalName || `Product #${s.productId}`}</p>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant={reasonColor(s.reason) as any} className="text-xs capitalize">{s.reason}</Badge>
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Calendar className="w-3 h-3" /> {s.date}
                        </span>
                        {s.floorPlanZone && (
                          <Badge variant="outline" className="text-xs">{s.floorPlanZone}</Badge>
                        )}
                      </div>
                      {s.notes && <p className="text-xs text-muted-foreground">{s.notes}</p>}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-red-600">-{s.bottlesLost}</p>
                      <p className="text-[10px] text-muted-foreground">bottles</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
