import { useStoreContext } from "@/hooks/use-store-context";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Loader2, Plus, Download, Search, DollarSign, TrendingUp, ShoppingCart, Percent, BarChart3, ArrowUpDown } from "lucide-react";
import type { Sale, SalesSummary, TopProduct } from "@shared/schema";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";

function buildQuery(base: string, params: Record<string, any>) {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v && v !== "all") q.set(k, String(v)); });
  return `${base}?${q.toString()}`;
}

export default function SalesPage() {
  const { activeStoreId } = useStoreContext();
  const { toast } = useToast();
  const [showRecordSale, setShowRecordSale] = useState(false);
  const [activeTab, setActiveTab] = useState("dashboard");

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [filterProduct, setFilterProduct] = useState("");
  const [filterPayment, setFilterPayment] = useState("");
  const [filterCustomer, setFilterCustomer] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortField, setSortField] = useState<string>("date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const filters = { storeId: activeStoreId, startDate, endDate, productId: filterProduct, paymentMethod: filterPayment, customerId: filterCustomer, search: searchTerm };

  const { data: salesList, isLoading: salesLoading } = useQuery<Sale[]>({
    queryKey: [buildQuery("/api/sales/list", filters)],
    enabled: !!activeStoreId,
  });

  const { data: summary } = useQuery<SalesSummary>({
    queryKey: [buildQuery("/api/sales/summary", { storeId: activeStoreId, startDate, endDate, productId: filterProduct, paymentMethod: filterPayment, customerId: filterCustomer })],
    enabled: !!activeStoreId,
  });

  const { data: topByQuantity } = useQuery<TopProduct[]>({
    queryKey: [buildQuery("/api/sales/top-products", { storeId: activeStoreId, sortBy: "quantity", limit: 10 })],
    enabled: !!activeStoreId,
  });

  const { data: topByProfit } = useQuery<TopProduct[]>({
    queryKey: [buildQuery("/api/sales/top-products", { storeId: activeStoreId, sortBy: "profit", limit: 10 })],
    enabled: !!activeStoreId,
  });

  const { data: lowMargin } = useQuery<TopProduct[]>({
    queryKey: [buildQuery("/api/sales/margin-products", { storeId: activeStoreId, type: "low" })],
    enabled: !!activeStoreId,
  });

  const { data: highMargin } = useQuery<TopProduct[]>({
    queryKey: [buildQuery("/api/sales/margin-products", { storeId: activeStoreId, type: "high" })],
    enabled: !!activeStoreId,
  });

  const { data: timeSeries } = useQuery<any[]>({
    queryKey: [buildQuery("/api/sales/time-series", { storeId: activeStoreId, groupBy: "daily", startDate, endDate })],
    enabled: !!activeStoreId,
  });

  const { data: productsList } = useQuery<any[]>({
    queryKey: [buildQuery("/api/products", { storeId: activeStoreId })],
    enabled: !!activeStoreId,
  });

  const sortedSales = [...(salesList || [])].sort((a, b) => {
    let valA: any, valB: any;
    if (sortField === "date") { valA = a.saleDate; valB = b.saleDate; }
    else if (sortField === "revenue") { valA = Number(a.totalRevenue); valB = Number(b.totalRevenue); }
    else if (sortField === "profit") { valA = Number(a.grossProfit); valB = Number(b.grossProfit); }
    else if (sortField === "margin") { valA = Number(a.profitMarginPercent); valB = Number(b.profitMarginPercent); }
    else if (sortField === "quantity") { valA = a.quantitySold; valB = b.quantitySold; }
    else { valA = a.id; valB = b.id; }
    return sortDir === "asc" ? (valA > valB ? 1 : -1) : (valA < valB ? 1 : -1);
  });

  const handleSort = (field: string) => {
    if (sortField === field) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortField(field); setSortDir("desc"); }
  };

  const handleExport = () => {
    const params = new URLSearchParams();
    params.set("storeId", String(activeStoreId));
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    if (filterProduct) params.set("productId", filterProduct);
    if (filterPayment) params.set("paymentMethod", filterPayment);
    window.open(`/api/sales/export?${params.toString()}`, "_blank");
  };

  const clearFilters = () => {
    setStartDate("");
    setEndDate("");
    setFilterProduct("");
    setFilterPayment("");
    setFilterCustomer("");
    setSearchTerm("");
  };

  const summaryCards = [
    { title: "Total Revenue", value: `$${(summary?.totalRevenue || 0).toLocaleString()}`, icon: DollarSign, color: "text-emerald-600", bg: "bg-emerald-50" },
    { title: "Total Cost", value: `$${(summary?.totalCost || 0).toLocaleString()}`, icon: ShoppingCart, color: "text-blue-600", bg: "bg-blue-50" },
    { title: "Gross Profit", value: `$${(summary?.totalGrossProfit || 0).toLocaleString()}`, icon: TrendingUp, color: "text-green-600", bg: "bg-green-50" },
    { title: "Avg Margin", value: `${(summary?.avgMarginPercent || 0).toFixed(1)}%`, icon: Percent, color: "text-indigo-600", bg: "bg-indigo-50" },
    { title: "Units Sold", value: (summary?.totalUnitsSold || 0).toLocaleString(), icon: BarChart3, color: "text-orange-600", bg: "bg-orange-50" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground" data-testid="text-sales-title">Sales</h1>
          <p className="text-muted-foreground">Track sales, margins, and product performance</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <Button variant="outline" onClick={handleExport} data-testid="button-export-csv">
            <Download className="mr-2 h-4 w-4" /> Export CSV
          </Button>
          <Dialog open={showRecordSale} onOpenChange={setShowRecordSale}>
            <DialogTrigger asChild>
              <Button data-testid="button-record-sale">
                <Plus className="mr-2 h-4 w-4" /> Record Sale
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Record a Sale</DialogTitle>
              </DialogHeader>
              <RecordSaleForm
                storeId={activeStoreId!}
                products={productsList || []}
                onSuccess={() => {
                  setShowRecordSale(false);
                  queryClient.invalidateQueries({ queryKey: ["/api/sales"] });
                  queryClient.invalidateQueries({ predicate: (q) => (q.queryKey[0] as string)?.startsWith?.("/api/sales") });
                  queryClient.invalidateQueries({ predicate: (q) => (q.queryKey[0] as string)?.startsWith?.("/api/dashboard") });
                  queryClient.invalidateQueries({ predicate: (q) => (q.queryKey[0] as string)?.startsWith?.("/api/inventory") });
                }}
              />
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {summaryCards.map(s => (
          <Card key={s.title} data-testid={`card-summary-${s.title.toLowerCase().replace(/\s+/g, '-')}`}>
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{s.title}</p>
                  <h3 className="text-xl font-bold font-display mt-1">{s.value}</h3>
                </div>
                <div className={`p-1.5 rounded-md shrink-0 ${s.bg}`}>
                  <s.icon className={`w-4 h-4 ${s.color}`} />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList data-testid="tabs-sales">
          <TabsTrigger value="dashboard" data-testid="tab-dashboard">Overview</TabsTrigger>
          <TabsTrigger value="transactions" data-testid="tab-transactions">Transactions</TabsTrigger>
          <TabsTrigger value="analytics" data-testid="tab-analytics">Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="dashboard" className="space-y-6 mt-4">
          {timeSeries && timeSeries.length > 0 && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-base font-medium">Revenue Over Time</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={timeSeries}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis dataKey="period" tick={{ fontSize: 11 }} className="text-muted-foreground" />
                      <YAxis tick={{ fontSize: 11 }} className="text-muted-foreground" />
                      <Tooltip formatter={(val: number) => `$${val.toLocaleString()}`} />
                      <Area type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" fill="hsl(var(--primary) / 0.1)" strokeWidth={2} />
                      <Area type="monotone" dataKey="profit" stroke="hsl(142 76% 36%)" fill="hsl(142 76% 36% / 0.1)" strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <ProductListCard title="Top 10 Best Sellers" products={topByQuantity || []} metric="quantity" />
            <ProductListCard title="Top 10 Most Profitable" products={topByProfit || []} metric="profit" />
          </div>
        </TabsContent>

        <TabsContent value="transactions" className="space-y-4 mt-4">
          <Card>
            <CardContent className="p-4">
              <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
                <div>
                  <Label className="text-xs">Start Date</Label>
                  <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} data-testid="input-start-date" />
                </div>
                <div>
                  <Label className="text-xs">End Date</Label>
                  <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} data-testid="input-end-date" />
                </div>
                <div>
                  <Label className="text-xs">Product</Label>
                  <Select value={filterProduct} onValueChange={setFilterProduct}>
                    <SelectTrigger data-testid="select-filter-product"><SelectValue placeholder="All" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Products</SelectItem>
                      {productsList?.map(p => <SelectItem key={p.id} value={String(p.id)}>{p.canonicalName}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Payment</Label>
                  <Select value={filterPayment} onValueChange={setFilterPayment}>
                    <SelectTrigger data-testid="select-filter-payment"><SelectValue placeholder="All" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      <SelectItem value="Cash">Cash</SelectItem>
                      <SelectItem value="Card">Card</SelectItem>
                      <SelectItem value="Online">Online</SelectItem>
                      <SelectItem value="Other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Search</Label>
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input className="pl-8" placeholder="Product name..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} data-testid="input-search-sales" />
                  </div>
                </div>
                <div className="flex items-end">
                  <Button variant="outline" onClick={clearFilters} className="w-full" data-testid="button-clear-filters">Clear</Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              {salesLoading ? (
                <div className="h-40 flex items-center justify-center">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                </div>
              ) : !sortedSales.length ? (
                <div className="h-40 flex items-center justify-center text-muted-foreground">
                  No sales recorded yet. Record your first sale to see data here.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm" data-testid="table-sales">
                    <thead>
                      <tr className="border-b bg-muted/30">
                        <th className="text-left p-3 font-medium text-muted-foreground">ID</th>
                        <SortHeader label="Date" field="date" current={sortField} dir={sortDir} onClick={handleSort} />
                        <th className="text-left p-3 font-medium text-muted-foreground">Customer</th>
                        <th className="text-left p-3 font-medium text-muted-foreground">Product</th>
                        <SortHeader label="Qty" field="quantity" current={sortField} dir={sortDir} onClick={handleSort} />
                        <th className="text-right p-3 font-medium text-muted-foreground">Sale Price</th>
                        <SortHeader label="Revenue" field="revenue" current={sortField} dir={sortDir} onClick={handleSort} />
                        <SortHeader label="Profit" field="profit" current={sortField} dir={sortDir} onClick={handleSort} />
                        <SortHeader label="Margin" field="margin" current={sortField} dir={sortDir} onClick={handleSort} />
                        <th className="text-left p-3 font-medium text-muted-foreground">Payment</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedSales.map(s => (
                        <tr key={s.id} className="border-b last:border-0 hover-elevate" data-testid={`row-sale-${s.id}`}>
                          <td className="p-3 text-muted-foreground">{s.id}</td>
                          <td className="p-3">{s.saleDate}</td>
                          <td className="p-3 text-muted-foreground">{s.customerId || "-"}</td>
                          <td className="p-3 font-medium">{s.productName}</td>
                          <td className="p-3 text-center">{s.quantitySold}</td>
                          <td className="p-3 text-right">${Number(s.salePrice).toFixed(2)}</td>
                          <td className="p-3 text-right font-medium">${Number(s.totalRevenue).toFixed(2)}</td>
                          <td className="p-3 text-right">
                            <span className={Number(s.grossProfit) >= 0 ? "text-green-600" : "text-red-600"}>
                              ${Number(s.grossProfit).toFixed(2)}
                            </span>
                          </td>
                          <td className="p-3 text-right">
                            <Badge variant={Number(s.profitMarginPercent) > 40 ? "default" : Number(s.profitMarginPercent) < 15 ? "destructive" : "secondary"}>
                              {Number(s.profitMarginPercent).toFixed(1)}%
                            </Badge>
                          </td>
                          <td className="p-3">
                            <Badge variant="outline">{s.paymentMethod}</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-6 mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-base font-medium">Low Margin Products (&lt;15%)</CardTitle>
                <Badge variant="destructive" className="text-xs">{lowMargin?.length || 0}</Badge>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 pt-2">
                  {!lowMargin?.length ? (
                    <p className="text-sm text-muted-foreground py-4">No low margin products found.</p>
                  ) : lowMargin.map(p => (
                    <div key={p.productId} className="flex items-center justify-between gap-2 border-b pb-2 last:border-0">
                      <div>
                        <p className="text-sm font-medium">{p.productName}</p>
                        <p className="text-xs text-muted-foreground">${p.totalRevenue.toLocaleString()} revenue</p>
                      </div>
                      <Badge variant="destructive">{p.marginPercent.toFixed(1)}%</Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-base font-medium">High Margin Products (&gt;40%)</CardTitle>
                <Badge className="text-xs">{highMargin?.length || 0}</Badge>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 pt-2">
                  {!highMargin?.length ? (
                    <p className="text-sm text-muted-foreground py-4">No high margin products found.</p>
                  ) : highMargin.map(p => (
                    <div key={p.productId} className="flex items-center justify-between gap-2 border-b pb-2 last:border-0">
                      <div>
                        <p className="text-sm font-medium">{p.productName}</p>
                        <p className="text-xs text-muted-foreground">${p.totalProfit.toLocaleString()} profit</p>
                      </div>
                      <Badge>{p.marginPercent.toFixed(1)}%</Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {topByQuantity && topByQuantity.length > 0 && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-base font-medium">Sell-Through Rate</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={topByQuantity.filter(p => p.sellThroughRate > 0).slice(0, 10)}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis dataKey="productName" tick={{ fontSize: 10 }} angle={-20} textAnchor="end" height={60} />
                      <YAxis tick={{ fontSize: 11 }} unit="%" />
                      <Tooltip formatter={(val: number) => `${val}%`} />
                      <Bar dataKey="sellThroughRate" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function SortHeader({ label, field, current, dir, onClick }: { label: string; field: string; current: string; dir: "asc" | "desc"; onClick: (f: string) => void }) {
  return (
    <th className="p-3 font-medium text-muted-foreground cursor-pointer select-none" onClick={() => onClick(field)}>
      <div className="flex items-center gap-1">
        {label}
        <ArrowUpDown className={`w-3 h-3 ${current === field ? "text-foreground" : "text-muted-foreground/40"}`} />
      </div>
    </th>
  );
}

function ProductListCard({ title, products, metric }: { title: string; products: TopProduct[]; metric: "quantity" | "profit" }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-base font-medium">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3 pt-2">
          {!products.length ? (
            <p className="text-sm text-muted-foreground py-4">No sales data yet.</p>
          ) : products.map((p, idx) => (
            <div key={p.productId} className="flex items-center justify-between gap-2 border-b pb-2 last:border-0">
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-muted-foreground w-5 text-right">{idx + 1}.</span>
                <div>
                  <p className="text-sm font-medium">{p.productName}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.totalQuantity} units sold
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm font-bold font-display">
                  {metric === "profit" ? `$${p.totalProfit.toLocaleString()}` : p.totalQuantity.toLocaleString()}
                </p>
                <p className="text-xs text-muted-foreground">{p.marginPercent.toFixed(1)}% margin</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function RecordSaleForm({ storeId, products, onSuccess }: { storeId: number; products: any[]; onSuccess: () => void }) {
  const { toast } = useToast();
  const [productId, setProductId] = useState("");
  const [quantitySold, setQuantitySold] = useState("");
  const [salePrice, setSalePrice] = useState("");
  const [saleDate, setSaleDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [customerId, setCustomerId] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [notes, setNotes] = useState("");

  const selectedProduct = products.find(p => String(p.id) === productId);

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/sales", {
        storeId,
        productId: Number(productId),
        quantitySold: Number(quantitySold),
        salePrice: Number(salePrice),
        saleDate,
        paymentMethod,
        customerId: customerId || undefined,
        invoiceNumber: invoiceNumber || undefined,
        notes: notes || undefined,
      });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Sale recorded", description: "Sale has been saved and inventory updated." });
      onSuccess();
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const qty = Number(quantitySold) || 0;
  const price = Number(salePrice) || 0;
  const totalRevenue = qty * price;

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>Product</Label>
        <Select value={productId} onValueChange={(v) => {
          setProductId(v);
          const p = products.find(pr => String(pr.id) === v);
          if (p?.currentPrice) setSalePrice(String(p.currentPrice));
        }}>
          <SelectTrigger data-testid="select-sale-product"><SelectValue placeholder="Select product..." /></SelectTrigger>
          <SelectContent>
            {products.map(p => <SelectItem key={p.id} value={String(p.id)}>{p.canonicalName} ({p.brand})</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Quantity</Label>
          <Input type="number" min="1" value={quantitySold} onChange={e => setQuantitySold(e.target.value)} data-testid="input-sale-quantity" />
        </div>
        <div className="space-y-2">
          <Label>Sale Price ($)</Label>
          <Input type="number" step="0.01" min="0" value={salePrice} onChange={e => setSalePrice(e.target.value)} data-testid="input-sale-price" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Sale Date</Label>
          <Input type="date" value={saleDate} onChange={e => setSaleDate(e.target.value)} data-testid="input-sale-date" />
        </div>
        <div className="space-y-2">
          <Label>Payment Method</Label>
          <Select value={paymentMethod} onValueChange={setPaymentMethod}>
            <SelectTrigger data-testid="select-payment-method"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="Cash">Cash</SelectItem>
              <SelectItem value="Card">Card</SelectItem>
              <SelectItem value="Online">Online</SelectItem>
              <SelectItem value="Other">Other</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Customer ID (optional)</Label>
          <Input value={customerId} onChange={e => setCustomerId(e.target.value)} data-testid="input-customer-id" />
        </div>
        <div className="space-y-2">
          <Label>Invoice # (optional)</Label>
          <Input value={invoiceNumber} onChange={e => setInvoiceNumber(e.target.value)} data-testid="input-invoice-number" />
        </div>
      </div>

      {totalRevenue > 0 && (
        <div className="bg-muted/30 rounded-md p-3 text-sm">
          <span className="text-muted-foreground">Total Revenue: </span>
          <span className="font-bold">${totalRevenue.toFixed(2)}</span>
        </div>
      )}

      <Button
        className="w-full"
        onClick={() => mutation.mutate()}
        disabled={!productId || !quantitySold || !salePrice || mutation.isPending}
        data-testid="button-submit-sale"
      >
        {mutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
        Record Sale
      </Button>
    </div>
  );
}