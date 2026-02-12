import { useDashboardStats, useReorderAlerts } from "@/hooks/use-dashboard";
import { useStoreContext } from "@/hooks/use-store-context";
import { Link } from "wouter";
import { ArrowUpRight, AlertTriangle, PackageCheck, Receipt, Loader2, ArrowRight, TrendingUp, ShieldCheck, DollarSign, Trash2, ClipboardEdit, ShoppingCart, CreditCard, FileText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import type { SalesSummary } from "@shared/schema";

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(" ");
}

export default function DashboardPage() {
  const { activeStoreId } = useStoreContext();
  const { data: stats, isLoading: statsLoading } = useDashboardStats(activeStoreId!);
  const { data: alerts, isLoading: alertsLoading } = useReorderAlerts(activeStoreId!);
  
  const { data: spendData } = useQuery<any[]>({
    queryKey: ["/api/dashboard/spend", { storeId: activeStoreId }],
    enabled: !!activeStoreId
  });

  const { data: salesSummary } = useQuery<SalesSummary>({
    queryKey: [`/api/sales/summary?storeId=${activeStoreId}`],
    enabled: !!activeStoreId,
  });

  const isLoading = statsLoading || alertsLoading;

  if (isLoading) {
    return (
      <div className="h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const statCards = [
    {
      title: "Dead Stock Value",
      value: `$${stats?.deadStockValue?.toLocaleString() || 0}`,
      description: "Inventory not sold in 60 days",
      icon: AlertTriangle,
      color: "text-amber-600",
      bg: "bg-amber-50",
      borderColor: "#d97706",
      link: "/dead-stock"
    },
    {
      title: "Stockout Risks",
      value: stats?.reorderCount || 0,
      description: "Items needing reorder soon",
      icon: PackageCheck,
      color: "text-blue-600",
      bg: "bg-blue-50",
      borderColor: "#2563eb",
      link: "/inventory"
    },
    {
      title: "Unpaid Invoices",
      value: stats?.unpaidInvoiceCount || 0,
      description: `$${(stats?.accountsPayableTotal || 0).toLocaleString()} outstanding`,
      icon: FileText,
      color: "text-amber-600",
      bg: "bg-amber-50",
      borderColor: "#d97706",
      link: "/invoices"
    },
    {
      title: "Paid This Month",
      value: `$${(stats?.paidThisMonthTotal || 0).toLocaleString()}`,
      description: `${stats?.paidThisMonthCount || 0} invoices paid`,
      icon: CreditCard,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
      borderColor: "#059669",
      link: "/invoices"
    },
    {
      title: "Invoices This Month",
      value: stats?.invoicesThisMonth || 0,
      description: "Total invoices received",
      icon: Receipt,
      color: "text-blue-600",
      bg: "bg-blue-50",
      borderColor: "#2563eb",
      link: "/invoices"
    },
    {
      title: "Stop Ordering",
      value: stats?.stopOrderCount || 0,
      description: "Low efficiency items",
      icon: AlertTriangle,
      color: "text-red-600",
      bg: "bg-red-50",
      borderColor: "#dc2626",
      link: "/dead-stock"
    },
    {
      title: "Average Margin",
      value: `${stats?.totalMargin || 0}%`,
      description: "Store-wide profit analysis",
      icon: TrendingUp,
      color: "text-indigo-600",
      bg: "bg-indigo-50",
      borderColor: "#4f46e5",
      link: "/pricing"
    },
    {
      title: "Sales Revenue",
      value: `$${(salesSummary?.totalRevenue || 0).toLocaleString()}`,
      description: `${(salesSummary?.totalUnitsSold || 0)} units sold`,
      icon: ShoppingCart,
      color: "text-purple-600",
      bg: "bg-purple-50",
      borderColor: "#7c3aed",
      link: "/sales"
    },
    {
      title: "Manual Entries (30d)",
      value: stats?.manualEntriesCount || 0,
      description: "Manually added inventory",
      icon: ClipboardEdit,
      color: "text-teal-600",
      bg: "bg-teal-50",
      borderColor: "#0d9488",
      link: "/inventory"
    },
    {
      title: "Shrinkage Loss (30d)",
      value: `$${Number(stats?.shrinkageLoss || 0).toLocaleString()}`,
      description: stats?.highestShrinkageProduct !== "None" ? `Top: ${stats?.highestShrinkageProduct}` : "No shrinkage recorded",
      icon: Trash2,
      color: "text-rose-600",
      bg: "bg-rose-50",
      borderColor: "#e11d48",
      link: "/shrinkage"
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground" data-testid="text-dashboard-title">Dashboard</h1>
          <p className="text-muted-foreground">Overview of your store performance</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <Button variant="outline" className="shadow-sm" data-testid="button-compliance-audit">
            <ShieldCheck className="mr-2 h-4 w-4" />
            Compliance Audit
          </Button>
          <Link href="/invoices/new">
            <Button size="lg" className="shadow-lg shadow-primary/20" data-testid="button-upload-invoice">
              <ArrowUpRight className="mr-2 h-4 w-4" />
              Upload Invoice
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {statCards.map((stat, i) => (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
          >
            <Link href={stat.link}>
              <Card className="hover-elevate cursor-pointer" data-testid={`card-stat-${stat.title.toLowerCase().replace(/\s+/g, '-')}`}>
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground mb-1">{stat.title}</p>
                      <h3 className="text-2xl font-bold font-display">{stat.value}</h3>
                      <p className="text-xs text-muted-foreground mt-1">{stat.description}</p>
                    </div>
                    <div className={cn("p-2 rounded-lg shrink-0", stat.bg)}>
                      <stat.icon className={cn("w-5 h-5", stat.color)} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-base font-medium">Distributor Spend (30d)</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="space-y-4 pt-2">
              {spendData?.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">No recent spend data available.</p>
              ) : (
                spendData?.map((s: any) => (
                  <div key={s.distributorId} className="flex items-center justify-between gap-2 border-b pb-2 last:border-0">
                    <div>
                      <p className="text-sm font-medium">{s.distributorName}</p>
                      <p className="text-xs text-muted-foreground">Monthly Spend</p>
                    </div>
                    <p className="text-sm font-bold font-display">${s.monthlySpend.toLocaleString()}</p>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-base font-medium">Elimination List (Bottom 10%)</CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="space-y-4 pt-2">
              {stats?.bottomEfficiency?.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">No products flagged for elimination.</p>
              ) : (
                stats?.bottomEfficiency?.map((item: any) => (
                  <div key={item.productId} className="flex items-center justify-between gap-2 border-b pb-2 last:border-0">
                    <div>
                      <p className="text-sm font-medium">{item.productName}</p>
                      <p className="text-xs text-red-600">Low Efficiency Flag</p>
                    </div>
                    <Badge variant="outline" className="text-[10px] text-red-600 border-red-200">Stop Ordering</Badge>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-xl font-display">Inventory Alerts</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {alerts?.slice(0, 5).map((alert: any) => (
                <div key={alert.productId} className="flex items-center justify-between gap-2 border-b pb-4 last:border-0 last:pb-0">
                  <div className="space-y-1">
                    <p className="font-medium text-sm">{alert.productName}</p>
                    <div className="flex gap-2 text-xs text-muted-foreground flex-wrap">
                      <span>{alert.bottlesOnHand} units</span>
                      <span>{alert.daysSupply} days supply</span>
                    </div>
                  </div>
                  <Badge variant={alert.status === "Stockout risk" ? "destructive" : "secondary"}>
                    {alert.status}
                  </Badge>
                </div>
              ))}
              <Link href="/inventory">
                <Button variant="ghost" className="w-full mt-4" size="sm" data-testid="button-view-all-inventory">
                  View All Inventory <ArrowRight className="ml-2 w-4 h-4" />
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl font-display">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4">
            <Link href="/invoices/new">
              <Button variant="outline" className="h-24 flex-col gap-2 w-full" data-testid="button-quick-add-invoice">
                <Receipt className="w-6 h-6 text-primary" />
                <span>Add Invoice</span>
              </Button>
            </Link>
            <Link href="/sales">
              <Button variant="outline" className="h-24 flex-col gap-2 w-full" data-testid="button-quick-record-sale">
                <ShoppingCart className="w-6 h-6 text-primary" />
                <span>Record Sale</span>
              </Button>
            </Link>
            <Link href="/chat">
              <Button variant="outline" className="h-24 flex-col gap-2 w-full" data-testid="button-quick-ai-assistant">
                <TrendingUp className="w-6 h-6 text-primary" />
                <span>Ask AI Assistant</span>
              </Button>
            </Link>
            <Link href="/shrinkage">
              <Button variant="outline" className="h-24 flex-col gap-2 w-full" data-testid="button-quick-shrinkage">
                <Trash2 className="w-6 h-6 text-primary" />
                <span>Log Shrinkage</span>
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
