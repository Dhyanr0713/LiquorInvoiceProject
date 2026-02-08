import { useQuery } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useStoreContext } from "@/hooks/use-store-context";
import { TrendingUp, AlertCircle, DollarSign } from "lucide-react";

export default function PricingIntelligence() {
  const { selectedStoreId } = useStoreContext();
  const { data: pricing, isLoading } = useQuery({
    queryKey: [api.dashboard.pricing.path, { storeId: selectedStoreId }],
    enabled: !!selectedStoreId,
  });

  if (isLoading) return <div className="p-8 text-center text-muted-foreground">Loading intelligence...</div>;

  const avgMargin = pricing && pricing.length > 0 
    ? pricing.reduce((acc: number, curr: any) => acc + curr.margin, 0) / pricing.length 
    : 0;

  return (
    <div className="p-6 space-y-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Pricing & Margin Intelligence</h1>
        <p className="text-muted-foreground text-lg">AI-driven analysis to optimize your profitability.</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="hover-elevate shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Average Store Margin</CardTitle>
            <TrendingUp className="h-5 w-5 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-primary">
              {avgMargin.toFixed(1)}%
            </div>
            <p className="text-xs text-muted-foreground mt-1">Based on current inventory and costs</p>
          </CardContent>
        </Card>
        
        <Card className="hover-elevate shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Price Sensitivity</CardTitle>
            <AlertCircle className="h-5 w-5 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">Dynamic</div>
            <p className="text-xs text-muted-foreground mt-1">AI tracking fast-moving underpriced SKUs</p>
          </CardContent>
        </Card>

        <Card className="hover-elevate shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Markdown Opportunities</CardTitle>
            <DollarSign className="h-5 w-5 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {pricing?.filter((p: any) => p.margin < 15).length || 0} SKUs
            </div>
            <p className="text-xs text-muted-foreground mt-1">Items flagged for potential price adjustment</p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-none shadow-md overflow-hidden">
        <CardHeader className="bg-muted/50 border-b">
          <CardTitle className="text-lg">Intelligent SKU Analysis</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-muted/30">
              <TableRow>
                <TableHead className="w-[300px]">Product</TableHead>
                <TableHead className="text-right">Avg Cost</TableHead>
                <TableHead className="text-right">Current Price</TableHead>
                <TableHead className="text-center">Margin %</TableHead>
                <TableHead className="text-right text-primary">AI Suggested</TableHead>
                <TableHead className="pl-6">Recommendation Strategy</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pricing?.map((item: any) => (
                <TableRow key={item.productId} className="hover:bg-muted/20 transition-colors">
                  <TableCell className="font-semibold py-4">{item.productName}</TableCell>
                  <TableCell className="text-right font-mono">${Number(item.avgCost).toFixed(2)}</TableCell>
                  <TableCell className="text-right font-mono">${Number(item.currentPrice).toFixed(2)}</TableCell>
                  <TableCell className="text-center">
                    <Badge 
                      className="min-w-[60px] justify-center"
                      variant={item.margin < 20 ? "destructive" : "secondary"}
                    >
                      {item.margin.toFixed(1)}%
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-bold text-primary font-mono">
                    ${Number(item.suggestedPrice).toFixed(2)}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground pl-6">
                    <div className="flex items-center gap-2">
                      <div className={`h-1.5 w-1.5 rounded-full ${item.margin < 15 ? 'bg-destructive' : 'bg-primary'}`} />
                      {item.reason}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {(!pricing || pricing.length === 0) && (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                    No SKU analysis available yet. Upload more invoices to generate insights.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
