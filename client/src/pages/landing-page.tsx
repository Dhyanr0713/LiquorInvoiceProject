import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Store, ArrowRight, CheckCircle2 } from "lucide-react";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="border-b bg-background/80 backdrop-blur-md fixed w-full z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Store className="w-6 h-6 text-primary" />
            <span className="font-bold text-xl font-display">StockKeeper</span>
          </div>
          <div className="flex gap-4">
             <a href="/api/login">
               <Button>Log In / Sign Up</Button>
             </a>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="pt-32 pb-20 px-4">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-8 animate-enter">
            <h1 className="text-5xl lg:text-7xl font-display font-bold leading-tight">
              Turn your <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-blue-400">paper invoices</span> into profit.
            </h1>
            <p className="text-xl text-muted-foreground leading-relaxed max-w-lg">
              The AI-powered inventory manager for independent liquor store owners. Stop data entry, start optimizing.
            </p>
            <div className="flex flex-col sm:flex-row gap-4">
              <a href="/api/login">
                <Button size="lg" className="text-lg px-8 py-6 h-auto shadow-xl shadow-primary/25">
                  Get Started Free <ArrowRight className="ml-2 w-5 h-5" />
                </Button>
              </a>
              <Button size="lg" variant="outline" className="text-lg px-8 py-6 h-auto">
                View Demo
              </Button>
            </div>
            <div className="flex items-center gap-6 text-sm text-muted-foreground">
              <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-green-500"/> No credit card needed</span>
              <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-green-500"/> Works with any POS</span>
            </div>
          </div>
          <div className="relative animate-enter" style={{ animationDelay: '0.2s' }}>
             <div className="absolute -inset-4 bg-gradient-to-tr from-primary/20 to-purple-500/20 rounded-full blur-3xl opacity-50" />
             <div className="relative bg-card border rounded-2xl shadow-2xl p-6 rotate-2 hover:rotate-0 transition-transform duration-500">
               {/* Mock Dashboard UI */}
               <div className="space-y-4">
                 <div className="flex justify-between items-center border-b pb-4">
                   <div className="font-bold text-lg">Inventory Health</div>
                   <div className="bg-green-100 text-green-700 px-3 py-1 rounded-full text-xs font-bold">OPTIMIZED</div>
                 </div>
                 <div className="grid grid-cols-3 gap-4">
                   <div className="bg-blue-50 p-4 rounded-xl">
                     <div className="text-blue-600 font-bold text-2xl">42</div>
                     <div className="text-xs text-blue-800">Reorders Needed</div>
                   </div>
                   <div className="bg-amber-50 p-4 rounded-xl">
                     <div className="text-amber-600 font-bold text-2xl">$12k</div>
                     <div className="text-xs text-amber-800">Dead Stock</div>
                   </div>
                   <div className="bg-purple-50 p-4 rounded-xl">
                     <div className="text-purple-600 font-bold text-2xl">+18%</div>
                     <div className="text-xs text-purple-800">Margin Growth</div>
                   </div>
                 </div>
                 <div className="h-32 bg-muted/20 rounded-xl flex items-center justify-center text-muted-foreground text-sm">
                   Sales Velocity Chart
                 </div>
               </div>
             </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-20 bg-muted/30">
        <div className="max-w-7xl mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold font-display mb-4">Why store owners love StockKeeper</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">We connect to your existing workflow without replacing your POS. Just snap a photo of your invoice.</p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8">
            {[
              { title: "Instant Invoice Digitization", desc: "Upload a photo of any invoice. Our AI extracts line items, costs, and quantities instantly.", icon: "📄" },
              { title: "Dead Stock Alerts", desc: "Identify bottles that have been sitting on the shelf for 60+ days and freeing up cash flow.", icon: "⚠️" },
              { title: "Smart Reordering", desc: "Know exactly when to reorder based on real sales velocity, not just gut feeling.", icon: "📈" }
            ].map((f, i) => (
              <div key={i} className="bg-card p-8 rounded-2xl shadow-sm hover:shadow-lg transition-all border hover:border-primary/50">
                <div className="text-4xl mb-4">{f.icon}</div>
                <h3 className="font-bold text-xl mb-2">{f.title}</h3>
                <p className="text-muted-foreground">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
