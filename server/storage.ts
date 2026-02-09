import { db } from "./db";
import { 
  stores, distributors, products, productAliases, invoices, invoiceItems, salesHistory, inventorySnapshots,
  type Store, type InsertStore,
  type Distributor,
  type Product, 
  type Invoice,
  type InvoiceItem, 
  type SalesHistory,
  type ProductAlias,
  type DeadStockReport, type ReorderAlert, type PricingIntelligence, type CurrentInventoryItem
} from "@shared/schema";
import { eq, desc, and, sql, sum } from "drizzle-orm";

export interface IStorage {
  // Stores
  getStores(ownerId: string): Promise<Store[]>;
  createStore(store: InsertStore): Promise<Store>;
  getStore(id: number): Promise<Store | undefined>;

  // Distributors
  getDistributors(storeId: number): Promise<Distributor[]>;
  createDistributor(distributor: InsertDistributor): Promise<Distributor>;

  // Products
  getProducts(storeId: number, search?: string): Promise<Product[]>;
  createProduct(product: any): Promise<Product>; // Simplified type
  getProductByCanonicalName(storeId: number, name: string): Promise<Product | undefined>;
  
  // Product Aliases
  getAliasByRawName(distributorId: number, rawName: string): Promise<ProductAlias | undefined>;
  createAlias(alias: any): Promise<ProductAlias>;
  updateAlias(id: number, productId: number): Promise<ProductAlias>;

  // Invoices
  createInvoice(invoice: InsertInvoice, items: any[]): Promise<Invoice>;
  getInvoices(storeId: number): Promise<(Invoice & { distributorName: string })[]>;
  getInvoice(id: number): Promise<(Invoice & { items: (InvoiceItem & { productName: string | null })[] }) | undefined>;

  // Sales
  recordSales(sales: InsertSalesHistory[]): Promise<void>;

  // Dashboard / Reporting
  getDeadStock(storeId: number, days: number): Promise<DeadStockReport[]>;
  getReorderRisks(storeId: number): Promise<ReorderAlert[]>;
  getPricingIntelligence(storeId: number): Promise<PricingIntelligence[]>;
  getDashboardStats(storeId: number): Promise<{ deadStockValue: number; reorderCount: number; recentInvoices: number; totalMargin: number }>;
  getCurrentInventory(storeId: number): Promise<CurrentInventoryItem[]>;
  getPricingIntelligence(storeId: number): Promise<PricingIntelligence[]>;
  getReorderRisks(storeId: number): Promise<ReorderAlert[]>;
}

export class DatabaseStorage implements IStorage {
  async getStores(ownerId: string): Promise<Store[]> {
    return db.select().from(stores).where(eq(stores.ownerId, ownerId));
  }

  async createStore(store: InsertStore): Promise<Store> {
    const [newStore] = await db.insert(stores).values(store).returning();
    return newStore;
  }

  async getStore(id: number): Promise<Store | undefined> {
    const [store] = await db.select().from(stores).where(eq(stores.id, id));
    return store;
  }

  async getDistributors(storeId: number): Promise<Distributor[]> {
    return db.select().from(distributors).where(eq(distributors.storeId, storeId));
  }

  async createDistributor(distributor: InsertDistributor): Promise<Distributor> {
    const [newDist] = await db.insert(distributors).values(distributor).returning();
    return newDist;
  }

  async getProducts(storeId: number, search?: string): Promise<Product[]> {
    let query = db.select().from(products).where(eq(products.storeId, storeId));
    if (search) {
      // Simple search implementation
      query = db.select().from(products).where(and(
        eq(products.storeId, storeId),
        sql`(${products.canonicalName} ILIKE ${`%${search}%`} OR ${products.brand} ILIKE ${`%${search}%`})`
      ));
    }
    return query;
  }

  async createProduct(product: any): Promise<Product> {
    const [newProd] = await db.insert(products).values(product).returning();
    return newProd;
  }

  async getProductByCanonicalName(storeId: number, name: string): Promise<Product | undefined> {
    const [prod] = await db.select().from(products).where(and(eq(products.storeId, storeId), eq(products.canonicalName, name)));
    return prod;
  }

  async getAliasByRawName(distributorId: number, rawName: string): Promise<ProductAlias | undefined> {
    const [alias] = await db.select().from(productAliases).where(and(
      eq(productAliases.distributorId, distributorId),
      eq(productAliases.rawName, rawName)
    ));
    return alias;
  }

  async createAlias(alias: any): Promise<ProductAlias> {
    const [newAlias] = await db.insert(productAliases).values(alias).returning();
    return newAlias;
  }

  async updateAlias(id: number, productId: number): Promise<ProductAlias> {
    const [updated] = await db.update(productAliases)
      .set({ productId, isReviewed: true })
      .where(eq(productAliases.id, id))
      .returning();
    return updated;
  }

  async createInvoice(invoice: InsertInvoice, items: any[]): Promise<Invoice> {
    const [newInvoice] = await db.insert(invoices).values(invoice).returning();
    
    if (items.length > 0) {
      await db.insert(invoiceItems).values(items.map(item => ({
        ...item,
        invoiceId: newInvoice.id
      })));
    }

    // Update Inventory Snapshots - naive implementation for "bottles on hand"
    // In a real app, this would recalculate based on logic: sum(received) - sum(sold)
    // For now, we will rely on the "STEP 4: INVENTORY LOGIC" which says "Bottles on hand = sum(total bottles received) - sum(bottles sold)"
    // We don't store "current inventory" in a mutable field on product, we calculate it or store daily snapshots.
    // The requirement says "Store daily InventorySnapshot".
    // We should probably trigger a snapshot update here or just let the daily job do it.
    // For simplicity/MVP, we'll calculate "live" inventory when requested or update a "cached" snapshot.
    // Let's assume the snapshot logic runs separately or on-demand.
    
    return newInvoice;
  }

  async getInvoices(storeId: number): Promise<(Invoice & { distributorName: string })[]> {
    const results = await db.select({
      invoice: invoices,
      distributorName: distributors.name
    })
    .from(invoices)
    .innerJoin(distributors, eq(invoices.distributorId, distributors.id))
    .where(eq(invoices.storeId, storeId))
    .orderBy(desc(invoices.invoiceDate));

    return results.map(r => ({ ...r.invoice, distributorName: r.distributorName }));
  }

  async getInvoice(id: number): Promise<(Invoice & { items: (InvoiceItem & { productName: string | null })[] }) | undefined> {
    const [invoice] = await db.select().from(invoices).where(eq(invoices.id, id));
    if (!invoice) return undefined;

    const items = await db.select({
      item: invoiceItems,
      productName: products.canonicalName
    })
    .from(invoiceItems)
    .leftJoin(products, eq(invoiceItems.productId, products.id))
    .where(eq(invoiceItems.invoiceId, id));

    return {
      ...invoice,
      items: items.map(i => ({ ...i.item, productName: i.productName }))
    };
  }

  async recordSales(sales: InsertSalesHistory[]): Promise<void> {
    if (sales.length > 0) {
      await db.insert(salesHistory).values(sales);
    }
  }

  // === ANALYTICS & REPORTING ===

  async getDeadStock(storeId: number, days: number = 60): Promise<DeadStockReport[]> {
    // Logic: No sales in last X days AND bottles_on_hand > 0 (or > threshold)
    // This is a complex query involving sales history and invoice items (received).
    // Bottles On Hand = Received - Sold
    
    // 1. Calculate Received per product
    const received = await db.select({
        productId: invoiceItems.productId,
        totalReceived: sum(invoiceItems.totalBottles).mapWith(Number)
    })
    .from(invoiceItems)
    .innerJoin(invoices, eq(invoiceItems.invoiceId, invoices.id))
    .where(and(eq(invoices.storeId, storeId), sql`${invoiceItems.productId} IS NOT NULL`))
    .groupBy(invoiceItems.productId);

    // 2. Calculate Sold per product
    const sold = await db.select({
        productId: salesHistory.productId,
        totalSold: sum(salesHistory.bottlesSold).mapWith(Number),
        lastSaleDate: sql<string>`MAX(${salesHistory.date})`
    })
    .from(salesHistory)
    .where(eq(salesHistory.storeId, storeId))
    .groupBy(salesHistory.productId);

    // 3. Combine and filter
    const report: DeadStockReport[] = [];
    
    // Map for quick lookup
    const soldMap = new Map(sold.map(s => [s.productId, s]));
    
    for (const r of received) {
        if (!r.productId) continue;
        
        const s = soldMap.get(r.productId);
        const totalSold = s?.totalSold || 0;
        const currentOnHand = r.totalReceived - totalSold;
        
        if (currentOnHand <= 0) continue; // Out of stock, not dead stock

        const lastSaleDate = s?.lastSaleDate ? new Date(s.lastSaleDate) : new Date(0); // Epoch if never sold
        const daysSinceSale = Math.floor((Date.now() - lastSaleDate.getTime()) / (1000 * 60 * 60 * 24));

        if (daysSinceSale > days) {
            // Get product details
            const [product] = await db.select().from(products).where(eq(products.id, r.productId));
            
            // Calculate approximate value (cost per bottle from last invoice)
            // Simplified: get avg cost from invoice items
             const [costResult] = await db.select({
                avgCost: sql<number>`AVG(${invoiceItems.costPerBottle})`
            })
            .from(invoiceItems)
            .where(eq(invoiceItems.productId, r.productId));
            
            const avgCost = Number(costResult?.avgCost || 0);

            report.push({
                productId: r.productId,
                productName: product?.canonicalName || "Unknown",
                bottlesOnHand: currentOnHand,
                value: currentOnHand * avgCost,
                daysSinceSale,
                lastDistributor: "Various",
                suggestedMarkdown: daysSinceSale > 90 ? 25 : 10 // Suggested % markdown
            });
        }
    }
    
    return report.sort((a, b) => b.value - a.value);
  }

  async getPricingIntelligence(storeId: number): Promise<PricingIntelligence[]> {
    const productsList = await this.getProducts(storeId);
    const intelligence: PricingIntelligence[] = [];

    for (const product of productsList) {
        // Calculate avg cost
        const [costResult] = await db.select({
            avgCost: sql<number>`AVG(${invoiceItems.costPerBottle})`
        })
        .from(invoiceItems)
        .where(eq(invoiceItems.productId, product.id));

        const avgCost = Number(costResult?.avgCost || 0);
        const currentPrice = Number(product.currentPrice || 0);
        const margin = currentPrice > 0 ? ((currentPrice - avgCost) / currentPrice) * 100 : 0;

        // Simple intelligence logic
        let suggestedPrice = currentPrice;
        let reason = "Maintaining current margin";

        if (margin < 15) {
            suggestedPrice = avgCost * 1.25;
            reason = "Low margin detected. Suggesting 25% markup.";
        }

        intelligence.push({
            productId: product.id,
            productName: product.canonicalName,
            currentPrice,
            avgCost,
            margin,
            suggestedPrice,
            reason
        });
    }

    return intelligence;
  }

  async getDashboardStats(storeId: number): Promise<{ deadStockValue: number; reorderCount: number; recentInvoices: number; totalMargin: number }> {
    const deadStock = await this.getDeadStock(storeId);
    const deadStockValue = deadStock.reduce((acc, curr) => acc + curr.value, 0);
    
    const reorders = await this.getReorderRisks(storeId);
    const reorderCount = reorders.filter(r => r.status === "Stockout risk").length;
    
    const [invoiceCount] = await db.select({ count: sql<number>`count(*)` }).from(invoices).where(eq(invoices.storeId, storeId));
    
    const pricing = await this.getPricingIntelligence(storeId);
    const totalMargin = pricing.length > 0 ? pricing.reduce((acc, curr) => acc + curr.margin, 0) / pricing.length : 0;

    return {
        deadStockValue: Math.round(deadStockValue * 100) / 100,
        reorderCount,
        recentInvoices: Number(invoiceCount?.count || 0),
        totalMargin: Math.round(totalMargin * 100) / 100
    };
  }

  async getReorderRisks(storeId: number): Promise<ReorderAlert[]> {
    // Logic: Days of supply = bottles_on_hand / avg_daily_sales
    // Avg daily sales = sales in last 30 days / 30
    
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    // 1. Avg Daily Sales
    const recentSales = await db.select({
        productId: salesHistory.productId,
        totalSold: sum(salesHistory.bottlesSold).mapWith(Number)
    })
    .from(salesHistory)
    .where(and(
        eq(salesHistory.storeId, storeId),
        sql`${salesHistory.date} >= ${thirtyDaysAgo.toISOString().split('T')[0]}`
    ))
    .groupBy(salesHistory.productId);

    // 2. Inventory (Recalculate or use snapshot)
    // Reuse the logic from getDeadStock or abstract it into `getInventoryStatus`
    // For MVP, duplicating the simplistic calculation:
    
    // ... Received ...
    const received = await db.select({
        productId: invoiceItems.productId,
        totalReceived: sum(invoiceItems.totalBottles).mapWith(Number)
    })
    .from(invoiceItems)
    .innerJoin(invoices, eq(invoiceItems.invoiceId, invoices.id))
    .where(and(eq(invoices.storeId, storeId), sql`${invoiceItems.productId} IS NOT NULL`))
    .groupBy(invoiceItems.productId);

    // ... All Time Sold ...
    const allSold = await db.select({
        productId: salesHistory.productId,
        totalSold: sum(salesHistory.bottlesSold).mapWith(Number)
    })
    .from(salesHistory)
    .where(eq(salesHistory.storeId, storeId))
    .groupBy(salesHistory.productId);
    
    const alerts: ReorderAlert[] = [];
    const allSoldMap = new Map(allSold.map(s => [s.productId, s.totalSold]));
    const recentSalesMap = new Map(recentSales.map(s => [s.productId, s.totalSold]));

    for (const r of received) {
        if (!r.productId) continue;
        
        const totalSold = allSoldMap.get(r.productId) || 0;
        const currentOnHand = r.totalReceived - totalSold;
        
        const soldLast30 = recentSalesMap.get(r.productId) || 0;
        const avgDailySales = soldLast30 / 30;
        
        if (avgDailySales === 0 && currentOnHand > 0) {
             alerts.push({
                productId: r.productId,
                productName: "", // Fetch later
                bottlesOnHand: currentOnHand,
                avgDailySales: 0,
                daysSupply: 999,
                status: "Hold off"
            });
            continue;
        }
        
        const daysSupply = avgDailySales > 0 ? currentOnHand / avgDailySales : 0;
        let status: "Safe to reorder" | "Hold off" | "Stockout risk" = "Safe to reorder";
        
        if (daysSupply < 14) status = "Stockout risk"; // Example threshold
        else if (daysSupply > 60) status = "Hold off";
        
        alerts.push({
            productId: r.productId,
            productName: "", // Fetch later
            bottlesOnHand: currentOnHand,
            avgDailySales,
            daysSupply,
            status
        });
    }

    // Populate names
    for (const alert of alerts) {
        const [p] = await db.select().from(products).where(eq(products.id, alert.productId));
        alert.productName = p?.canonicalName || "Unknown";
    }

    return alerts.sort((a, b) => a.daysSupply - b.daysSupply);
  }

  async getCurrentInventory(storeId: number): Promise<CurrentInventoryItem[]> {
    // 1. Calculate Received per product
    const received = await db.select({
      productId: invoiceItems.productId,
      totalReceived: sum(invoiceItems.totalBottles).mapWith(Number),
      lastDistributorName: sql<string>`MAX(${distributors.name})`,
      lastPurchaseDate: sql<string>`MAX(${invoices.invoiceDate})`,
      avgCost: sql<number>`AVG(${invoiceItems.costPerBottle})`
    })
    .from(invoiceItems)
    .innerJoin(invoices, eq(invoiceItems.invoiceId, invoices.id))
    .innerJoin(distributors, eq(invoices.distributorId, distributors.id))
    .where(and(eq(invoices.storeId, storeId), sql`${invoiceItems.productId} IS NOT NULL`))
    .groupBy(invoiceItems.productId);

    // 2. Calculate Sold per product
    const sold = await db.select({
      productId: salesHistory.productId,
      totalSold: sum(salesHistory.bottlesSold).mapWith(Number),
      lastSaleDate: sql<string>`MAX(${salesHistory.date})`
    })
    .from(salesHistory)
    .where(eq(salesHistory.storeId, storeId))
    .groupBy(salesHistory.productId);

    const soldMap = new Map(sold.map(s => [s.productId, s]));
    const productsList = await db.select().from(products).where(eq(products.storeId, storeId));
    const productsMap = new Map(productsList.map(p => [p.id, p]));

    const inventory: CurrentInventoryItem[] = [];

    for (const r of received) {
      if (!r.productId) continue;
      const product = productsMap.get(r.productId);
      if (!product) continue;

      const s = soldMap.get(r.productId);
      const totalSold = s?.totalSold || 0;
      const bottlesOnHand = Math.max(0, r.totalReceived - totalSold);
      
      const lastSaleDate = s?.lastSaleDate ? new Date(s.lastSaleDate) : new Date(0);
      const daysSinceLastSale = Math.floor((Date.now() - lastSaleDate.getTime()) / (1000 * 60 * 60 * 24));

      inventory.push({
        productId: r.productId,
        productName: product.canonicalName,
        brand: product.brand,
        sizeMl: product.sizeMl,
        category: product.category,
        bottlesOnHand,
        inventoryValue: bottlesOnHand * Number(r.avgCost || 0),
        lastDistributor: r.lastDistributorName || "Unknown",
        whenBought: r.lastPurchaseDate || "N/A",
        daysSinceLastSale
      });
    }

    return inventory.sort((a, b) => b.inventoryValue - a.inventoryValue);
  }
}

export const storage = new DatabaseStorage();
