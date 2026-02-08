import { useInvoices, useUploadInvoice } from "@/hooks/use-invoices";
import { useStoreContext } from "@/hooks/use-store-context";
import { Link, useLocation } from "wouter";
import { Plus, FileText, Calendar, DollarSign, UploadCloud, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { format } from "date-fns";
import { useRef, useState } from "react";
import { useToast } from "@/hooks/use-toast";

export default function InvoicesPage() {
  const { activeStoreId } = useStoreContext();
  const { data: invoices, isLoading } = useInvoices(activeStoreId!);
  const [, setLocation] = useLocation();

  if (isLoading) return <div className="h-96 flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Invoices</h1>
          <p className="text-muted-foreground">Manage and process your distributor invoices</p>
        </div>
        <Link href="/invoices/new">
          <Button size="lg" className="shadow-lg shadow-primary/20">
            <Plus className="mr-2 h-4 w-4" />
            New Invoice
          </Button>
        </Link>
      </div>

      <div className="grid gap-4">
        {invoices?.length === 0 ? (
          <div className="text-center py-20 bg-muted/10 rounded-2xl border-2 border-dashed">
            <div className="w-16 h-16 bg-muted/30 rounded-full flex items-center justify-center mx-auto mb-4">
              <FileText className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-2">No invoices yet</h3>
            <p className="text-muted-foreground mb-6">Upload your first invoice to start tracking inventory.</p>
            <Link href="/invoices/new">
              <Button>Upload Now</Button>
            </Link>
          </div>
        ) : (
          invoices?.map((invoice) => (
            <Link key={invoice.id} href={`/invoices/${invoice.id}`}>
              <Card className="hover:shadow-md transition-shadow cursor-pointer group">
                <CardContent className="p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-lg">
                      {invoice.distributorName.substring(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="font-semibold text-lg">{invoice.distributorName}</h3>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {format(new Date(invoice.invoiceDate), 'MMM d, yyyy')}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          invoice.processingStatus === 'processed' ? 'bg-green-100 text-green-700' :
                          invoice.processingStatus === 'review_required' ? 'bg-amber-100 text-amber-700' :
                          'bg-gray-100 text-gray-700'
                        }`}>
                          {invoice.processingStatus?.replace('_', ' ')}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-xl font-display text-primary">
                      ${Number(invoice.totalAmount).toFixed(2)}
                    </div>
                    <p className="text-xs text-muted-foreground group-hover:text-primary transition-colors">View Details &rarr;</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))
        )}
      </div>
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
        onSuccess: (invoice) => {
          toast({ title: "Upload Successful", description: "Processing invoice..." });
          setLocation(`/invoices/${invoice.id}`); // Redirect to details
        },
        onError: (error) => {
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
          />
          
          <div className="w-20 h-20 bg-primary/5 rounded-full flex items-center justify-center mb-6">
            <UploadCloud className="w-10 h-10 text-primary" />
          </div>

          {file ? (
            <div className="space-y-4">
              <p className="font-medium text-lg">{file.name}</p>
              <p className="text-sm text-muted-foreground">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
              <div className="flex gap-3 justify-center">
                <Button variant="outline" onClick={() => { setFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}>
                  Remove
                </Button>
                <Button onClick={handleUpload} disabled={uploadInvoice.isPending}>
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
              <Button onClick={() => fileInputRef.current?.click()}>
                Select File
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
