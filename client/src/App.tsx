import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/use-auth";
import { useStoreContext } from "@/hooks/use-store-context";
import { Loader2 } from "lucide-react";

import LayoutShell from "@/components/layout-shell";
import LandingPage from "@/pages/landing-page";
import StoresPage from "@/pages/stores-page";
import DashboardPage from "@/pages/dashboard-page";
import PricingPage from "@/pages/pricing";
import InvoicesPage, { NewInvoicePage } from "@/pages/invoices-page";
import InvoiceDetailPage from "@/pages/invoice-detail-page";
import InventoryPage from "@/pages/inventory-page";
import DeadStockPage from "@/pages/dead-stock-page";
import ChatPage from "@/pages/chat-page";
import SalesPage from "@/pages/sales-page";
import FloorPlansPage from "@/pages/floor-plans-page";
import ShrinkagePage from "@/pages/shrinkage-page";
import NotFound from "@/pages/not-found";

// Protected Route Wrapper
function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { user, isLoading } = useAuth();
  const { activeStoreId } = useStoreContext();

  if (isLoading) {
    return <div className="h-screen flex items-center justify-center bg-background"><Loader2 className="w-10 h-10 animate-spin text-primary" /></div>;
  }

  if (!user) {
    return <LandingPage />;
  }

  // If user has no active store selected, force them to stores page
  // UNLESS they are already on the stores page
  if (!activeStoreId && Component !== StoresPage) {
    return <Redirect to="/stores" />;
  }

  return (
    <LayoutShell>
      <Component />
    </LayoutShell>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={() => <ProtectedRoute component={DashboardPage} />} />
      <Route path="/stores" component={() => <ProtectedRoute component={StoresPage} />} />
      <Route path="/invoices" component={() => <ProtectedRoute component={InvoicesPage} />} />
      <Route path="/invoices/new" component={() => <ProtectedRoute component={NewInvoicePage} />} />
      <Route path="/invoices/:id" component={() => <ProtectedRoute component={InvoiceDetailPage} />} />
      <Route path="/pricing" component={() => <ProtectedRoute component={PricingPage} />} />
      <Route path="/inventory" component={() => <ProtectedRoute component={InventoryPage} />} />
      <Route path="/dead-stock" component={() => <ProtectedRoute component={DeadStockPage} />} />
      <Route path="/chat" component={() => <ProtectedRoute component={ChatPage} />} />
      <Route path="/sales" component={() => <ProtectedRoute component={SalesPage} />} />
      <Route path="/floor-plans" component={() => <ProtectedRoute component={FloorPlansPage} />} />
      <Route path="/shrinkage" component={() => <ProtectedRoute component={ShrinkagePage} />} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Router />
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
