import { useInvoices, useUploadInvoice, useDeleteInvoice } from "@/hooks/use-invoices";
import { useStoreContext } from "@/hooks/use-store-context";
import { Link, useLocation } from "wouter";
import { Plus, FileText, Calendar, UploadCloud, Loader2, Trash2, Search, DollarSign, Filter, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
import { format } from "date-fns";
import { useRef, useState, useMemo } from "react";
import { useToast } from "@/hooks/use-toast";

type TabValue = "all" | "unpaid" | "paid";

export default function InvoicesPage() {
  const { activeStoreId } = useStoreContext();
  const { data: invoices, isLoading } = useInvoices(activeStoreId!);
  const deleteInvoice = useDeleteInvoice();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState<TabValue>("all");
  const [vendorFilter, setVendorFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("date-desc");

  const vendors = useMemo(() => {
    if (!invoices) return [];
    const names = [...new Set(invoices.map((inv: any) => inv.distributorName).filter(Boolean))];
    return names.sort();
  }, [invoices]);

  const totals = useMemo(() => {
    if (!invoices) return { all: 0, unpaid: 0, paid: 0, unpaidAmount: 0 };
    const unpaidList = invoices.filter((inv: any) => inv.paymentStatus !== "paid");
    const paidList = invoices.filter((inv: any) => inv.paymentStatus === "paid");
    return {
      all: invoices.length,
      unpaid: unpaidList.length,
      paid: paidList.length,
      unpaidAmount: unpaidList.reduce((sum: number, inv: any) => sum + Number(inv.totalAmount || 0), 0),
    };
  }, [invoices]);

  const filtered = useMemo(() => {
    if (!invoices) return [];
    let result = [...invoices];

    if (activeTab === "unpaid") result = result.filter((inv: any) => inv.paymentStatus !== "paid");
    else if (activeTab === "paid") result = result.filter((inv: any) => inv.paymentStatus === "paid");

    if (vendorFilter !== "all") {
      result = result.filter((inv: any) => inv.distributorName === vendorFilter);
    }

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(
        (inv: any) =>
          inv.distributorName?.toLowerCase().includes(term) ||
          String(inv.totalAmount).includes(term) ||
          inv.invoiceDate?.includes(term) ||
          inv.invoiceNumber?.toLowerCase().includes(term)
      );
    }

    result.sort((a: any, b: any) => {
      switch (sortBy) {
        case "date-asc":
          return (a.invoiceDate || "").localeCompare(b.invoiceDate || "");
        case "amount-desc":
          return Number(b.totalAmount || 0) - Number(a.totalAmount || 0);
        case "amount-asc":
          return Number(a.totalAmount || 0) - Number(b.totalAmount || 0);
        case "vendor":
          return (a.distributorName || "").localeCompare(b.distributorName || "");
        default:
          return (b.invoiceDate || "").localeCompare(a.invoiceDate || "");
      }
    });

    return result;
  }, [invoices, activeTab, vendorFilter, searchTerm, sortBy]);

  const handleDelete = () => {
    if (!deleteId) return;
    deleteInvoice.mutate(deleteId, {
      onSuccess: () => {
        toast({ title: "Invoice Deleted", description: "Invoice and inventory adjustments have been reversed." });
        setDeleteId(null);
      },
      onError: () => {
        toast({ title: "Delete Failed", variant: "destructive" });
        setDeleteId(null);
      },
    });
  };

  const hasFilters = vendorFilter !== "all" || searchTerm;
  const clearFilters = () => {
    setVendorFilter("all");
    setSearchTerm("");
  };

  if (isLoading) return <div className="h-96 flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground" data-testid="text-page-title">Invoices</h1>
          <p className="text-muted-foreground">Manage and process your distributor invoices</p>
        </div>
        <Link href="/invoices/new">
          <Button size="lg" className="shadow-lg shadow-primary/20" data-testid="button-new-invoice">
            <Plus className="mr-2 h-4 w-4" />
            New Invoice
          </Button>
        </Link>
      </div>

      {invoices && invoices.length > 0 && (
        <>
          {totals.unpaidAmount > 0 && (
            <Card>
              <CardContent className="p-4 flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                    <DollarSign className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Outstanding Balance</p>
                    <p className="text-xl font-bold font-display" data-testid="text-outstanding-total">${totals.unpaidAmount.toFixed(2)}</p>
                  </div>
                </div>
                <div className="text-sm text-muted-foreground">
                  {totals.unpaid} unpaid invoice{totals.unpaid !== 1 ? "s" : ""}
                </div>
              </CardContent>
            </Card>
          )}

          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-1 border-b" data-testid="tabs-payment-status">
              {(["all", "unpaid", "paid"] as TabValue[]).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                    activeTab === tab
                      ? "border-primary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                  data-testid={`tab-${tab}`}
                >
                  {tab === "all" ? "All" : tab === "unpaid" ? "Unpaid" : "Paid"}
                  <span className="ml-1.5 text-xs text-muted-foreground">
                    ({tab === "all" ? totals.all : tab === "unpaid" ? totals.unpaid : totals.paid})
                  </span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search invoices..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9"
                  data-testid="input-search-invoices"
                />
              </div>
              <Select value={vendorFilter} onValueChange={setVendorFilter}>
                <SelectTrigger className="w-[180px]" data-testid="select-vendor-filter">
                  <Filter className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
                  <SelectValue placeholder="All Vendors" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Vendors</SelectItem>
                  {vendors.map((v: string) => (
                    <SelectItem key={v} value={v}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-[160px]" data-testid="select-sort">
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="date-desc">Newest First</SelectItem>
                  <SelectItem value="date-asc">Oldest First</SelectItem>
                  <SelectItem value="amount-desc">Highest Amount</SelectItem>
                  <SelectItem value="amount-asc">Lowest Amount</SelectItem>
                  <SelectItem value="vendor">Vendor Name</SelectItem>
                </SelectContent>
              </Select>
              {hasFilters && (
                <Button variant="ghost" size="sm" onClick={clearFilters} data-testid="button-clear-filters">
                  <X className="h-3.5 w-3.5 mr-1" /> Clear
                </Button>
              )}
            </div>
          </div>
        </>
      )}

      <div className="grid gap-3">
        {filtered?.length === 0 && !searchTerm && !hasFilters && invoices?.length === 0 ? (
          <div className="text-center py-20 bg-muted/10 rounded-md border-2 border-dashed">
            <div className="w-16 h-16 bg-muted/30 rounded-full flex items-center justify-center mx-auto mb-4">
              <FileText className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-2">No invoices yet</h3>
            <p className="text-muted-foreground mb-6">Upload your first invoice to start tracking inventory.</p>
            <Link href="/invoices/new">
              <Button data-testid="button-upload-first">Upload Now</Button>
            </Link>
          </div>
        ) : filtered?.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            No invoices match your filters.
          </div>
        ) : (
          filtered?.map((invoice: any) => {
            const isPaid = invoice.paymentStatus === "paid";
            return (
              <Card key={invoice.id} className="group hover-elevate" data-testid={`card-invoice-${invoice.id}`}>
                <CardContent className="p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
                  <Link href={`/invoices/${invoice.id}`} className="flex-1 flex items-center gap-4 cursor-pointer min-w-0">
                    <div className="w-11 h-11 rounded-md bg-primary/10 text-primary flex items-center justify-center font-bold text-sm shrink-0">
                      {(invoice.distributorName || "?").substring(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold truncate" data-testid={`text-distributor-${invoice.id}`}>
                          {invoice.distributorName || <span className="text-muted-foreground/50 italic">N/A</span>}
                        </h3>
                        {invoice.invoiceNumber && (
                          <span className="text-xs text-muted-foreground">#{invoice.invoiceNumber}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-sm text-muted-foreground mt-0.5 flex-wrap">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {invoice.invoiceDate ? format(new Date(invoice.invoiceDate + "T00:00:00"), "MMM d, yyyy") : "N/A"}
                        </span>
                        <Badge
                          variant={isPaid ? "default" : "secondary"}
                          className={isPaid ? "bg-green-600 dark:bg-green-700 text-white no-default-hover-elevate no-default-active-elevate" : "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400 no-default-hover-elevate no-default-active-elevate"}
                          data-testid={`badge-payment-${invoice.id}`}
                        >
                          {isPaid ? "Paid" : "Unpaid"}
                        </Badge>
                      </div>
                    </div>
                  </Link>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="font-bold text-lg font-display text-primary" data-testid={`text-total-${invoice.id}`}>
                        ${Number(invoice.totalAmount || 0).toFixed(2)}
                      </div>
                      {isPaid && invoice.paymentDate && (
                        <div className="text-xs text-muted-foreground">
                          Paid {format(new Date(invoice.paymentDate + "T00:00:00"), "MMM d")}
                        </div>
                      )}
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="text-muted-foreground shrink-0"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setDeleteId(invoice.id);
                      }}
                      data-testid={`button-delete-${invoice.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      <AlertDialog open={deleteId !== null} onOpenChange={(open) => { if (!open) setDeleteId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Invoice</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this invoice? This action cannot be undone.
              All inventory adjustments made by this invoice will be reversed.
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

export function NewInvoicePage() {
  const { activeStoreId } = useStoreContext();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const uploadInvoice = useUploadInvoice();
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleUpload = () => {
    if (!file || !activeStoreId) return;

    uploadInvoice.mutate(
      { storeId: activeStoreId, file },
      {
        onSuccess: (invoice: any) => {
          toast({ title: "Upload Successful", description: "Invoice processed successfully." });
          setLocation(`/invoices/${invoice.id}`);
        },
        onError: (error: any) => {
          toast({ title: "Upload Failed", description: error.message, variant: "destructive" });
        }
      }
    );
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-display font-bold text-foreground">Upload Invoice</h1>
        <p className="text-muted-foreground">Upload a PDF or image of your invoice.</p>
      </div>

      <Card className="border-2 border-dashed hover:border-primary/50 transition-colors">
        <CardContent className="p-12 flex flex-col items-center justify-center text-center">
          <input 
            type="file" 
            ref={fileInputRef} 
            className="hidden" 
            accept=".pdf,.png,.jpg,.jpeg"
            onChange={handleFileChange}
            data-testid="input-file"
          />
          
          <div className="w-20 h-20 bg-primary/5 rounded-full flex items-center justify-center mb-6">
            <UploadCloud className="w-10 h-10 text-primary" />
          </div>

          {file ? (
            <div className="space-y-4">
              <p className="font-medium text-lg" data-testid="text-file-name">{file.name}</p>
              <p className="text-sm text-muted-foreground">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
              <div className="flex gap-3 justify-center">
                <Button variant="outline" onClick={() => { setFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }} data-testid="button-remove-file">
                  Remove
                </Button>
                <Button onClick={handleUpload} disabled={uploadInvoice.isPending} data-testid="button-process">
                  {uploadInvoice.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Process Invoice
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Drag and drop or click to upload</h3>
              <p className="text-sm text-muted-foreground max-w-xs mx-auto">
                Supports PDF, JPG, PNG. Make sure the text is clear and readable.
              </p>
              <Button onClick={() => fileInputRef.current?.click()} data-testid="button-select-file">
                Select File
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
