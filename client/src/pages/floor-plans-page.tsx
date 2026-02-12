import { useQuery, useMutation } from "@tanstack/react-query";
import { useStoreContext } from "@/hooks/use-store-context";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useState } from "react";
import { Loader2, Map, Plus, Tag, X, FileImage } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

export default function FloorPlansPage() {
  const { activeStoreId } = useStoreContext();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [zoneInput, setZoneInput] = useState("");
  const [zones, setZones] = useState<string[]>([]);

  const { data: plans, isLoading } = useQuery<any[]>({
    queryKey: ["/api/floor-plans", { storeId: activeStoreId }],
    queryFn: async () => {
      const res = await fetch(`/api/floor-plans?storeId=${activeStoreId}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    enabled: !!activeStoreId
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/floor-plans", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/floor-plans"] });
      setOpen(false);
      resetForm();
      toast({ title: "Floor plan added" });
    },
    onError: () => {
      toast({ title: "Failed to save floor plan", variant: "destructive" });
    }
  });

  const resetForm = () => {
    setName("");
    setFileUrl("");
    setZoneInput("");
    setZones([]);
  };

  const addZone = () => {
    if (zoneInput.trim() && !zones.includes(zoneInput.trim())) {
      setZones([...zones, zoneInput.trim()]);
      setZoneInput("");
    }
  };

  const removeZone = (zone: string) => {
    setZones(zones.filter(z => z !== zone));
  };

  const handleSubmit = () => {
    if (!name.trim() || !fileUrl.trim()) return;
    createMutation.mutate({
      storeId: activeStoreId,
      name: name.trim(),
      fileUrl: fileUrl.trim(),
      mimeType: fileUrl.match(/\.pdf$/i) ? "application/pdf" : "image/jpeg",
      zones: zones.length ? zones : null
    });
  };

  if (isLoading) return <div className="h-96 flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-display font-bold text-foreground flex items-center gap-3" data-testid="text-page-title">
            <Map className="text-purple-600 w-8 h-8" />
            Floor Plans
          </h1>
          <p className="text-muted-foreground">Manage store layout and zone labels.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-floor-plan">
              <Plus className="mr-2 w-4 h-4" /> Add Floor Plan
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Add Floor Plan</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-foreground">Plan Name</label>
                <Input
                  placeholder="e.g. Main Store Layout"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  data-testid="input-plan-name"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">File URL (Image or PDF link)</label>
                <Input
                  placeholder="https://example.com/floorplan.png"
                  value={fileUrl}
                  onChange={(e) => setFileUrl(e.target.value)}
                  data-testid="input-plan-url"
                />
                <p className="text-xs text-muted-foreground mt-1">Paste a direct link to your floor plan image or PDF.</p>
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">Zone Labels (optional)</label>
                <div className="flex gap-2">
                  <Input
                    placeholder="e.g. Wine Aisle"
                    value={zoneInput}
                    onChange={(e) => setZoneInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addZone())}
                    data-testid="input-zone-label"
                  />
                  <Button type="button" variant="outline" size="icon" onClick={addZone} data-testid="button-add-zone">
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
                {zones.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {zones.map(z => (
                      <Badge key={z} variant="secondary" className="gap-1">
                        <Tag className="w-3 h-3" />
                        {z}
                        <button onClick={() => removeZone(z)} className="ml-1"><X className="w-3 h-3" /></button>
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
              <Button
                className="w-full"
                onClick={handleSubmit}
                disabled={!name.trim() || !fileUrl.trim() || createMutation.isPending}
                data-testid="button-save-floor-plan"
              >
                {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Save Floor Plan
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {plans?.length === 0 && (
        <div className="text-center py-20 border-2 border-dashed rounded-lg">
          <Map className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-20" />
          <h3 className="text-lg font-medium text-muted-foreground">No floor plans uploaded yet</h3>
          <p className="text-sm text-muted-foreground mt-1">Add a floor plan to help organize your store layout.</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {plans?.map((plan: any) => (
          <Card key={plan.id} data-testid={`card-floor-plan-${plan.id}`}>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2">
                <FileImage className="w-5 h-5 text-purple-600" />
                {plan.name}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {plan.mimeType?.startsWith("image") ? (
                <div className="border rounded-lg overflow-hidden bg-muted/30">
                  <img
                    src={plan.fileUrl}
                    alt={plan.name}
                    className="w-full h-48 object-contain"
                    data-testid={`img-floor-plan-${plan.id}`}
                  />
                </div>
              ) : (
                <a
                  href={plan.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-primary text-sm underline"
                  data-testid={`link-floor-plan-${plan.id}`}
                >
                  View PDF Floor Plan
                </a>
              )}
              {plan.zones?.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {plan.zones.map((zone: string) => (
                    <Badge key={zone} variant="outline" className="gap-1">
                      <Tag className="w-3 h-3" />
                      {zone}
                    </Badge>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
