import { useInvoiceDetail, useUpdateInvoiceItem, useDeleteInvoice, useMarkInvoicePaid, useMarkInvoiceUnpaid, useDistributorDetail, useUpdateDistributor, useAuditLog } from "@/hooks/use-invoices";
import { useStoreContext } from "@/hooks/use-store-context";
import { useLocation, useRoute } from "wouter";
import { useState } from "react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  CheckCircle,
  Download,
  Edit2,
  Expand,
  FileText,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Save,
  Trash2,
  Undo2,
  User,
  X,
  ZoomIn,
  ZoomOut,
  DollarSign,
  Building2,
  AlertTriangle,
  Clock,
} from "lucide-react";

function NaText({ value, format: fmt }: { value: any; format?: "currency" | "number" | "text" }) {
  const isNa = value === null || value === undefined || value === "" || (fmt !== "text" && value === 0);
  if (isNa) return <span className="text-muted-foreground/50 italic" data-testid="text-na">N/A</span>;
  if (fmt === "currency") return <span>${Number(value).toFixed(2)}</span>;
  if (fmt === "number") return <span>{Number(value)}</span>;
  return <span>{String(value)}</span>;
}

const PAYMENT_METHODS = ["Cash", "ACH", "Card", "Wire", "Other"];

export default function InvoiceDetailPage() {
  const [, params] = useRoute("/invoices/:id");
  const invoiceId = Number(params?.id);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { activeStoreId } = useStoreContext();
  const { data: invoice, isLoading } = useInvoiceDetail(invoiceId);
  const updateItem = useUpdateInvoiceItem();
  const deleteInvoice = useDeleteInvoice();
  const markPaid = useMarkInvoicePaid();
  const markUnpaid = useMarkInvoiceUnpaid();
  const { data: auditLog } = useAuditLog(invoiceId);

  const distributorId = invoice?.distributorId || null;
  const { data: vendor } = useDistributorDetail(distributorId, activeStoreId!);
  const updateDistributor = useUpdateDistributor();

  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<any>({});
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);

  const [showPayModal, setShowPayModal] = useState(false);
  const [payDate, setPayDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [payMethod, setPayMethod] = useState("ACH");

  const [showRevertWarning, setShowRevertWarning] = useState(false);
  const [revertWarnings, setRevertWarnings] = useState<string[]>([]);

  const [editingVendor, setEditingVendor] = useState(false);
  const [vendorForm, setVendorForm] = useState<any>({});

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

  const isPaid = invoice.paymentStatus === "paid";

  const startEdit = (item: any) => {
    setEditingItemId(item.id);
    setEditForm({
      rawLine: item.rawLine || "",
      sku: item.sku || "",
      bottleSize: item.bottleSize || "",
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

  const handleMarkPaid = () => {
    markPaid.mutate(
      { id: invoiceId, paymentDate: payDate, paymentMethod: payMethod },
      {
        onSuccess: () => {
          toast({ title: "Payment Recorded", description: "Invoice marked as paid. Inventory has been updated." });
          setShowPayModal(false);
        },
        onError: () => {
          toast({ title: "Failed", variant: "destructive", description: "Could not record payment." });
        },
      }
    );
  };

  const handleRevertPayment = async () => {
    try {
      const res = await fetch(`/api/invoices/${invoiceId}/reversal-check`, { credentials: "include" });
      if (!res.ok) {
        toast({ title: "Check Failed", description: "Could not verify reversal safety. Please try again.", variant: "destructive" });
        return;
      }
      const safety = await res.json();
      if (safety.warnings?.length > 0) {
        setRevertWarnings(safety.warnings);
        setShowRevertWarning(true);
        return;
      }
    } catch {
      toast({ title: "Error", description: "Could not verify reversal safety.", variant: "destructive" });
      return;
    }
    doRevert();
  };

  const doRevert = () => {
    markUnpaid.mutate(invoiceId, {
      onSuccess: (data: any) => {
        if (data.reversalWarnings?.length > 0) {
          toast({
            title: "Payment Reverted with Warnings",
            description: data.reversalWarnings[0],
            variant: "destructive",
          });
        } else {
          toast({ title: "Payment Reverted", description: "Invoice is now unpaid. Inventory has been adjusted." });
        }
        setShowRevertWarning(false);
      },
      onError: () => {
        toast({ title: "Failed", variant: "destructive" });
      },
    });
  };

  const startVendorEdit = () => {
    setVendorForm({
      contactPerson: vendor?.contactPerson || "",
      phone: vendor?.phone || "",
      email: vendor?.email || "",
      address: vendor?.address || "",
      paymentTerms: vendor?.paymentTerms || "",
    });
    setEditingVendor(true);
  };

  const saveVendorEdit = () => {
    if (!distributorId) return;
    updateDistributor.mutate(
      { id: distributorId, data: vendorForm },
      {
        onSuccess: () => {
          toast({ title: "Vendor Updated" });
          setEditingVendor(false);
        },
        onError: () => {
          toast({ title: "Update Failed", variant: "destructive" });
        },
      }
    );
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
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-display font-bold text-foreground" data-testid="text-invoice-title">
                Invoice {invoice.invoiceNumber ? `#${invoice.invoiceNumber}` : `#${invoice.id}`}
              </h1>
              <Badge
                variant={isPaid ? "default" : "secondary"}
                className={isPaid ? "bg-green-600 dark:bg-green-700 text-white no-default-hover-elevate no-default-active-elevate" : "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400 no-default-hover-elevate no-default-active-elevate"}
                data-testid="badge-payment-status"
              >
                {isPaid ? "Paid" : "Unpaid"}
              </Badge>
            </div>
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
          {!isPaid ? (
            <Button onClick={() => setShowPayModal(true)} data-testid="button-mark-paid">
              <CheckCircle className="mr-2 h-4 w-4" />
              Payment Made
            </Button>
          ) : (
            <Button variant="outline" onClick={handleRevertPayment} disabled={markUnpaid.isPending} data-testid="button-revert-payment">
              <Undo2 className="mr-2 h-4 w-4" />
              Revert Payment
            </Button>
          )}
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
                  <span className="text-muted-foreground block mb-1">Invoice Number</span>
                  <span className="font-medium" data-testid="text-invoice-number"><NaText value={invoice.invoiceNumber} format="text" /></span>
                </div>
                <div>
                  <span className="text-muted-foreground block mb-1">Invoice Date</span>
                  <span className="font-medium" data-testid="text-date">
                    {invoice.invoiceDate ? format(new Date(invoice.invoiceDate + "T00:00:00"), "MMM d, yyyy") : <span className="text-muted-foreground/50 italic">N/A</span>}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block mb-1">Payment Terms</span>
                  <span className="font-medium" data-testid="text-payment-terms"><NaText value={vendor?.paymentTerms} format="text" /></span>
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
                {invoice.dueDate && (
                  <div>
                    <span className="text-muted-foreground block mb-1">Due Date</span>
                    <span className="font-medium" data-testid="text-due-date">
                      {format(new Date(invoice.dueDate + "T00:00:00"), "MMM d, yyyy")}
                    </span>
                  </div>
                )}
                {isPaid && (
                  <>
                    <div>
                      <span className="text-muted-foreground block mb-1">Payment Date</span>
                      <span className="font-medium" data-testid="text-payment-date">
                        {invoice.paymentDate ? format(new Date(invoice.paymentDate + "T00:00:00"), "MMM d, yyyy") : "N/A"}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block mb-1">Payment Method</span>
                      <span className="font-medium" data-testid="text-payment-method">{invoice.paymentMethod || "N/A"}</span>
                    </div>
                  </>
                )}
                {invoice.notes && (
                  <div className="col-span-2">
                    <span className="text-muted-foreground block mb-1">Notes</span>
                    <span className="font-medium">{invoice.notes}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {vendor && (
            <Card>
              <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Building2 className="h-4 w-4" />
                  Vendor Info
                </CardTitle>
                {!editingVendor && (
                  <Button size="icon" variant="ghost" onClick={startVendorEdit} data-testid="button-edit-vendor">
                    <Edit2 className="h-4 w-4" />
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                {editingVendor ? (
                  <div className="space-y-3">
                    <div>
                      <Label className="text-xs text-muted-foreground">Contact Person</Label>
                      <Input value={vendorForm.contactPerson} onChange={(e) => setVendorForm({ ...vendorForm, contactPerson: e.target.value })} placeholder="Contact name" data-testid="input-vendor-contact" />
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Phone</Label>
                      <Input value={vendorForm.phone} onChange={(e) => setVendorForm({ ...vendorForm, phone: e.target.value })} placeholder="Phone number" data-testid="input-vendor-phone" />
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Email</Label>
                      <Input value={vendorForm.email} onChange={(e) => setVendorForm({ ...vendorForm, email: e.target.value })} placeholder="Email address" data-testid="input-vendor-email" />
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Address</Label>
                      <Input value={vendorForm.address} onChange={(e) => setVendorForm({ ...vendorForm, address: e.target.value })} placeholder="Address" data-testid="input-vendor-address" />
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Payment Terms</Label>
                      <Input value={vendorForm.paymentTerms} onChange={(e) => setVendorForm({ ...vendorForm, paymentTerms: e.target.value })} placeholder="e.g., Net 30" data-testid="input-vendor-terms" />
                    </div>
                    <div className="flex gap-2 pt-2">
                      <Button size="sm" onClick={saveVendorEdit} disabled={updateDistributor.isPending} data-testid="button-save-vendor">
                        {updateDistributor.isPending ? <Loader2 className="mr-2 h-3 w-3 animate-spin" /> : <Save className="mr-2 h-3 w-3" />}
                        Save
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditingVendor(false)} data-testid="button-cancel-vendor-edit">
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 text-sm">
                    {vendor.outstandingBalance > 0 && (
                      <div className="flex items-center gap-2 p-2.5 rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40">
                        <DollarSign className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                        <div>
                          <span className="font-semibold text-amber-700 dark:text-amber-300" data-testid="text-vendor-balance">${vendor.outstandingBalance.toFixed(2)}</span>
                          <span className="text-amber-600 dark:text-amber-400 ml-1">outstanding ({vendor.unpaidInvoiceCount} unpaid)</span>
                        </div>
                      </div>
                    )}
                    <div className="grid grid-cols-1 gap-2">
                      <div className="flex items-center gap-2">
                        <User className="h-3.5 w-3.5 text-muted-foreground" />
                        <span><NaText value={vendor.contactPerson} format="text" /></span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                        {vendor.phone ? <a href={`tel:${vendor.phone}`} className="text-primary hover:underline">{vendor.phone}</a> : <NaText value={null} />}
                      </div>
                      <div className="flex items-center gap-2">
                        <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                        {vendor.email ? <a href={`mailto:${vendor.email}`} className="text-primary hover:underline">{vendor.email}</a> : <NaText value={null} />}
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                        <span><NaText value={vendor.address} format="text" /></span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>Terms: <NaText value={vendor.paymentTerms} format="text" /></span>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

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
                      <th className="text-left p-3 font-medium text-muted-foreground">SKU</th>
                      <th className="text-left p-3 font-medium text-muted-foreground">Size</th>
                      <th className="text-right p-3 font-medium text-muted-foreground">Cases</th>
                      <th className="text-right p-3 font-medium text-muted-foreground">Btls/Case</th>
                      <th className="text-right p-3 font-medium text-muted-foreground">Total Btls</th>
                      <th className="text-right p-3 font-medium text-muted-foreground">Cost/Unit</th>
                      <th className="text-right p-3 font-medium text-muted-foreground">Line Total</th>
                      <th className="p-3 w-16"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoice.items?.length === 0 && (
                      <tr>
                        <td colSpan={9} className="text-center p-6 text-muted-foreground">No line items</td>
                      </tr>
                    )}
                    {invoice.items?.map((item: any) => {
                      const isEditing = editingItemId === item.id;
                      const lineTotal = Number(item.costPerBottle || 0) * (item.totalBottles || 0);

                      if (isEditing) {
                        return (
                          <tr key={item.id} className="border-b bg-muted/10">
                            <td className="p-2">
                              <Input value={editForm.rawLine} onChange={(e) => setEditForm({ ...editForm, rawLine: e.target.value })} className="h-8 text-sm" data-testid={`input-edit-name-${item.id}`} />
                            </td>
                            <td className="p-2">
                              <Input value={editForm.sku} onChange={(e) => setEditForm({ ...editForm, sku: e.target.value })} className="h-8 text-sm w-20" placeholder="SKU" data-testid={`input-edit-sku-${item.id}`} />
                            </td>
                            <td className="p-2">
                              <Input value={editForm.bottleSize} onChange={(e) => setEditForm({ ...editForm, bottleSize: e.target.value })} className="h-8 text-sm w-20" placeholder="750ml" data-testid={`input-edit-size-${item.id}`} />
                            </td>
                            <td className="p-2">
                              <Input type="number" value={editForm.cases} onChange={(e) => setEditForm({ ...editForm, cases: Number(e.target.value) })} className="h-8 text-sm text-right w-16 ml-auto" data-testid={`input-edit-cases-${item.id}`} />
                            </td>
                            <td className="p-2">
                              <Input type="number" value={editForm.bottlesPerCase} onChange={(e) => setEditForm({ ...editForm, bottlesPerCase: Number(e.target.value) })} className="h-8 text-sm text-right w-16 ml-auto" data-testid={`input-edit-bpc-${item.id}`} />
                            </td>
                            <td className="p-2">
                              <Input type="number" value={editForm.totalBottles} onChange={(e) => setEditForm({ ...editForm, totalBottles: Number(e.target.value) })} className="h-8 text-sm text-right w-16 ml-auto" data-testid={`input-edit-qty-${item.id}`} />
                            </td>
                            <td className="p-2">
                              <Input type="number" step="0.01" value={editForm.costPerBottle} onChange={(e) => setEditForm({ ...editForm, costPerBottle: Number(e.target.value) })} className="h-8 text-sm text-right w-24 ml-auto" data-testid={`input-edit-cost-${item.id}`} />
                            </td>
                            <td className="p-2 text-right text-muted-foreground">
                              ${(editForm.costPerBottle * editForm.totalBottles).toFixed(2)}
                            </td>
                            <td className="p-2">
                              <div className="flex gap-1">
                                <Button size="icon" variant="ghost" onClick={() => saveEdit(item)} disabled={updateItem.isPending} data-testid={`button-save-item-${item.id}`}>
                                  {updateItem.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                                </Button>
                                <Button size="icon" variant="ghost" onClick={() => setEditingItemId(null)} data-testid={`button-cancel-edit-${item.id}`}>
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
                          <td className="p-3"><NaText value={item.sku} format="text" /></td>
                          <td className="p-3"><NaText value={item.bottleSize} format="text" /></td>
                          <td className="p-3 text-right"><NaText value={item.cases} format="number" /></td>
                          <td className="p-3 text-right"><NaText value={item.bottlesPerCase} format="number" /></td>
                          <td className="p-3 text-right"><NaText value={item.totalBottles} format="number" /></td>
                          <td className="p-3 text-right"><NaText value={item.costPerBottle} format="currency" /></td>
                          <td className="p-3 text-right font-medium">
                            {lineTotal > 0 ? `$${lineTotal.toFixed(2)}` : <span className="text-muted-foreground/50 italic">N/A</span>}
                          </td>
                          <td className="p-3">
                            <Button size="icon" variant="ghost" onClick={() => startEdit(item)} data-testid={`button-edit-item-${item.id}`}>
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

          {auditLog && auditLog.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  Audit Log
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {auditLog.map((entry: any) => (
                    <div key={entry.id} className="flex items-start gap-3 text-sm border-b last:border-0 pb-3 last:pb-0" data-testid={`audit-entry-${entry.id}`}>
                      <div className="mt-0.5">
                        {entry.action === "payment_recorded" && <CheckCircle className="h-4 w-4 text-green-500" />}
                        {entry.action === "payment_reverted" && <Undo2 className="h-4 w-4 text-amber-500" />}
                        {entry.action === "invoice_deleted" && <Trash2 className="h-4 w-4 text-red-500" />}
                        {!["payment_recorded", "payment_reverted", "invoice_deleted"].includes(entry.action) && <Clock className="h-4 w-4 text-muted-foreground" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium capitalize">{entry.action.replace(/_/g, " ")}</p>
                        {entry.details && <p className="text-muted-foreground text-xs mt-0.5">{entry.details}</p>}
                        <p className="text-muted-foreground/60 text-xs mt-1">{entry.createdAt ? format(new Date(entry.createdAt), "MMM d, yyyy h:mm a") : ""}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* RIGHT SIDE: Original Invoice Preview */}
        <div className="space-y-4 lg:sticky lg:top-4 lg:self-start">
          <Card className="overflow-hidden">
            <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-lg">Original Invoice</CardTitle>
              <div className="flex items-center gap-1">
                {fileUrl && isImage && (
                  <>
                    <Button size="icon" variant="ghost" onClick={() => setZoom(Math.max(0.5, zoom - 0.25))} data-testid="button-zoom-out">
                      <ZoomOut className="h-4 w-4" />
                    </Button>
                    <span className="text-xs text-muted-foreground min-w-[3rem] text-center">{Math.round(zoom * 100)}%</span>
                    <Button size="icon" variant="ghost" onClick={() => setZoom(Math.min(3, zoom + 0.25))} data-testid="button-zoom-in">
                      <ZoomIn className="h-4 w-4" />
                    </Button>
                  </>
                )}
                {fileUrl && (
                  <>
                    <Button size="icon" variant="ghost" onClick={() => setFullscreen(!fullscreen)} data-testid="button-fullscreen">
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
                    <Button size="icon" variant="outline" className="absolute top-2 right-2 z-10" onClick={() => setFullscreen(false)} data-testid="button-close-fullscreen-pdf">
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                  <iframe src={fileUrl} className={fullscreen ? "w-full h-full rounded-md" : "w-full h-[700px]"} title="Invoice PDF" data-testid="preview-pdf" />
                </div>
              ) : isImage ? (
                <div className={fullscreen ? "fixed inset-0 z-50 bg-background/95 flex items-center justify-center p-4" : "relative overflow-auto max-h-[700px]"}>
                  {fullscreen && (
                    <Button size="icon" variant="outline" className="absolute top-4 right-4 z-10" onClick={() => setFullscreen(false)} data-testid="button-close-fullscreen-image">
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                  <img src={fileUrl} alt="Invoice" className="w-full transition-transform duration-200" style={{ transform: `scale(${zoom})`, transformOrigin: "top left" }} data-testid="preview-image" />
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

      {/* Payment Modal */}
      <Dialog open={showPayModal} onOpenChange={setShowPayModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Payment Made</DialogTitle>
            <DialogDescription>
              Mark this invoice as paid. Total: ${Number(invoice.totalAmount || 0).toFixed(2)}.
              This will add the invoice items to your inventory.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label htmlFor="pay-date">Payment Date</Label>
              <Input id="pay-date" type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} data-testid="input-payment-date" />
            </div>
            <div>
              <Label htmlFor="pay-method">Payment Method</Label>
              <Select value={payMethod} onValueChange={setPayMethod}>
                <SelectTrigger data-testid="select-payment-method">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map((m) => (
                    <SelectItem key={m} value={m}>{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPayModal(false)} data-testid="button-cancel-payment">
              Cancel
            </Button>
            <Button onClick={handleMarkPaid} disabled={markPaid.isPending} data-testid="button-confirm-payment">
              {markPaid.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirm Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reversal Warning Dialog */}
      <AlertDialog open={showRevertWarning} onOpenChange={setShowRevertWarning}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Reversal Warning
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3">
                <p>Some inventory from this invoice may have already been sold. Reverting may cause negative inventory for these products:</p>
                <div className="space-y-2">
                  {revertWarnings.map((w, i) => (
                    <div key={i} className="text-sm p-2 rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 text-amber-700 dark:text-amber-300">
                      {w}
                    </div>
                  ))}
                </div>
                <p className="font-medium">Do you want to proceed anyway?</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-revert">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={doRevert} className="bg-amber-600 hover:bg-amber-700" data-testid="button-confirm-revert">
              {markUnpaid.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Proceed with Reversal
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Confirmation */}
      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Invoice</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this invoice? This action cannot be undone.
              {isPaid && " All inventory adjustments from this invoice will be reversed."}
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
