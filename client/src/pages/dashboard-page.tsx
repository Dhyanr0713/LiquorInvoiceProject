import { useDashboardStats, useReorderAlerts } from "@/hooks/use-dashboard";
import { useStoreContext } from "@/hooks/use-store-context";
import { Link } from "wouter";
import { ArrowUpRight, AlertTriangle, PackageCheck, Receipt, Loader2, ArrowRight, TrendingUp, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";

export default function DashboardPage() {
  const { activeStoreId } = useStoreContext();
  const { data: stats, isLoading: statsLoading } = useDashboardStats(activeStoreId!);
  const { data: alerts, isLoading: alertsLoading } = useReorderAlerts(activeStoreId!);

  // Limit to top 5 urgent items
  const urgentReorders = alerts?.filter(a => a.status === "Stockout risk").slice(0, 5) || [];

  if (statsLoading || alertsLoading) {
    return <div className="h-96 flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  const statCards = [
    {
      title: "Dead Stock Value",
      value: `$${stats?.deadStockValue.toLocaleString() || '0'}`,
      description: "Inventory untouched for 60+ days",
      icon: AlertTriangle,
      color: "text-amber-600",
      bg: "bg-amber-50",
      link: "/dead-stock"
    },
    {
      title: "Reorder Needed",
      value: stats?.reorderCount || 0,
      description: "Items at risk of stockout",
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
              <Card className="hover:shadow-lg transition-all cursor-pointer border-l-4" style={{ borderLeftColor: stat.color === "text-amber-600" ? "#d97706" : stat.color === "text-blue-600" ? "#2563eb" : stat.color === "text-emerald-600" ? "#059669" : stat.color === "text-red-600" ? "#dc2626" : "#4f46e5" }}>
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground mb-1">{stat.title}</p>
                      <h3 className="text-3xl font-bold font-display">{stat.value}</h3>
                      <p className="text-xs text-muted-foreground mt-2">{stat.description}</p>
                    </div>
                    <div className={`p-3 rounded-xl ${stat.bg}`}>
                      <stat.icon className={`w-6 h-6 ${stat.color}`} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>Urgent Reorders</CardTitle>
            <CardDescription>Items with critically low stock based on sales velocity</CardDescription>
          </CardHeader>
          <CardContent>
            {urgentReorders.length > 0 ? (
              <div className="space-y-4">
                {urgentReorders.map((item) => (
                  <div key={item.productId} className="flex items-center justify-between p-3 rounded-lg bg-red-50/50 border border-red-100">
                    <div>
                      <h4 className="font-semibold text-sm text-foreground">{item.productName}</h4>
                      <p className="text-xs text-red-600 font-medium">{item.daysSupply} days supply left</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold">{item.bottlesOnHand} bottles</p>
                      <p className="text-xs text-muted-foreground">on hand</p>
                    </div>
                  </div>
                ))}
                <Link href="/inventory" className="block">
                  <Button variant="ghost" className="w-full mt-2 text-primary hover:text-primary/80">
                    View All Inventory <ArrowRight className="ml-2 w-4 h-4" />
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <PackageCheck className="w-12 h-12 mx-auto mb-3 opacity-20" />
                <p>No urgent reorders needed.</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Placeholder for Sales Chart - would use Recharts here */}
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>Sales Trend</CardTitle>
            <CardDescription>Last 30 days revenue</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px] flex items-center justify-center bg-muted/10 rounded-lg m-6">
            <p className="text-muted-foreground text-sm">Upload sales history to see trends</p>
            <Link href="/sales" className="ml-2 underline text-primary text-sm">Upload CSV</Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
