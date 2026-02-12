import { useQuery, useMutation } from "@tanstack/react-query";
import { useStoreContext } from "@/hooks/use-store-context";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Loader2, Search, Package, Calendar, Plus, AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import type { CurrentInventoryItem, Product, Distributor } from "@shared/schema";

export default function InventoryPage() {
  const { activeStoreId } = useStoreContext();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [manualOpen, setManualOpen] = useState(false);

  const [selectedProductId, setSelectedProductId] = useState("");
  const [newProductName, setNewProductName] = useState("");
  const [brand, setBrand] = useState("");
  const [sizeMl, setSizeMl] = useState("");
  const [cases, setCases] = useState("");
  const [bottlesPerCase, setBottlesPerCase] = useState("");
  const [costPerCase, setCostPerCase] = useState("");
  const [distributorId, setDistributorId] = useState("");
  const [datePurchased, setDatePurchased] = useState(new Date().toISOString().split("T")[0]);
  const [manualNotes, setManualNotes] = useState("");
  const [bottleSize, setBottleSize] = useState("");
  const [isNewProduct, setIsNewProduct] = useState(false);

  const { data: inventory, isLoading } = useQuery<CurrentInventoryItem[]>({
    queryKey: ["/api/inventory", activeStoreId],
    enabled: !!activeStoreId
  });

  const { data: products } = useQuery<Product[]>({
    queryKey: ["/api/products", { storeId: activeStoreId }],
    queryFn: async () => {
      const res = await fetch(`/api/products?storeId=${activeStoreId}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    enabled: !!activeStoreId
  });

  const { data: distributors } = useQuery<Distributor[]>({
    queryKey: ["/api/distributors", { storeId: activeStoreId }],
    queryFn: async () => {
      const res = await fetch(`/api/distributors?storeId=${activeStoreId}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    enabled: !!activeStoreId
  });

  const totalBottles = (Number(cases) || 0) * (Number(bottlesPerCase) || 0);
  const costPerBottle = Number(bottlesPerCase) > 0 ? (Number(costPerCase) || 0) / Number(bottlesPerCase) : 0;
  const totalAmount = (Number(cases) || 0) * (Number(costPerCase) || 0);

  const manualMutation = useMutation({
    mutationFn: async () => {
      let productIdFinal = Number(selectedProductId);
      if (isNewProduct && newProductName.trim()) {
        const prodRes = await apiRequest("POST", "/api/products", {
          storeId: activeStoreId,
          canonicalName: newProductName.trim(),
          brand: brand.trim(),
          sizeMl: Number(sizeMl) || 750,
        });
        const newProd = await prodRes.json();
        productIdFinal = newProd.id;
      }

      const invoiceRes = await apiRequest("POST", "/api/invoices/manual", {
        storeId: activeStoreId,
        distributorId: Number(distributorId),
        invoiceDate: datePurchased,
        totalAmount: String(totalAmount),
        manualEntry: true,
        notes: manualNotes || null,
        processingStatus: "processed",
        items: [{
          productId: productIdFinal,
          cases: Number(cases),
          bottlesPerCase: Number(bottlesPerCase),
          totalBottles,
          costPerCase: String(costPerCase),
          costPerBottle: String(costPerBottle.toFixed(2)),
          bottleSize: bottleSize || null,
          rawLine: `Manual entry: ${newProductName || products?.find(p => p.id === productIdFinal)?.canonicalName || "Product"}`
        }]
      });
      return invoiceRes.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/inventory"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
      setManualOpen(false);
      resetManualForm();
      toast({ title: "Inventory added manually" });
    },
    onError: () => {
      toast({ title: "Failed to add inventory", variant: "destructive" });
    }
  });

  const resetManualForm = () => {
    setSelectedProductId("");
    setNewProductName("");
    setBrand("");
    setSizeMl("");
    setCases("");
    setBottlesPerCase("");
    setCostPerCase("");
    setDistributorId("");
    setDatePurchased(new Date().toISOString().split("T")[0]);
    setManualNotes("");
    setBottleSize("");
    setIsNewProduct(false);
  };

  const filteredInventory = inventory?.filter(item => {
    const matchesSearch = 
      item.productName.toLowerCase().includes(search.toLowerCase()) || 
      item.brand.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = categoryFilter === "all" || item.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const categories = Array.from(new Set(inventory?.map(i => i.category).filter(Boolean)));

  if (isLoading) return <div className="h-96 flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-display font-bold text-foreground flex items-center gap-3" data-testid="text-page-title">
            <Package className="text-blue-600 w-8 h-8" />
            Current Inventory
          </h1>
          <p className="text-muted-foreground">Live snapshot of stock levels and capital investment.</p>
        </div>
        <Dialog open={manualOpen} onOpenChange={setManualOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-manual-inventory">
              <Plus className="mr-2 w-4 h-4" /> Add Inventory Manually
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add Inventory Manually</DialogTitle>
            </DialogHeader>
            <div className="p-3 rounded-lg bg-amber-50 text-amber-800 text-sm border border-amber-200 dark:bg-amber-900/20 dark:text-amber-200 dark:border-amber-800">
              <AlertCircle className="w-4 h-4 inline mr-1" />
              Manual entries affect inventory totals.
            </div>
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant={!isNewProduct ? "default" : "outline"}
                  size="sm"
                  onClick={() => setIsNewProduct(false)}
                  data-testid="button-existing-product"
                >
                  Existing Product
                </Button>
                <Button
                  type="button"
                  variant={isNewProduct ? "default" : "outline"}
                  size="sm"
                  onClick={() => setIsNewProduct(true)}
                  data-testid="button-new-product"
                >
                  New Product
                </Button>
              </div>
              {!isNewProduct ? (
                <div>
                  <label className="text-sm font-medium text-foreground">Product</label>
                  <Select value={selectedProductId} onValueChange={setSelectedProductId}>
                    <SelectTrigger data-testid="select-manual-product">
                      <SelectValue placeholder="Select product" />
                    </SelectTrigger>
                    <SelectContent>
                      {products?.map(p => (
                        <SelectItem key={p.id} value={String(p.id)}>{p.canonicalName} ({p.brand})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <>
                  <div>
                    <label className="text-sm font-medium text-foreground">Product Name</label>
                    <Input placeholder="e.g. Tito's Vodka" value={newProductName} onChange={(e) => setNewProductName(e.target.value)} data-testid="input-new-product-name" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-sm font-medium text-foreground">Brand</label>
                      <Input placeholder="e.g. Tito's" value={brand} onChange={(e) => setBrand(e.target.value)} data-testid="input-brand" />
                    </div>
                    <div>
                      <label className="text-sm font-medium text-foreground">Size (ml)</label>
                      <Input type="number" placeholder="750" value={sizeMl} onChange={(e) => setSizeMl(e.target.value)} data-testid="input-size-ml" />
                    </div>
                  </div>
                </>
              )}
              <div>
                <label className="text-sm font-medium text-foreground">Distributor / Vendor</label>
                <Select value={distributorId} onValueChange={setDistributorId}>
                  <SelectTrigger data-testid="select-manual-distributor">
                    <SelectValue placeholder="Select distributor" />
                  </SelectTrigger>
                  <SelectContent>
                    {distributors?.map(d => (
                      <SelectItem key={d.id} value={String(d.id)}>{d.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-foreground">Cases Purchased</label>
                  <Input type="number" min="1" placeholder="0" value={cases} onChange={(e) => setCases(e.target.value)} data-testid="input-cases" />
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">Bottles per Case</label>
                  <Input type="number" min="1" placeholder="12" value={bottlesPerCase} onChange={(e) => setBottlesPerCase(e.target.value)} data-testid="input-bottles-per-case" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-foreground">Total Bottles</label>
                  <Input type="number" value={totalBottles} disabled data-testid="input-total-bottles" />
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">Cost per Case ($)</label>
                  <Input type="number" step="0.01" placeholder="0.00" value={costPerCase} onChange={(e) => setCostPerCase(e.target.value)} data-testid="input-cost-per-case" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-sm font-medium text-foreground">Cost per Bottle ($)</label>
                  <Input type="number" value={costPerBottle.toFixed(2)} disabled data-testid="input-cost-per-bottle" />
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">Bottle Size</label>
                  <Input placeholder="750ml" value={bottleSize} onChange={(e) => setBottleSize(e.target.value)} data-testid="input-bottle-size" />
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">Date Purchased</label>
                  <Input type="date" value={datePurchased} onChange={(e) => setDatePurchased(e.target.value)} data-testid="input-date-purchased" />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">Notes (optional)</label>
                <Textarea placeholder="Additional details..." value={manualNotes} onChange={(e) => setManualNotes(e.target.value)} data-testid="input-manual-notes" />
              </div>
              <Button
                className="w-full"
                onClick={() => manualMutation.mutate()}
                disabled={
                  manualMutation.isPending ||
                  (!isNewProduct && !selectedProductId) ||
                  (isNewProduct && !newProductName.trim()) ||
                  !distributorId || !cases || !bottlesPerCase || !costPerCase
                }
                data-testid="button-save-manual-inventory"
              >
                {manualMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Add to Inventory
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex flex-col md:flex-row gap-4 items-center">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input 
            placeholder="Search products or brands..." 
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            data-testid="input-search-inventory"
          />
        </div>
        <div className="flex gap-2 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
          <Button 
            variant={categoryFilter === "all" ? "default" : "outline"} 
            size="sm"
            onClick={() => setCategoryFilter("all")}
            data-testid="button-filter-all"
          >
            All
          </Button>
          {categories.map(cat => (
            <Button 
              key={cat}
              variant={categoryFilter === cat ? "default" : "outline"} 
              size="sm"
              onClick={() => setCategoryFilter(cat!)}
              className="capitalize"
              data-testid={`button-filter-${cat}`}
            >
              {cat}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredInventory?.map((item) => (
          <Card key={item.productId} className="hover-elevate cursor-pointer" data-testid={`card-inventory-${item.productId}`}>
            <CardHeader className="p-4 pb-2">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{item.brand}</p>
                  <CardTitle className="text-lg leading-tight">{item.productName}</CardTitle>
                  <p className="text-xs text-muted-foreground mt-1">{item.sizeMl}ml {item.category ? `\u2022 ${item.category}` : ""}</p>
                </div>
                <Badge variant="secondary" className="shrink-0">
                  {item.bottlesOnHand} Units
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="p-4 pt-0 space-y-3">
              <div className="grid grid-cols-2 gap-4 py-2 border-y border-muted/50">
                <div>
                  <p className="text-[10px] text-muted-foreground uppercase">Inventory Value</p>
                  <p className="font-bold text-lg">${item.inventoryValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground uppercase">When Bought</p>
                  <div className="flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-muted-foreground" />
                    <p className="font-medium text-sm">{item.whenBought}</p>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs flex-wrap">
                <div className="text-muted-foreground">
                  Last: <span className="text-foreground font-medium">{item.lastDistributor}</span>
                </div>
                <div className={item.daysSinceLastSale > 60 ? "text-amber-600 font-medium" : "text-muted-foreground"}>
                  {item.daysSinceLastSale === 0 ? "Sold today" : `${item.daysSinceLastSale} days since sale`}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      
      {filteredInventory?.length === 0 && (
        <div className="text-center py-20 border-2 border-dashed rounded-lg">
          <Package className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-20" />
          <h3 className="text-lg font-medium text-muted-foreground">No inventory matches your filters</h3>
        </div>
      )}
    </div>
  );
}
