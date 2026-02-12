import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useStoreContext } from "@/hooks/use-store-context";
import { 
  LayoutDashboard, 
  Receipt, 
  Package, 
  AlertTriangle, 
  MessageSquare, 
  LogOut, 
  Store,
  Menu,
  X,
  TrendingUp,
  Map,
  Trash2,
  ShoppingCart
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export default function LayoutShell({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { logout, user } = useAuth();
  const { activeStoreId, setActiveStoreId } = useStoreContext();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/invoices", label: "Invoices", icon: Receipt },
    { href: "/pricing", label: "Pricing Intelligence", icon: TrendingUp },
    { href: "/inventory", label: "Inventory", icon: Package },
    { href: "/sales", label: "Sales", icon: ShoppingCart },
    { href: "/dead-stock", label: "Dead Stock", icon: AlertTriangle },
    { href: "/floor-plans", label: "Floor Plans", icon: Map },
    { href: "/shrinkage", label: "Shrinkage", icon: Trash2 },
    { href: "/chat", label: "Assistant", icon: MessageSquare },
  ];

  const handleLogout = () => {
    setActiveStoreId(null as any);
    logout();
  };

  return (
    <div className="min-h-screen bg-background font-sans flex flex-col md:flex-row">
      {/* Mobile Header */}
      <div className="md:hidden flex items-center justify-between p-4 border-b bg-card">
        <div className="flex items-center gap-2">
          <Store className="w-6 h-6 text-primary" />
          <span className="font-bold text-lg font-display">StockKeeper</span>
        </div>
        <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
          {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Sidebar Navigation */}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 w-64 bg-card border-r shadow-xl transform transition-transform duration-300 ease-in-out md:translate-x-0 md:relative md:shadow-none",
        mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="flex flex-col h-full">
          <div className="p-6 hidden md:flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
              <Store className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-bold text-xl font-display">StockKeeper</h1>
              <p className="text-xs text-muted-foreground">Store ID: {activeStoreId || 'None'}</p>
            </div>
          </div>

          <div className="px-4 py-2">
             {activeStoreId ? (
                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-2">Menu</div>
             ) : (
                <div className="p-3 rounded-lg bg-yellow-50 text-yellow-800 text-sm border border-yellow-200">
                  No store selected
                </div>
             )}
          </div>

          <nav className="flex-1 px-3 space-y-1">
            {navItems.map((item) => {
              const isActive = location === item.href;
              return (
                <Link key={item.href} href={item.href} className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200",
                  isActive 
                    ? "bg-primary text-primary-foreground shadow-md shadow-primary/25" 
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )} onClick={() => setMobileMenuOpen(false)}>
                  <item.icon className={cn("w-5 h-5", isActive ? "text-primary-foreground" : "text-muted-foreground")} />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="p-4 border-t bg-muted/20">
            <div className="flex items-center gap-3 mb-4 px-2">
              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-xs">
                {user?.firstName?.[0] || 'U'}
              </div>
              <div className="overflow-hidden">
                <p className="text-sm font-medium truncate">{user?.firstName} {user?.lastName}</p>
                <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
              </div>
            </div>
            <Button 
              variant="outline" 
              className="w-full justify-start gap-2 text-muted-foreground hover:text-destructive hover:border-destructive/30"
              onClick={handleLogout}
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </Button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto h-[calc(100vh-64px)] md:h-screen">
        <div className="max-w-7xl mx-auto p-4 md:p-8 animate-enter">
          {children}
        </div>
      </main>
      
      {/* Overlay for mobile */}
      {mobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 md:hidden backdrop-blur-sm"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}
    </div>
  );
}
