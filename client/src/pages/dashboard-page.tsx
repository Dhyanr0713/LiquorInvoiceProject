import { useDashboardStats, useReorderAlerts } from "@/hooks/use-dashboard";
import { useStoreContext } from "@/hooks/use-store-context";
import { Link } from "wouter";
import { ArrowUpRight, AlertTriangle, PackageCheck, Receipt, Loader2, ArrowRight, TrendingUp, ShieldCheck, DollarSign } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";

// Utility for class merging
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
      link: "/dead-stock"
    },
    {
      title: "Stockout Risks",
      value: stats?.reorderCount || 0,
      description: "Items needing reorder soon",
      icon: PackageCheck,
      color: "text-blue-600",
      bg: "bg-blue-50",
      link: "/inventory"
    },
    {
      title: "Recent Invoices",
      value: stats?.recentInvoices || 0,
      description: "Processed in last 30 days",
      icon: Receipt,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
      link: "/invoices"
    },
    {
      title: "Stop Ordering",
      value: stats?.stopOrderCount || 0,
      description: "Low efficiency items",
      icon: AlertTriangle,
      color: "text-red-600",
      bg: "bg-red-50",
      link: "/dead-stock"
    },
    {
      title: "Average Margin",
      value: `${stats?.totalMargin || 0}%`,
      description: "Store-wide profit analysis",
      icon: TrendingUp,
      color: "text-indigo-600",
      bg: "bg-indigo-50",
      link: "/pricing"
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Dashboard</h1>
          <p className="text-muted-foreground">Overview of your store performance</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" className="shadow-sm">
            <ShieldCheck className="mr-2 h-4 w-4" />
            Compliance Audit
          </Button>
          <Link href="/invoices/new">
            <Button size="lg" className="shadow-lg shadow-primary/20">
              <ArrowUpRight className="mr-2 h-4 w-4" />
              Upload Invoice
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {statCards.map((stat, i) => (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
          >
            <Link href={stat.link}>
              <Card className="hover-elevate cursor-pointer border-l-4" style={{ borderLeftColor: stat.color === "text-amber-600" ? "#d97706" : stat.color === "text-blue-600" ? "#2563eb" : stat.color === "text-emerald-600" ? "#059669" : stat.color === "text-red-600" ? "#dc2626" : "#4f46e5" }}>
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground mb-1">{stat.title}</p>
                      <h3 className="text-3xl font-bold font-display">{stat.value}</h3>
                      <p className="text-xs text-muted-foreground mt-1">{stat.description}</p>
                    </div>
                    <div className={cn("p-2 rounded-lg", stat.bg)}>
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
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-base font-medium">Distributor Spend (30d)</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="space-y-4 pt-2">
              {spendData?.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">No recent spend data available.</p>
              ) : (
                spendData?.map((s: any) => (
                  <div key={s.distributorId} className="flex items-center justify-between border-b pb-2 last:border-0">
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
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-base font-medium">Elimination List (Bottom 10%)</CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="space-y-4 pt-2">
              {stats?.bottomEfficiency?.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">No products flagged for elimination.</p>
              ) : (
                stats?.bottomEfficiency?.map((item: any) => (
                  <div key={item.productId} className="flex items-center justify-between border-b pb-2 last:border-0">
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
                <div key={alert.productId} className="flex items-center justify-between border-b pb-4 last:border-0 last:pb-0">
                  <div className="space-y-1">
                    <p className="font-medium text-sm">{alert.productName}</p>
                    <div className="flex gap-2 text-xs text-muted-foreground">
                      <span>{alert.bottlesOnHand} units</span>
                      <span>•</span>
                      <span>{alert.daysSupply} days supply</span>
                    </div>
                  </div>
                  <Badge variant={alert.status === "Stockout risk" ? "destructive" : "secondary"}>
                    {alert.status}
                  </Badge>
                </div>
              ))}
              <Link href="/inventory">
                <Button variant="ghost" className="w-full mt-4 text-primary" size="sm">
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
              <Button variant="outline" className="h-24 flex-col gap-2 w-full hover:bg-primary/5 hover:border-primary/50 transition-colors">
                <Receipt className="w-6 h-6 text-primary" />
                <span>Add Invoice</span>
              </Button>
            </Link>
            <Link href="/sales">
              <Button variant="outline" className="h-24 flex-col gap-2 w-full hover:bg-primary/5 hover:border-primary/50 transition-colors">
                <ArrowUpRight className="w-6 h-6 text-primary" />
                <span>Upload Sales</span>
              </Button>
            </Link>
            <Link href="/chat">
              <Button variant="outline" className="h-24 flex-col gap-2 w-full hover:bg-primary/5 hover:border-primary/50 transition-colors">
                <TrendingUp className="w-6 h-6 text-primary" />
                <span>Ask AI Assistant</span>
              </Button>
            </Link>
            <Link href="/dead-stock">
              <Button variant="outline" className="h-24 flex-col gap-2 w-full hover:bg-primary/5 hover:border-primary/50 transition-colors">
                <AlertTriangle className="w-6 h-6 text-primary" />
                <span>Dead Stock</span>
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
