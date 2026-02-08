import { useStoreContext } from "@/hooks/use-store-context";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { api } from "@shared/routes";
import { Upload, FileSpreadsheet, Loader2, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function SalesPage() {
  const { activeStoreId } = useStoreContext();
  const { toast } = useToast();
  const [uploading, setUploading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0] || !activeStoreId) return;

    setUploading(true);
    setSuccess(false);
    const formData = new FormData();
    formData.append("file", e.target.files[0]);
    formData.append("storeId", String(activeStoreId));

    try {
      const res = await fetch(api.sales.upload.path, {
        method: "POST",
        body: formData,
      });

      if (!res.ok) throw new Error("Upload failed");
      
      setSuccess(true);
      toast({ title: "Success", description: "Sales history uploaded successfully" });
    } catch (err) {
      toast({ title: "Error", description: "Failed to upload sales history", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-display font-bold text-foreground">Upload Sales History</h1>
        <p className="text-muted-foreground">Upload your POS export (CSV) to calculate velocity and reorder points.</p>
      </div>

      <Card className="border-2 border-dashed hover:border-primary/50 transition-colors">
        <CardContent className="p-12 flex flex-col items-center justify-center text-center">
          <div className="w-20 h-20 bg-green-50 rounded-full flex items-center justify-center mb-6">
            {success ? <CheckCircle className="w-10 h-10 text-green-600" /> : <FileSpreadsheet className="w-10 h-10 text-green-600" />}
          </div>

          <div className="space-y-4">
             {uploading ? (
               <div className="flex flex-col items-center">
                 <Loader2 className="w-8 h-8 animate-spin text-primary mb-2" />
                 <p>Processing CSV...</p>
               </div>
             ) : success ? (
               <div>
                 <h3 className="text-lg font-medium text-green-700">Upload Complete!</h3>
                 <p className="text-muted-foreground mb-4">Your dashboard metrics have been updated.</p>
                 <Button onClick={() => setSuccess(false)} variant="outline">Upload Another</Button>
               </div>
             ) : (
               <>
                 <h3 className="text-lg font-medium">Select CSV File</h3>
                 <p className="text-sm text-muted-foreground max-w-xs mx-auto mb-4">
                   Export sales report from your POS (Clover, Square, Lightspeed) as CSV.
                 </p>
                 <div className="relative">
                   <Button className="pointer-events-none">
                     <Upload className="mr-2 h-4 w-4" /> Choose File
                   </Button>
                   <input 
                      type="file" 
                      accept=".csv"
                      onChange={handleUpload}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                   />
                 </div>
               </>
             )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
