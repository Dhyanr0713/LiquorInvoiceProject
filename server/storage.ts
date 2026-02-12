import { db } from "./db";
import { 
  stores, distributors, products, productAliases, invoices, invoiceItems, salesHistory, inventorySnapshots,
  floorPlans, inventoryShrinkage,
  type Store, type Product, type Invoice, type InvoiceItem, type Distributor, type InventorySnapshot, type SalesHistory, type ProductAlias,
  type FloorPlan, type InventoryShrinkage as Shrinkage,
  type DeadStockReport, type ReorderAlert, type PricingIntelligence, type CurrentInventoryItem,
  type DistributorSpend, type StopOrderFlag, type PriceComparison,
  type InsertStore, type InsertProduct, type InsertInvoice, type InsertInvoiceItem, type InsertDistributor, type InsertSalesHistory
} from "@shared/schema";
import { eq, desc, and, sql, sum, lt, gte } from "drizzle-orm";

export interface IStorage {
  getStores(ownerId: string): Promise<Store[]>;
  createStore(store: any): Promise<Store>;
  getDistributors(storeId: number): Promise<Distributor[]>;
  createDistributor(distributor: any): Promise<Distributor>;
  getProducts(storeId: number, search?: string): Promise<Product[]>;
  createProduct(product: any): Promise<Product>;
  getAliasByRawName(distributorId: number, rawName: string): Promise<ProductAlias | undefined>;
  createAlias(alias: any): Promise<ProductAlias>;
  createInvoice(invoice: any, items: any[]): Promise<Invoice>;
  getInvoices(storeId: number): Promise<any[]>;
  getDeadStock(storeId: number, days: number): Promise<DeadStockReport[]>;
  getReorderRisks(storeId: number): Promise<ReorderAlert[]>;
  getPricingIntelligence(storeId: number): Promise<PricingIntelligence[]>;
  getDashboardStats(storeId: number): Promise<any>;
  getCurrentInventory(storeId: number): Promise<CurrentInventoryItem[]>;
  getDistributorSpend(storeId: number): Promise<DistributorSpend[]>;
  getStopOrderFlags(storeId: number): Promise<StopOrderFlag[]>;
  getPriceComparison(productId: number): Promise<PriceComparison[]>;
  
  // New Methods
  getFloorPlans(storeId: number): Promise<FloorPlan[]>;
  createFloorPlan(plan: any): Promise<FloorPlan>;
  getShrinkage(storeId: number): Promise<Shrinkage[]>;
  createShrinkage(shrinkage: any): Promise<Shrinkage>;
  getShrinkageSummary(storeId: number, days: number): Promise<any>;
  getManualInventoryEntries(storeId: number, days: number): Promise<any[]>;
}

export class DatabaseStorage implements IStorage {
  async getStores(ownerId: string) { return db.select().from(stores).where(eq(stores.ownerId, ownerId)); }
  async createStore(store: any) { const [s] = await db.insert(stores).values(store).returning(); return s; }
  async getDistributors(storeId: number) { return db.select().from(distributors).where(eq(distributors.storeId, storeId)); }
  async createDistributor(distributor: any) { const [d] = await db.insert(distributors).values(distributor).returning(); return d; }
  async getProducts(storeId: number, search?: string) {
    let q = db.select().from(products).where(eq(products.storeId, storeId));
    if (search) q = db.select().from(products).where(and(eq(products.storeId, storeId), sql`(${products.canonicalName} ILIKE ${`%${search}%`})`)) as any;
    return q;
  }
  async createProduct(product: any) { const [p] = await db.insert(products).values(product).returning(); return p; }
  async getAliasByRawName(distributorId: number, rawName: string) {
    const [a] = await db.select().from(productAliases).where(and(eq(productAliases.distributorId, distributorId), eq(productAliases.rawName, rawName)));
    return a;
  }
  async createAlias(alias: any) { const [a] = await db.insert(productAliases).values(alias).returning(); return a; }
  async createInvoice(invoice: any, items: any[]) {
    const [inv] = await db.insert(invoices).values(invoice).returning();
    if (items.length) await db.insert(invoiceItems).values(items.map(i => ({ ...i, invoiceId: inv.id })));
    return inv;
  }
  async getInvoices(storeId: number) {
    return db.select({ invoice: invoices, distributorName: distributors.name })
      .from(invoices).innerJoin(distributors, eq(invoices.distributorId, distributors.id))
      .where(eq(invoices.storeId, storeId)).orderBy(desc(invoices.invoiceDate));
  }
  async getDeadStock(storeId: number, days: number = 60): Promise<DeadStockReport[]> {
    const inv = await this.getCurrentInventory(storeId);
    return inv.filter(i => i.daysSinceLastSale > days).map(i => ({
      productId: i.productId, productName: i.productName, bottlesOnHand: i.bottlesOnHand,
      value: i.inventoryValue, daysSinceSale: i.daysSinceLastSale, lastDistributor: i.lastDistributor, suggestedMarkdown: i.daysSinceLastSale > 90 ? 25 : 10
    }));
  }
  async getCurrentInventory(storeId: number): Promise<CurrentInventoryItem[]> {
    const rec = await db.select({ productId: invoiceItems.productId, total: sum(invoiceItems.totalBottles).mapWith(Number), lastDate: sql<string>`MAX(${invoices.invoiceDate})`, lastDist: sql<string>`MAX(${distributors.name})`, avgCost: sql<number>`AVG(${invoiceItems.costPerBottle})` })
      .from(invoiceItems).innerJoin(invoices, eq(invoiceItems.invoiceId, invoices.id)).innerJoin(distributors, eq(invoices.distributorId, distributors.id))
      .where(and(eq(invoices.storeId, storeId), sql`${invoiceItems.productId} IS NOT NULL`)).groupBy(invoiceItems.productId);
    
    const sold = await db.select({ productId: salesHistory.productId, total: sum(salesHistory.bottlesSold).mapWith(Number), lastDate: sql<string>`MAX(${salesHistory.date})` })
      .from(salesHistory).where(eq(salesHistory.storeId, storeId)).groupBy(salesHistory.productId);
    
    const shrunk = await db.select({ productId: inventoryShrinkage.productId, total: sum(inventoryShrinkage.bottlesLost).mapWith(Number) })
      .from(inventoryShrinkage).where(eq(inventoryShrinkage.storeId, storeId)).groupBy(inventoryShrinkage.productId);

    const prods = await db.select().from(products).where(eq(products.storeId, storeId));
    const soldMap = new Map(sold.map(s => [s.productId, s]));
    const shrunkMap = new Map(shrunk.map(s => [s.productId, s]));
    const prodMap = new Map(prods.map(p => [p.id, p]));
    
    return rec.map(r => {
      const p = prodMap.get(r.productId!);
      if (!p) return null;
      const s = soldMap.get(r.productId!);
      const h = shrunkMap.get(r.productId!);
      const onHand = Math.max(0, r.total - (s?.total || 0) - (h?.total || 0));
      const lastSale = s?.lastDate ? new Date(s.lastDate) : new Date(0);
      return {
        productId: r.productId!, productName: p.canonicalName, brand: p.brand, sizeMl: p.sizeMl, category: p.category,
        bottlesOnHand: onHand, inventoryValue: onHand * Number(r.avgCost || 0), lastDistributor: r.lastDist || "Unknown",
        whenBought: r.lastDate || "N/A", daysSinceLastSale: Math.floor((Date.now() - lastSale.getTime()) / 86400000)
      };
    }).filter(Boolean) as any;
  }
  async getReorderRisks(storeId: number): Promise<ReorderAlert[]> {
    const inv = await this.getCurrentInventory(storeId);
    return inv.map(i => ({ productId: i.productId, productName: i.productName, bottlesOnHand: i.bottlesOnHand, avgDailySales: 0, daysSupply: 999, status: "Safe to reorder" as const }));
  }
  async getPricingIntelligence(storeId: number): Promise<PricingIntelligence[]> {
    const prods = await db.select().from(products).where(eq(products.storeId, storeId));
    return prods.map(p => ({ productId: p.id, productName: p.canonicalName, currentPrice: Number(p.currentPrice || 0), avgCost: 0, margin: 0, suggestedPrice: 0, reason: "N/A" }));
  }
  async getDashboardStats(storeId: number) {
    const inv = await this.getCurrentInventory(storeId);
    const stopOrders = await this.getStopOrderFlags(storeId);
    
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const manualEntries = await this.getManualInventoryEntries(storeId, 30);
    const shrinkageSummary = await this.getShrinkageSummary(storeId, 30);
    
    const highestShrinkage = await db.select({
      productId: inventoryShrinkage.productId,
      productName: products.canonicalName,
      totalLost: sum(inventoryShrinkage.bottlesLost).mapWith(Number)
    })
    .from(inventoryShrinkage)
    .innerJoin(products, eq(inventoryShrinkage.productId, products.id))
    .where(eq(inventoryShrinkage.storeId, storeId))
    .groupBy(inventoryShrinkage.productId, products.canonicalName)
    .orderBy(desc(sql`SUM(${inventoryShrinkage.bottlesLost})`))
    .limit(1);

    return { 
      deadStockValue: inv.reduce((a, b) => a + b.inventoryValue, 0), 
      reorderCount: 0, 
      recentInvoices: 0, 
      totalMargin: 0,
      stopOrderCount: stopOrders.length,
      bottomEfficiency: stopOrders.slice(0, 3),
      manualEntriesCount: manualEntries.length,
      shrinkageLoss: shrinkageSummary.totalValue,
      highestShrinkageProduct: highestShrinkage[0]?.productName || "None"
    };
  }

  async getDistributorSpend(storeId: number): Promise<DistributorSpend[]> {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const results = await db.select({
      distributorId: invoices.distributorId,
      distributorName: distributors.name,
      spend: sum(invoices.totalAmount).mapWith(Number)
    })
    .from(invoices)
    .innerJoin(distributors, eq(invoices.distributorId, distributors.id))
    .where(and(eq(invoices.storeId, storeId), sql`${invoices.invoiceDate} >= ${thirtyDaysAgo.toISOString().split('T')[0]}`))
    .groupBy(invoices.distributorId, distributors.name);

    return results.map(r => ({
      distributorId: r.distributorId,
      distributorName: r.distributorName,
      monthlySpend: r.spend,
      quarterlyChange: 0 // Placeholder
    }));
  }

  async getStopOrderFlags(storeId: number): Promise<StopOrderFlag[]> {
    const inventory = await this.getCurrentInventory(storeId);
    return inventory
      .filter(i => i.bottlesOnHand > 0 && i.daysSinceLastSale > 30)
      .sort((a, b) => b.inventoryValue - a.inventoryValue)
      .slice(0, 5)
      .map(i => ({
        productId: i.productId,
        productName: i.productName,
        reason: "Low cash efficiency - High value, low turn",
        efficiencyScore: 10
      }));
  }

  async getPriceComparison(productId: number): Promise<PriceComparison[]> {
    const items = await db.select({
      distributorId: invoices.distributorId,
      distributorName: distributors.name,
      cost: invoiceItems.costPerBottle
    })
    .from(invoiceItems)
    .innerJoin(invoices, eq(invoiceItems.invoiceId, invoices.id))
    .innerJoin(distributors, eq(invoices.distributorId, distributors.id))
    .where(eq(invoiceItems.productId, productId));

    if (!items.length) return [];
    const minCost = Math.min(...items.map(i => Number(i.cost)));
    return items.map(i => ({
      productId,
      distributorId: i.distributorId,
      distributorName: i.distributorName,
      costPerBottle: Number(i.cost),
      isCheapest: Number(i.cost) === minCost,
      priceDifferencePercent: minCost > 0 ? ((Number(i.cost) - minCost) / minCost) * 100 : 0
    }));
  }

  async getFloorPlans(storeId: number) {
    return db.select().from(floorPlans).where(eq(floorPlans.storeId, storeId));
  }
  async createFloorPlan(plan: any) {
    const [fp] = await db.insert(floorPlans).values(plan).returning();
    return fp;
  }
  async getShrinkage(storeId: number) {
    return db.select().from(inventoryShrinkage).where(eq(inventoryShrinkage.storeId, storeId)).orderBy(desc(inventoryShrinkage.date));
  }
  async createShrinkage(shrinkage: any) {
    const [s] = await db.insert(inventoryShrinkage).values(shrinkage).returning();
    return s;
  }
  async getShrinkageSummary(storeId: number, days: number) {
    const dateLimit = new Date();
    dateLimit.setDate(dateLimit.getDate() - days);
    
    const shrinkageByProduct = await db.select({
      productId: inventoryShrinkage.productId,
      totalLost: sum(inventoryShrinkage.bottlesLost).mapWith(Number),
    })
    .from(inventoryShrinkage)
    .where(and(eq(inventoryShrinkage.storeId, storeId), gte(inventoryShrinkage.date, dateLimit.toISOString().split('T')[0])))
    .groupBy(inventoryShrinkage.productId);

    let totalLost = 0;
    let totalValue = 0;
    
    for (const item of shrinkageByProduct) {
      totalLost += item.totalLost;
      const avgCostRow = await db.select({
        avg: sql<number>`AVG(${invoiceItems.costPerBottle})`
      })
      .from(invoiceItems)
      .where(eq(invoiceItems.productId, item.productId));
      
      const avgCost = Number(avgCostRow[0]?.avg || 0);
      totalValue += item.totalLost * avgCost;
    }
    
    return { totalLost, totalValue: Math.round(totalValue * 100) / 100 };
  }
  async getManualInventoryEntries(storeId: number, days: number) {
    const dateLimit = new Date();
    dateLimit.setDate(dateLimit.getDate() - days);
    return db.select()
      .from(invoices)
      .where(and(
        eq(invoices.storeId, storeId),
        eq(invoices.manualEntry, true),
        gte(invoices.invoiceDate, dateLimit.toISOString().split('T')[0])
      ));
  }
}
export const storage = new DatabaseStorage();
