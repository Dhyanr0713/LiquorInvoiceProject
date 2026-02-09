import { useDeadStock } from "@/hooks/use-dashboard";
import { useStoreContext } from "@/hooks/use-store-context";
import { Loader2, AlertTriangle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function DeadStockPage() {
  const { activeStoreId } = useStoreContext();
  const { data: deadStock, isLoading } = useDeadStock(activeStoreId!);

  if (isLoading) return <div className="h-96 flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  const totalValue = deadStock?.reduce((acc, item) => acc + Number(item.value), 0) || 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-display font-bold text-foreground flex items-center gap-3">
          <AlertTriangle className="text-amber-600 w-8 h-8" />
          Dead Stock Report
        </h1>
        <p className="text-muted-foreground">Inventory that hasn't sold in the last 60 days. Consider discounting these items.</p>
      </div>

      <Card className="bg-amber-50 border-amber-100">
        <CardContent className="p-6">
          <p className="text-sm font-medium text-amber-800 uppercase tracking-wider mb-1">Total Dead Stock Value</p>
          <p className="text-4xl font-bold font-display text-amber-900">${totalValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
        </CardContent>
      </Card>

      <Card>
        <div className="rounded-lg overflow-hidden border">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="w-[300px]">Product Name</TableHead>
                <TableHead>Last Distributor</TableHead>
                <TableHead className="text-right">Bottles On Hand</TableHead>
                <TableHead className="text-right">Days Since Sale</TableHead>
                <TableHead className="text-right">Value & Strategy</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {deadStock?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                    Great job! No dead stock found.
                  </TableCell>
                </TableRow>
              ) : (
                deadStock?.map((item: any) => (
                  <TableRow key={item.productId}>
                    <TableCell className="font-medium">{item.productName}</TableCell>
                    <TableCell className="text-muted-foreground">{item.lastDistributor}</TableCell>
                    <TableCell className="text-right">{item.bottlesOnHand}</TableCell>
                    <TableCell className="text-right text-amber-600 font-medium">{item.daysSinceSale} days</TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-col items-end">
                        <span className="font-bold">${Number(item.value).toFixed(2)}</span>
                        <Badge variant="outline" className="text-[10px] h-4 px-1 mt-1 text-amber-600 border-amber-200 bg-amber-50 whitespace-nowrap">
                          -{item.suggestedMarkdown || 10}% Markdown
                        </Badge>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
