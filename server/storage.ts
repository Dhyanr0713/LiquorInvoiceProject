import { db } from "./db";
import { 
  stores, distributors, products, productAliases, invoices, invoiceItems, salesHistory, inventorySnapshots,
  floorPlans, inventoryShrinkage, sales, invoiceAudit,
  type Store, type Product, type Invoice, type InvoiceItem, type Distributor, type InventorySnapshot, type SalesHistory, type ProductAlias,
  type FloorPlan, type InventoryShrinkage as Shrinkage, type Sale, type InvoiceAuditEntry,
  type DeadStockReport, type ReorderAlert, type PricingIntelligence, type CurrentInventoryItem,
  type DistributorSpend, type StopOrderFlag, type PriceComparison, type SalesSummary, type TopProduct,
  type InsertStore, type InsertProduct, type InsertInvoice, type InsertInvoiceItem, type InsertDistributor, type InsertSalesHistory
} from "@shared/schema";
import { eq, desc, and, sql, sum, lt, gte, asc, count } from "drizzle-orm";

export interface IStorage {
  getStores(ownerId: string): Promise<Store[]>;
  createStore(store: any): Promise<Store>;
  getDistributors(storeId: number): Promise<Distributor[]>;
  createDistributor(distributor: any): Promise<Distributor>;
  updateDistributor(id: number, data: any): Promise<Distributor>;
  getDistributorDetail(id: number, storeId: number): Promise<any>;
  getProducts(storeId: number, search?: string): Promise<Product[]>;
  createProduct(product: any): Promise<Product>;
  getAliasByRawName(distributorId: number, rawName: string): Promise<ProductAlias | undefined>;
  createAlias(alias: any): Promise<ProductAlias>;
  createInvoice(invoice: any, items: any[]): Promise<Invoice>;
  getInvoices(storeId: number): Promise<any[]>;
  getInvoiceDetail(id: number): Promise<any>;
  deleteInvoice(id: number): Promise<void>;
  updateInvoiceItem(itemId: number, data: any): Promise<any>;
  updateInvoice(id: number, data: any): Promise<Invoice>;
  markInvoicePaid(id: number, paymentDate: string, paymentMethod: string): Promise<Invoice>;
  getAccountsPayable(storeId: number): Promise<{ total: number; count: number }>;
  getDeadStock(storeId: number, days: number): Promise<DeadStockReport[]>;
  getReorderRisks(storeId: number): Promise<ReorderAlert[]>;
  getPricingIntelligence(storeId: number): Promise<PricingIntelligence[]>;
  getDashboardStats(storeId: number): Promise<any>;
  getCurrentInventory(storeId: number): Promise<CurrentInventoryItem[]>;
  getDistributorSpend(storeId: number): Promise<DistributorSpend[]>;
  getStopOrderFlags(storeId: number): Promise<StopOrderFlag[]>;
  getPriceComparison(productId: number): Promise<PriceComparison[]>;
  
  // Floor Plans & Shrinkage
  getFloorPlans(storeId: number): Promise<FloorPlan[]>;
  createFloorPlan(plan: any): Promise<FloorPlan>;
  getShrinkage(storeId: number): Promise<Shrinkage[]>;
  createShrinkage(shrinkage: any): Promise<Shrinkage>;
  getShrinkageSummary(storeId: number, days: number): Promise<any>;
  getManualInventoryEntries(storeId: number, days: number): Promise<any[]>;
  
  // Sales
  createSale(saleData: any): Promise<Sale>;
  getSales(storeId: number, filters?: any): Promise<Sale[]>;
  getSalesSummary(storeId: number, filters?: any): Promise<SalesSummary>;
  getSalesTopProducts(storeId: number, sortBy: string, limit: number): Promise<TopProduct[]>;
  getSalesMarginProducts(storeId: number, type: "low" | "high"): Promise<TopProduct[]>;
  getSalesTimeSeries(storeId: number, groupBy: string, filters?: any): Promise<any[]>;

  // Audit
  logAudit(entry: { invoiceId: number; storeId: number; action: string; details?: string; userId?: string }): Promise<void>;
  getAuditLog(invoiceId: number): Promise<InvoiceAuditEntry[]>;

  // Payment chain
  checkReversalSafety(invoiceId: number, storeId: number): Promise<{ safe: boolean; warnings: string[] }>;
}

export class DatabaseStorage implements IStorage {
  async getStores(ownerId: string) { return db.select().from(stores).where(eq(stores.ownerId, ownerId)); }
  async createStore(store: any) { const [s] = await db.insert(stores).values(store).returning(); return s; }
  async getDistributors(storeId: number) { return db.select().from(distributors).where(eq(distributors.storeId, storeId)); }
  async createDistributor(distributor: any) { const [d] = await db.insert(distributors).values(distributor).returning(); return d; }
  async updateDistributor(id: number, data: any) {
    const [d] = await db.update(distributors).set(data).where(eq(distributors.id, id)).returning();
    return d;
  }
  async getDistributorDetail(id: number, storeId: number) {
    const [dist] = await db.select().from(distributors).where(and(eq(distributors.id, id), eq(distributors.storeId, storeId)));
    if (!dist) return null;
    const [balance] = await db.select({
      total: sql<number>`COALESCE(SUM(${invoices.totalAmount}::numeric), 0)`,
      count: sql<number>`COUNT(*)`,
    }).from(invoices).where(and(eq(invoices.distributorId, id), eq(invoices.storeId, storeId), sql`${invoices.paymentStatus} = 'unpaid'`));
    return { ...dist, outstandingBalance: Math.round(Number(balance.total) * 100) / 100, unpaidInvoiceCount: Number(balance.count) };
  }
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
  async getInvoiceDetail(id: number) {
    const [inv] = await db.select({
      invoice: invoices,
      distributorName: distributors.name,
    }).from(invoices)
      .innerJoin(distributors, eq(invoices.distributorId, distributors.id))
      .where(eq(invoices.id, id));
    if (!inv) return null;
    const items = await db.select({
      item: invoiceItems,
      productName: products.canonicalName,
    }).from(invoiceItems)
      .leftJoin(products, eq(invoiceItems.productId, products.id))
      .where(eq(invoiceItems.invoiceId, id));
    return {
      ...inv.invoice,
      distributorName: inv.distributorName,
      items: items.map(i => ({ ...i.item, productName: i.productName })),
    };
  }
  async getInvoiceFile(id: number) {
    const [inv] = await db.select({
      fileData: invoices.fileData,
      fileMimeType: invoices.fileMimeType,
      fileName: invoices.fileName,
    }).from(invoices).where(eq(invoices.id, id));
    return inv;
  }
  async deleteInvoice(id: number) {
    await db.delete(invoiceItems).where(eq(invoiceItems.invoiceId, id));
    await db.delete(invoices).where(eq(invoices.id, id));
  }
  async updateInvoiceItem(itemId: number, data: any) {
    const [updated] = await db.update(invoiceItems).set(data).where(eq(invoiceItems.id, itemId)).returning();
    return updated;
  }
  async updateInvoice(id: number, data: any) {
    const [updated] = await db.update(invoices).set(data).where(eq(invoices.id, id)).returning();
    return updated;
  }
  async markInvoicePaid(id: number, paymentDate: string, paymentMethod: string) {
    const [updated] = await db.update(invoices).set({
      paymentStatus: "paid",
      paymentDate,
      paymentMethod,
    }).where(eq(invoices.id, id)).returning();
    return updated;
  }
  async getAccountsPayable(storeId: number) {
    const [result] = await db.select({
      total: sql<number>`COALESCE(SUM(${invoices.totalAmount}::numeric), 0)`,
      count: sql<number>`COUNT(*)`,
    }).from(invoices).where(and(eq(invoices.storeId, storeId), sql`${invoices.paymentStatus} = 'unpaid'`));
    return { total: Math.round(Number(result.total) * 100) / 100, count: Number(result.count) };
  }
  async getDeadStock(storeId: number, days: number = 60): Promise<DeadStockReport[]> {
    const inv = await this.getCurrentInventory(storeId);
    return inv.filter(i => {
      if (i.daysSinceLastSale > 90) return true;
      if (i.bottlesOnHand > 0 && i.daysSinceLastSale > 60) return true;
      return false;
    }).map(i => ({
      productId: i.productId, productName: i.productName, bottlesOnHand: i.bottlesOnHand,
      value: i.inventoryValue, daysSinceSale: i.daysSinceLastSale, lastDistributor: i.lastDistributor,
      suggestedMarkdown: i.daysSinceLastSale > 120 ? 30 : i.daysSinceLastSale > 90 ? 25 : 15
    }));
  }
  async getCurrentInventory(storeId: number): Promise<CurrentInventoryItem[]> {
    const rec = await db.select({ productId: invoiceItems.productId, total: sum(invoiceItems.totalBottles).mapWith(Number), lastDate: sql<string>`MAX(${invoices.invoiceDate})`, lastDist: sql<string>`MAX(${distributors.name})`, avgCost: sql<number>`AVG(${invoiceItems.costPerBottle})` })
      .from(invoiceItems).innerJoin(invoices, eq(invoiceItems.invoiceId, invoices.id)).innerJoin(distributors, eq(invoices.distributorId, distributors.id))
      .where(and(eq(invoices.storeId, storeId), sql`${invoiceItems.productId} IS NOT NULL`, sql`${invoices.paymentStatus} = 'paid'`)).groupBy(invoiceItems.productId);
    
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

    const accountsPayable = await this.getAccountsPayable(storeId);

    const now = new Date();
    const firstOfMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    
    const [paidThisMonth] = await db.select({
      total: sql<number>`COALESCE(SUM(${invoices.totalAmount}::numeric), 0)`,
      count: sql<number>`COUNT(*)`,
    }).from(invoices).where(and(
      eq(invoices.storeId, storeId),
      sql`${invoices.paymentStatus} = 'paid'`,
      gte(invoices.paymentDate, firstOfMonth)
    ));

    const [invoicesThisMonth] = await db.select({
      count: sql<number>`COUNT(*)`,
    }).from(invoices).where(and(
      eq(invoices.storeId, storeId),
      gte(invoices.invoiceDate, firstOfMonth)
    ));

    return { 
      deadStockValue: inv.reduce((a, b) => a + b.inventoryValue, 0), 
      reorderCount: 0, 
      recentInvoices: Number(invoicesThisMonth.count), 
      totalMargin: 0,
      stopOrderCount: stopOrders.length,
      bottomEfficiency: stopOrders.slice(0, 3),
      manualEntriesCount: manualEntries.length,
      shrinkageLoss: shrinkageSummary.totalValue,
      highestShrinkageProduct: highestShrinkage[0]?.productName || "None",
      accountsPayableTotal: accountsPayable.total,
      unpaidInvoiceCount: accountsPayable.count,
      paidThisMonthTotal: Math.round(Number(paidThisMonth.total) * 100) / 100,
      paidThisMonthCount: Number(paidThisMonth.count),
      invoicesThisMonth: Number(invoicesThisMonth.count),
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

  async createSale(saleData: any): Promise<Sale> {
    const { storeId, productId, quantitySold, salePrice, saleDate, paymentMethod, customerId, invoiceNumber, notes } = saleData;
    
    const [product] = await db.select().from(products).where(eq(products.id, productId));
    if (!product) throw new Error("Product not found");
    
    const inventory = await this.getCurrentInventory(storeId);
    const productInv = inventory.find(i => i.productId === productId);
    const currentStock = productInv?.bottlesOnHand || 0;
    if (currentStock < quantitySold) {
      throw new Error(`Insufficient stock. Available: ${currentStock}, Requested: ${quantitySold}`);
    }
    
    const avgCostRows = await db.select({ avg: sql<number>`AVG(${invoiceItems.costPerBottle})` })
      .from(invoiceItems).where(eq(invoiceItems.productId, productId));
    const costPrice = Number(avgCostRows[0]?.avg || 0);
    
    const totalRevenue = quantitySold * Number(salePrice);
    const totalCost = quantitySold * costPrice;
    const grossProfit = totalRevenue - totalCost;
    const profitMarginPercent = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;
    
    const [sale] = await db.insert(sales).values({
      storeId,
      productId,
      productName: product.canonicalName,
      customerId: customerId || null,
      quantitySold,
      costPrice: String(Math.round(costPrice * 100) / 100),
      salePrice: String(salePrice),
      totalRevenue: String(Math.round(totalRevenue * 100) / 100),
      totalCost: String(Math.round(totalCost * 100) / 100),
      grossProfit: String(Math.round(grossProfit * 100) / 100),
      profitMarginPercent: String(Math.round(profitMarginPercent * 100) / 100),
      saleDate,
      paymentMethod,
      invoiceNumber: invoiceNumber || null,
      notes: notes || null,
    }).returning();
    
    const dateStr = saleDate;
    const existing = await db.select().from(salesHistory)
      .where(and(eq(salesHistory.storeId, storeId), eq(salesHistory.productId, productId), eq(salesHistory.date, dateStr)));
    
    if (existing.length > 0) {
      await db.update(salesHistory)
        .set({ bottlesSold: existing[0].bottlesSold + quantitySold })
        .where(eq(salesHistory.id, existing[0].id));
    } else {
      await db.insert(salesHistory).values({ storeId, productId, date: dateStr, bottlesSold: quantitySold });
    }
    
    return sale;
  }

  async getSales(storeId: number, filters?: any): Promise<Sale[]> {
    const conditions = [eq(sales.storeId, storeId)];
    
    if (filters?.startDate) conditions.push(gte(sales.saleDate, filters.startDate));
    if (filters?.endDate) conditions.push(sql`${sales.saleDate} <= ${filters.endDate}`);
    if (filters?.productId) conditions.push(eq(sales.productId, Number(filters.productId)));
    if (filters?.paymentMethod) conditions.push(eq(sales.paymentMethod, filters.paymentMethod));
    if (filters?.customerId) conditions.push(eq(sales.customerId, filters.customerId));
    if (filters?.search) conditions.push(sql`${sales.productName} ILIKE ${'%' + filters.search + '%'}`);
    
    return db.select().from(sales)
      .where(and(...conditions))
      .orderBy(desc(sales.saleDate), desc(sales.id));
  }

  async getSalesSummary(storeId: number, filters?: any): Promise<SalesSummary> {
    const conditions = [eq(sales.storeId, storeId)];
    if (filters?.startDate) conditions.push(gte(sales.saleDate, filters.startDate));
    if (filters?.endDate) conditions.push(sql`${sales.saleDate} <= ${filters.endDate}`);
    if (filters?.productId) conditions.push(eq(sales.productId, Number(filters.productId)));
    if (filters?.paymentMethod) conditions.push(eq(sales.paymentMethod, filters.paymentMethod));
    if (filters?.customerId) conditions.push(eq(sales.customerId, filters.customerId));
    
    const [result] = await db.select({
      totalRevenue: sql<number>`COALESCE(SUM(${sales.totalRevenue}::numeric), 0)`,
      totalCost: sql<number>`COALESCE(SUM(${sales.totalCost}::numeric), 0)`,
      totalGrossProfit: sql<number>`COALESCE(SUM(${sales.grossProfit}::numeric), 0)`,
      avgMarginPercent: sql<number>`COALESCE(AVG(${sales.profitMarginPercent}::numeric), 0)`,
      totalUnitsSold: sql<number>`COALESCE(SUM(${sales.quantitySold}), 0)`,
    })
    .from(sales)
    .where(and(...conditions));
    
    return {
      totalRevenue: Math.round(Number(result.totalRevenue) * 100) / 100,
      totalCost: Math.round(Number(result.totalCost) * 100) / 100,
      totalGrossProfit: Math.round(Number(result.totalGrossProfit) * 100) / 100,
      avgMarginPercent: Math.round(Number(result.avgMarginPercent) * 100) / 100,
      totalUnitsSold: Number(result.totalUnitsSold),
    };
  }

  async getSalesTopProducts(storeId: number, sortBy: string = "quantity", limit: number = 10): Promise<TopProduct[]> {
    const results = await db.select({
      productId: sales.productId,
      productName: sales.productName,
      totalQuantity: sql<number>`SUM(${sales.quantitySold})`,
      totalRevenue: sql<number>`SUM(${sales.totalRevenue}::numeric)`,
      totalProfit: sql<number>`SUM(${sales.grossProfit}::numeric)`,
      marginPercent: sql<number>`AVG(${sales.profitMarginPercent}::numeric)`,
    })
    .from(sales)
    .where(eq(sales.storeId, storeId))
    .groupBy(sales.productId, sales.productName)
    .orderBy(sortBy === "profit" ? desc(sql`SUM(${sales.grossProfit}::numeric)`) : desc(sql`SUM(${sales.quantitySold})`))
    .limit(limit);

    const purchased = await db.select({
      productId: invoiceItems.productId,
      totalPurchased: sql<number>`SUM(${invoiceItems.totalBottles})`
    })
    .from(invoiceItems)
    .innerJoin(invoices, eq(invoiceItems.invoiceId, invoices.id))
    .where(and(eq(invoices.storeId, storeId), sql`${invoiceItems.productId} IS NOT NULL`))
    .groupBy(invoiceItems.productId);
    
    const purchasedMap = new Map(purchased.map(p => [p.productId, Number(p.totalPurchased)]));

    return results.map(r => ({
      productId: r.productId,
      productName: r.productName,
      totalQuantity: Number(r.totalQuantity),
      totalRevenue: Math.round(Number(r.totalRevenue) * 100) / 100,
      totalProfit: Math.round(Number(r.totalProfit) * 100) / 100,
      marginPercent: Math.round(Number(r.marginPercent) * 100) / 100,
      sellThroughRate: purchasedMap.get(r.productId) ? Math.round((Number(r.totalQuantity) / purchasedMap.get(r.productId)!) * 10000) / 100 : 0,
    }));
  }

  async getSalesMarginProducts(storeId: number, type: "low" | "high"): Promise<TopProduct[]> {
    const threshold = type === "low" ? 15 : 40;
    const comparison = type === "low" ? sql`AVG(${sales.profitMarginPercent}::numeric) < ${threshold}` : sql`AVG(${sales.profitMarginPercent}::numeric) > ${threshold}`;
    
    const results = await db.select({
      productId: sales.productId,
      productName: sales.productName,
      totalQuantity: sql<number>`SUM(${sales.quantitySold})`,
      totalRevenue: sql<number>`SUM(${sales.totalRevenue}::numeric)`,
      totalProfit: sql<number>`SUM(${sales.grossProfit}::numeric)`,
      marginPercent: sql<number>`AVG(${sales.profitMarginPercent}::numeric)`,
    })
    .from(sales)
    .where(eq(sales.storeId, storeId))
    .groupBy(sales.productId, sales.productName)
    .having(comparison)
    .orderBy(type === "low" ? asc(sql`AVG(${sales.profitMarginPercent}::numeric)`) : desc(sql`AVG(${sales.profitMarginPercent}::numeric)`));

    return results.map(r => ({
      productId: r.productId,
      productName: r.productName,
      totalQuantity: Number(r.totalQuantity),
      totalRevenue: Math.round(Number(r.totalRevenue) * 100) / 100,
      totalProfit: Math.round(Number(r.totalProfit) * 100) / 100,
      marginPercent: Math.round(Number(r.marginPercent) * 100) / 100,
      sellThroughRate: 0,
    }));
  }

  async getSalesTimeSeries(storeId: number, groupBy: string = "daily", filters?: any): Promise<any[]> {
    const conditions = [eq(sales.storeId, storeId)];
    if (filters?.startDate) conditions.push(gte(sales.saleDate, filters.startDate));
    if (filters?.endDate) conditions.push(sql`${sales.saleDate} <= ${filters.endDate}`);

    let dateExpr;
    if (groupBy === "weekly") {
      dateExpr = sql`DATE_TRUNC('week', ${sales.saleDate}::timestamp)::date`;
    } else if (groupBy === "monthly") {
      dateExpr = sql`DATE_TRUNC('month', ${sales.saleDate}::timestamp)::date`;
    } else {
      dateExpr = sales.saleDate;
    }

    const results = await db.select({
      period: dateExpr,
      revenue: sql<number>`SUM(${sales.totalRevenue}::numeric)`,
      cost: sql<number>`SUM(${sales.totalCost}::numeric)`,
      profit: sql<number>`SUM(${sales.grossProfit}::numeric)`,
      units: sql<number>`SUM(${sales.quantitySold})`,
    })
    .from(sales)
    .where(and(...conditions))
    .groupBy(dateExpr)
    .orderBy(asc(dateExpr));

    return results.map(r => ({
      period: r.period,
      revenue: Math.round(Number(r.revenue) * 100) / 100,
      cost: Math.round(Number(r.cost) * 100) / 100,
      profit: Math.round(Number(r.profit) * 100) / 100,
      units: Number(r.units),
    }));
  }

  async logAudit(entry: { invoiceId: number; storeId: number; action: string; details?: string; userId?: string }): Promise<void> {
    await db.insert(invoiceAudit).values(entry);
  }

  async getAuditLog(invoiceId: number): Promise<InvoiceAuditEntry[]> {
    return db.select().from(invoiceAudit).where(eq(invoiceAudit.invoiceId, invoiceId)).orderBy(desc(invoiceAudit.createdAt));
  }

  async checkReversalSafety(invoiceId: number, storeId: number): Promise<{ safe: boolean; warnings: string[] }> {
    const items = await db.select().from(invoiceItems).where(eq(invoiceItems.invoiceId, invoiceId));
    const warnings: string[] = [];
    for (const item of items) {
      if (!item.productId) continue;
      const inventory = await this.getCurrentInventory(storeId);
      const prodInv = inventory.find(i => i.productId === item.productId);
      const currentOnHand = prodInv?.bottlesOnHand || 0;
      if (currentOnHand < item.totalBottles) {
        const prod = await db.select().from(products).where(eq(products.id, item.productId!));
        const prodName = prod[0]?.canonicalName || item.rawLine || "Unknown";
        warnings.push(`${prodName}: only ${currentOnHand} on hand but ${item.totalBottles} would be removed. Some inventory from this invoice may have been sold.`);
      }
    }
    return { safe: warnings.length === 0, warnings };
  }
}
export const storage = new DatabaseStorage();
