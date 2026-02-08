import { useStores, useCreateStore } from "@/hooks/use-stores";
import { useStoreContext } from "@/hooks/use-store-context";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertStoreSchema } from "@shared/schema";
import { z } from "zod";
import { useLocation } from "wouter";
import { Store, Plus, ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

const createSchema = insertStoreSchema.omit({ ownerId: true });
type CreateForm = z.infer<typeof createSchema>;

export default function StoresPage() {
  const { data: stores, isLoading } = useStores();
  const { setActiveStoreId } = useStoreContext();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const createStore = useCreateStore();
  const [open, setOpen] = useState(false);

  const form = useForm<CreateForm>({
    resolver: zodResolver(createSchema),
    defaultValues: {
      name: "",
    },
  });

  const onSubmit = (data: CreateForm) => {
    createStore.mutate(data, {
      onSuccess: (newStore) => {
        setOpen(false);
        setActiveStoreId(newStore.id);
        toast({ title: "Success", description: "Store created successfully" });
        setLocation("/");
      },
      onError: (error) => {
        toast({ title: "Error", description: error.message, variant: "destructive" });
      }
    });
  };

  const handleSelectStore = (id: number) => {
    setActiveStoreId(id);
    setLocation("/");
  };

  if (isLoading) return (
    <div className="flex items-center justify-center h-screen bg-background">
      <Loader2 className="w-10 h-10 animate-spin text-primary" />
    </div>
  );

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center space-y-2">
          <div className="mx-auto w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mb-6">
            <Store className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-3xl font-display font-bold text-foreground">Select a Store</h1>
          <p className="text-muted-foreground">Manage inventory for one of your locations</p>
        </div>

        <div className="space-y-4 mt-8">
          {stores?.map((store) => (
            <button
              key={store.id}
              onClick={() => handleSelectStore(store.id)}
              className="w-full group bg-card hover:bg-accent/50 border hover:border-primary/50 transition-all p-4 rounded-xl flex items-center justify-between shadow-sm hover:shadow-md"
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-primary/5 group-hover:bg-primary/10 flex items-center justify-center transition-colors">
                  <Store className="w-5 h-5 text-primary" />
                </div>
                <div className="text-left">
                  <h3 className="font-semibold text-foreground">{store.name}</h3>
                  <p className="text-xs text-muted-foreground">ID: {store.id}</p>
                </div>
              </div>
              <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
            </button>
          ))}

          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <button className="w-full border-2 border-dashed border-muted-foreground/25 hover:border-primary/50 hover:bg-primary/5 transition-all p-4 rounded-xl flex items-center justify-center gap-2 text-muted-foreground hover:text-primary">
                <Plus className="w-5 h-5" />
                <span className="font-medium">Add New Store</span>
              </button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>Add New Store</DialogTitle>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 mt-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Store Name</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. Downtown Location" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button type="submit" className="w-full" disabled={createStore.isPending}>
                    {createStore.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                    Create Store
                  </Button>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </div>
  );
}
