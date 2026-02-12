import { useInvoiceDetail, useUpdateInvoiceItem, useDeleteInvoice } from "@/hooks/use-invoices";
import { useLocation, useRoute } from "wouter";
import { useState } from "react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  ArrowLeft,
  Calendar,
  Download,
  Edit2,
  Expand,
  FileText,
  Loader2,
  Save,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

function NaText({ value, format: fmt }: { value: any; format?: "currency" | "number" | "text" }) {
  const isNa = value === null || value === undefined || value === "" || (fmt !== "text" && value === 0);
  if (isNa) return <span className="text-muted-foreground/50 italic" data-testid="text-na">N/A</span>;
  if (fmt === "currency") return <span>${Number(value).toFixed(2)}</span>;
  if (fmt === "number") return <span>{Number(value)}</span>;
  return <span>{String(value)}</span>;
}

export default function InvoiceDetailPage() {
  const [, params] = useRoute("/invoices/:id");
  const invoiceId = Number(params?.id);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { data: invoice, isLoading } = useInvoiceDetail(invoiceId);
  const updateItem = useUpdateInvoiceItem();
  const deleteInvoice = useDeleteInvoice();

  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<any>({});
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);

  if (isLoading) {
    return (
      <div className="h-96 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="text-center py-20">
        <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
        <h3 className="text-lg font-semibold mb-2">Invoice not found</h3>
        <Button variant="outline" onClick={() => setLocation("/invoices")}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to Invoices
        </Button>
      </div>
    );
  }

  const startEdit = (item: any) => {
    setEditingItemId(item.id);
    setEditForm({
      rawLine: item.rawLine || "",
      cases: item.cases || 0,
      bottlesPerCase: item.bottlesPerCase || 1,
      totalBottles: item.totalBottles || 0,
      costPerCase: Number(item.costPerCase) || 0,
      costPerBottle: Number(item.costPerBottle) || 0,
    });
  };

  const saveEdit = (item: any) => {
    updateItem.mutate(
      { invoiceId, itemId: item.id, data: editForm },
      {
        onSuccess: () => {
          toast({ title: "Item Updated", description: "Invoice item has been updated." });
          setEditingItemId(null);
        },
        onError: () => {
          toast({ title: "Update Failed", variant: "destructive" });
        },
      }
    );
  };

  const handleDelete = () => {
    deleteInvoice.mutate(invoiceId, {
      onSuccess: () => {
        toast({ title: "Invoice Deleted", description: "Invoice and all related data have been removed." });
        setLocation("/invoices");
      },
      onError: () => {
        toast({ title: "Delete Failed", variant: "destructive" });
      },
    });
  };

  const fileUrl = invoice.hasFile ? `/api/invoices/${invoiceId}/file` : null;
  const isPdf = invoice.fileMimeType === "application/pdf";
  const isImage = invoice.fileMimeType?.startsWith("image/");

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" onClick={() => setLocation("/invoices")} data-testid="button-back">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-display font-bold text-foreground" data-testid="text-invoice-title">
              Invoice #{invoice.id}
            </h1>
            <p className="text-sm text-muted-foreground">
              {invoice.distributorName || "N/A"} &middot; {invoice.invoiceDate ? format(new Date(invoice.invoiceDate + "T00:00:00"), "MMM d, yyyy") : "N/A"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Badge
            variant={invoice.processingStatus === "processed" ? "default" : "secondary"}
            data-testid="badge-status"
          >
            {invoice.processingStatus?.replace("_", " ") || "N/A"}
          </Badge>
          {invoice.manualEntry && <Badge variant="outline">Manual Entry</Badge>}
          <Button
            variant="destructive"
            onClick={() => setShowDeleteConfirm(true)}
            data-testid="button-delete-invoice"
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Delete
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* LEFT SIDE: Extracted Data */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Invoice Details</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground block mb-1">Vendor</span>
                  <span className="font-medium" data-testid="text-vendor">{invoice.distributorName || <span className="text-muted-foreground/50 italic">N/A</span>}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block mb-1">Invoice Date</span>
                  <span className="font-medium" data-testid="text-date">
                    {invoice.invoiceDate ? format(new Date(invoice.invoiceDate + "T00:00:00"), "MMM d, yyyy") : <span className="text-muted-foreground/50 italic">N/A</span>}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block mb-1">Total Amount</span>
                  <span className="font-medium text-primary text-lg" data-testid="text-total">
                    <NaText value={invoice.totalAmount} format="currency" />
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block mb-1">Items</span>
                  <span className="font-medium" data-testid="text-item-count">{invoice.items?.length || 0} line items</span>
                </div>
                {invoice.notes && (
                  <div className="col-span-2">
                    <span className="text-muted-foreground block mb-1">Notes</span>
                    <span className="font-medium">{invoice.notes}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-lg">Line Items</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm" data-testid="table-line-items">
                  <thead>
                    <tr className="border-b bg-muted/30">
                      <th className="text-left p-3 font-medium text-muted-foreground">Product</th>
                      <th className="text-right p-3 font-medium text-muted-foreground">Qty</th>
                      <th className="text-right p-3 font-medium text-muted-foreground">Cost/Unit</th>
                      <th className="text-right p-3 font-medium text-muted-foreground">Total</th>
                      <th className="p-3 w-16"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoice.items?.length === 0 && (
                      <tr>
                        <td colSpan={5} className="text-center p-6 text-muted-foreground">No line items</td>
                      </tr>
                    )}
                    {invoice.items?.map((item: any) => {
                      const isEditing = editingItemId === item.id;
                      const lineTotal = Number(item.costPerBottle || 0) * (item.totalBottles || 0);

                      if (isEditing) {
                        return (
                          <tr key={item.id} className="border-b bg-muted/10">
                            <td className="p-2">
                              <Input
                                value={editForm.rawLine}
                                onChange={(e) => setEditForm({ ...editForm, rawLine: e.target.value })}
                                className="h-8 text-sm"
                                data-testid={`input-edit-name-${item.id}`}
                              />
                            </td>
                            <td className="p-2">
                              <Input
                                type="number"
                                value={editForm.totalBottles}
                                onChange={(e) => setEditForm({ ...editForm, totalBottles: Number(e.target.value) })}
                                className="h-8 text-sm text-right w-20 ml-auto"
                                data-testid={`input-edit-qty-${item.id}`}
                              />
                            </td>
                            <td className="p-2">
                              <Input
                                type="number"
                                step="0.01"
                                value={editForm.costPerBottle}
                                onChange={(e) => setEditForm({ ...editForm, costPerBottle: Number(e.target.value) })}
                                className="h-8 text-sm text-right w-24 ml-auto"
                                data-testid={`input-edit-cost-${item.id}`}
                              />
                            </td>
                            <td className="p-2 text-right text-muted-foreground">
                              ${(editForm.costPerBottle * editForm.totalBottles).toFixed(2)}
                            </td>
                            <td className="p-2">
                              <div className="flex gap-1">
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => saveEdit(item)}
                                  disabled={updateItem.isPending}
                                  data-testid={`button-save-item-${item.id}`}
                                >
                                  {updateItem.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => setEditingItemId(null)}
                                  data-testid={`button-cancel-edit-${item.id}`}
                                >
                                  <X className="h-3 w-3" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      }

                      return (
                        <tr key={item.id} className="border-b" data-testid={`row-item-${item.id}`}>
                          <td className="p-3">
                            <div className="font-medium"><NaText value={item.rawLine} format="text" /></div>
                            {item.productName && (
                              <div className="text-xs text-muted-foreground mt-0.5">Mapped: {item.productName}</div>
                            )}
                          </td>
                          <td className="p-3 text-right"><NaText value={item.totalBottles} format="number" /></td>
                          <td className="p-3 text-right"><NaText value={item.costPerBottle} format="currency" /></td>
                          <td className="p-3 text-right font-medium">
                            {lineTotal > 0 ? `$${lineTotal.toFixed(2)}` : <span className="text-muted-foreground/50 italic">N/A</span>}
                          </td>
                          <td className="p-3">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => startEdit(item)}
                              data-testid={`button-edit-item-${item.id}`}
                            >
                              <Edit2 className="h-3 w-3" />
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* RIGHT SIDE: File Preview */}
        <div className="space-y-4">
          <Card className="overflow-hidden">
            <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-lg">Original Invoice</CardTitle>
              <div className="flex items-center gap-1">
                {fileUrl && isImage && (
                  <>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setZoom(Math.max(0.5, zoom - 0.25))}
                      data-testid="button-zoom-out"
                    >
                      <ZoomOut className="h-4 w-4" />
                    </Button>
                    <span className="text-xs text-muted-foreground min-w-[3rem] text-center">{Math.round(zoom * 100)}%</span>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setZoom(Math.min(3, zoom + 0.25))}
                      data-testid="button-zoom-in"
                    >
                      <ZoomIn className="h-4 w-4" />
                    </Button>
                  </>
                )}
                {fileUrl && (
                  <>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setFullscreen(!fullscreen)}
                      data-testid="button-fullscreen"
                    >
                      <Expand className="h-4 w-4" />
                    </Button>
                    <a href={fileUrl} download={invoice.fileName || "invoice"} data-testid="link-download">
                      <Button size="icon" variant="ghost" data-testid="button-download">
                        <Download className="h-4 w-4" />
                      </Button>
                    </a>
                  </>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {!fileUrl ? (
                <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                  <FileText className="w-12 h-12 mb-3 opacity-30" />
                  <p className="text-sm">No original file available</p>
                  {invoice.manualEntry && <p className="text-xs mt-1">This was a manual entry</p>}
                </div>
              ) : isPdf ? (
                <div className={fullscreen ? "fixed inset-0 z-50 bg-background p-4" : "relative"}>
                  {fullscreen && (
                    <Button
                      size="icon"
                      variant="outline"
                      className="absolute top-2 right-2 z-10"
                      onClick={() => setFullscreen(false)}
                      data-testid="button-close-fullscreen-pdf"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                  <iframe
                    src={fileUrl}
                    className={fullscreen ? "w-full h-full rounded-md" : "w-full h-[600px]"}
                    title="Invoice PDF"
                    data-testid="preview-pdf"
                  />
                </div>
              ) : isImage ? (
                <div className={fullscreen ? "fixed inset-0 z-50 bg-background/95 flex items-center justify-center p-4" : "relative overflow-auto max-h-[600px]"}>
                  {fullscreen && (
                    <Button
                      size="icon"
                      variant="outline"
                      className="absolute top-4 right-4 z-10"
                      onClick={() => setFullscreen(false)}
                      data-testid="button-close-fullscreen-image"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                  <img
                    src={fileUrl}
                    alt="Invoice"
                    className="w-full transition-transform duration-200"
                    style={{ transform: `scale(${zoom})`, transformOrigin: "top left" }}
                    data-testid="preview-image"
                  />
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                  <FileText className="w-12 h-12 mb-3 opacity-30" />
                  <p className="text-sm">Preview not available for this file type</p>
                  <a href={fileUrl} download className="mt-2">
                    <Button variant="outline" size="sm">
                      <Download className="mr-2 h-3 w-3" /> Download File
                    </Button>
                  </a>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Invoice</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this invoice? This action cannot be undone.
              All inventory adjustments from this invoice will be reversed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground"
              data-testid="button-confirm-delete"
            >
              {deleteInvoice.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Confirm Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
