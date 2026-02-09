import { useQuery } from "@tanstack/react-query";
import { useStoreContext } from "@/hooks/use-store-context";
import { Loader2, Search, Filter, Package, Calendar, DollarSign, ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { CurrentInventoryItem } from "@shared/schema";

export default function InventoryPage() {
  const { activeStoreId } = useStoreContext();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  const { data: inventory, isLoading } = useQuery<CurrentInventoryItem[]>({
    queryKey: ["/api/inventory", activeStoreId],
    enabled: !!activeStoreId
  });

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
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-display font-bold text-foreground flex items-center gap-3">
          <Package className="text-blue-600 w-8 h-8" />
          Current Inventory
        </h1>
        <p className="text-muted-foreground">Live snapshot of stock levels and capital investment.</p>
      </div>

      <div className="flex flex-col md:flex-row gap-4 items-center">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input 
            placeholder="Search products or brands..." 
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-2 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
          <Button 
            variant={categoryFilter === "all" ? "default" : "outline"} 
            size="sm"
            onClick={() => setCategoryFilter("all")}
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
            >
              {cat}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredInventory?.map((item) => (
          <Card key={item.productId} className="hover-elevate cursor-pointer border-l-4 border-l-blue-500">
            <CardHeader className="p-4 pb-2">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{item.brand}</p>
                  <CardTitle className="text-lg leading-tight">{item.productName}</CardTitle>
                  <p className="text-xs text-muted-foreground mt-1">{item.sizeMl}ml • {item.category}</p>
                </div>
                <Badge variant="secondary" className="bg-blue-50 text-blue-700 hover:bg-blue-100 shrink-0">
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
              <div className="flex items-center justify-between text-xs">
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
