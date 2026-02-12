import { pgTable, text, serial, integer, boolean, timestamp, date, numeric, varchar } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { users } from "./models/auth";

export * from "./models/auth";
export * from "./models/chat";

// === STORES ===
export const stores = pgTable("stores", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  ownerId: varchar("owner_id").notNull().references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

export const storesRelations = relations(stores, ({ one, many }) => ({
  owner: one(users, {
    fields: [stores.ownerId],
    references: [users.id],
  }),
  distributors: many(distributors),
  products: many(products),
  invoices: many(invoices),
}));

// === DISTRIBUTORS ===
export const distributors = pgTable("distributors", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  storeId: integer("store_id").notNull().references(() => stores.id),
  reliabilityScore: numeric("reliability_score").default("100"),
  contactInfo: text("contact_info"),
  contactPerson: text("contact_person"),
  phone: text("phone"),
  email: text("email"),
  address: text("address"),
  paymentTerms: text("payment_terms"),
});

export const distributorsRelations = relations(distributors, ({ one, many }) => ({
  store: one(stores, {
    fields: [distributors.storeId],
    references: [stores.id],
  }),
  invoices: many(invoices),
  productAliases: many(productAliases),
}));

// === PRODUCTS (Canonical SKU scoped to store) ===
export const products = pgTable("products", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id").notNull().references(() => stores.id),
  canonicalName: text("canonical_name").notNull(),
  brand: text("brand").notNull(),
  sizeMl: integer("size_ml").notNull(),
  currentPrice: numeric("current_price"), // Retail price
  isAgeRestricted: boolean("is_age_restricted").default(true),
  category: text("category"), // wine, spirits, beer, etc.
  taxRate: numeric("tax_rate").default("0"),
  depositAmount: numeric("deposit_amount").default("0"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const productsRelations = relations(products, ({ one, many }) => ({
  store: one(stores, {
    fields: [products.storeId],
    references: [stores.id],
  }),
  aliases: many(productAliases),
  inventorySnapshots: many(inventorySnapshots),
  salesHistory: many(salesHistory),
  invoiceItems: many(invoiceItems),
}));

// === PRODUCT ALIASES ===
export const productAliases = pgTable("product_aliases", {
  id: serial("id").primaryKey(),
  rawName: text("raw_name").notNull(),
  distributorId: integer("distributor_id").notNull().references(() => distributors.id),
  productId: integer("product_id").references(() => products.id), // Nullable if needs review
  isReviewed: boolean("is_reviewed").default(false),
});

export const productAliasesRelations = relations(productAliases, ({ one }) => ({
  distributor: one(distributors, {
    fields: [productAliases.distributorId],
    references: [distributors.id],
  }),
  product: one(products, {
    fields: [productAliases.productId],
    references: [products.id],
  }),
}));

// === INVOICES ===
export const invoices = pgTable("invoices", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id").notNull().references(() => stores.id),
  distributorId: integer("distributor_id").notNull().references(() => distributors.id),
  invoiceDate: date("invoice_date").notNull(),
  totalAmount: numeric("total_amount").notNull(),
  rawOcrText: text("raw_ocr_text"),
  processingStatus: text("processing_status").default("pending"),
  manualEntry: boolean("manual_entry").default(false),
  notes: text("notes"),
  fileData: text("file_data"),
  fileMimeType: text("file_mime_type"),
  fileName: text("file_name"),
  paymentStatus: text("payment_status").default("unpaid"),
  paymentDate: date("payment_date"),
  paymentMethod: text("payment_method"),
  invoiceNumber: text("invoice_number"),
  dueDate: date("due_date"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const invoicesRelations = relations(invoices, ({ one, many }) => ({
  store: one(stores, {
    fields: [invoices.storeId],
    references: [stores.id],
  }),
  distributor: one(distributors, {
    fields: [invoices.distributorId],
    references: [distributors.id],
  }),
  items: many(invoiceItems),
}));

// === INVOICE ITEMS ===
export const invoiceItems = pgTable("invoice_items", {
  id: serial("id").primaryKey(),
  invoiceId: integer("invoice_id").notNull().references(() => invoices.id),
  productId: integer("product_id").references(() => products.id),
  rawLine: text("raw_line"),
  sku: text("sku"),
  bottleSize: text("bottle_size"),
  cases: integer("cases").notNull(),
  bottlesPerCase: integer("bottles_per_case").notNull(),
  totalBottles: integer("total_bottles").notNull(),
  costPerCase: numeric("cost_per_case").notNull(),
  costPerBottle: numeric("cost_per_bottle").notNull(),
  isDiscrepancy: boolean("is_discrepancy").default(false),
  discrepancyNote: text("discrepancy_note"),
});

export const invoiceItemsRelations = relations(invoiceItems, ({ one }) => ({
  invoice: one(invoices, {
    fields: [invoiceItems.invoiceId],
    references: [invoices.id],
  }),
  product: one(products, {
    fields: [invoiceItems.productId],
    references: [products.id],
  }),
}));

// === SALES (individual transactions) ===
export const sales = pgTable("sales", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id").notNull().references(() => stores.id),
  productId: integer("product_id").notNull().references(() => products.id),
  productName: text("product_name").notNull(),
  customerId: text("customer_id"),
  quantitySold: integer("quantity_sold").notNull(),
  costPrice: numeric("cost_price").notNull(),
  salePrice: numeric("sale_price").notNull(),
  totalRevenue: numeric("total_revenue").notNull(),
  totalCost: numeric("total_cost").notNull(),
  grossProfit: numeric("gross_profit").notNull(),
  profitMarginPercent: numeric("profit_margin_percent").notNull(),
  saleDate: date("sale_date").notNull(),
  paymentMethod: text("payment_method").notNull(), // Cash, Card, Online, Other
  invoiceNumber: text("invoice_number"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const salesRelations = relations(sales, ({ one }) => ({
  store: one(stores, { fields: [sales.storeId], references: [stores.id] }),
  product: one(products, { fields: [sales.productId], references: [products.id] }),
}));

// === SALES HISTORY (aggregated daily, used by inventory calculations) ===
export const salesHistory = pgTable("sales_history", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id").notNull().references(() => stores.id),
  productId: integer("product_id").notNull().references(() => products.id),
  date: date("date").notNull(),
  bottlesSold: integer("bottles_sold").notNull(),
});

// === INVENTORY SNAPSHOTS ===
export const inventorySnapshots = pgTable("inventory_snapshots", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id").notNull().references(() => stores.id),
  productId: integer("product_id").notNull().references(() => products.id),
  date: date("date").notNull(),
  bottlesOnHand: integer("bottles_on_hand").notNull(),
  inventoryValue: numeric("inventory_value").notNull(),
  avgCostPerBottle: numeric("avg_cost_per_bottle").notNull(),
});

// === FLOOR PLANS ===
export const floorPlans = pgTable("floor_plans", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id").notNull().references(() => stores.id),
  name: text("name").notNull(),
  fileUrl: text("file_url").notNull(),
  mimeType: text("mime_type").notNull(),
  zones: text("zones").array(), // Optional text-based zone labels
  createdAt: timestamp("created_at").defaultNow(),
});

export const floorPlansRelations = relations(floorPlans, ({ one }) => ({
  store: one(stores, {
    fields: [floorPlans.storeId],
    references: [stores.id],
  }),
}));

// === INVENTORY SHRINKAGE ===
export const inventoryShrinkage = pgTable("inventory_shrinkage", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id").notNull().references(() => stores.id),
  productId: integer("product_id").notNull().references(() => products.id),
  bottlesLost: integer("bottles_lost").notNull(),
  reason: text("reason").notNull(), // spill, breakage, theft, adjustment
  date: date("date").notNull(),
  floorPlanZone: text("floor_plan_zone"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const inventoryShrinkageRelations = relations(inventoryShrinkage, ({ one }) => ({
  store: one(stores, {
    fields: [inventoryShrinkage.storeId],
    references: [stores.id],
  }),
  product: one(products, {
    fields: [inventoryShrinkage.productId],
    references: [products.id],
  }),
}));

// === INVOICE AUDIT LOG ===
export const invoiceAudit = pgTable("invoice_audit", {
  id: serial("id").primaryKey(),
  invoiceId: integer("invoice_id").notNull(),
  storeId: integer("store_id").notNull(),
  action: text("action").notNull(),
  details: text("details"),
  userId: varchar("user_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

// === SCHEMAS ===
export const insertStoreSchema = createInsertSchema(stores).omit({ id: true, createdAt: true });
export const insertDistributorSchema = createInsertSchema(distributors).omit({ id: true });
export const insertProductSchema = createInsertSchema(products).omit({ id: true, createdAt: true });
export const insertInvoiceSchema = createInsertSchema(invoices).omit({ id: true, createdAt: true, processingStatus: true });
export const insertSaleSchema = createInsertSchema(sales).omit({ id: true, createdAt: true, productName: true, totalRevenue: true, totalCost: true, grossProfit: true, profitMarginPercent: true, costPrice: true });
export const insertSalesHistorySchema = createInsertSchema(salesHistory).omit({ id: true });
export const insertFloorPlanSchema = createInsertSchema(floorPlans).omit({ id: true, createdAt: true });
export const insertShrinkageSchema = createInsertSchema(inventoryShrinkage).omit({ id: true, createdAt: true });

// === TYPES ===
export type Store = typeof stores.$inferSelect;
export type InsertStore = typeof stores.$inferInsert;
export type Product = typeof products.$inferSelect;
export type InsertProduct = typeof products.$inferInsert;
export type Invoice = typeof invoices.$inferSelect;
export type InsertInvoice = typeof invoices.$inferInsert;
export type InvoiceItem = typeof invoiceItems.$inferSelect;
export type InsertInvoiceItem = typeof invoiceItems.$inferInsert;
export type Distributor = typeof distributors.$inferSelect;
export type InsertDistributor = typeof distributors.$inferInsert;
export type InventorySnapshot = typeof inventorySnapshots.$inferSelect;
export type Sale = typeof sales.$inferSelect;
export type InsertSale = z.infer<typeof insertSaleSchema>;
export type SalesHistory = typeof salesHistory.$inferSelect;
export type InsertSalesHistory = typeof salesHistory.$inferInsert;
export type ProductAlias = typeof productAliases.$inferSelect;
export type FloorPlan = typeof floorPlans.$inferSelect;
export type InsertFloorPlan = typeof floorPlans.$inferInsert;
export type InventoryShrinkage = typeof inventoryShrinkage.$inferSelect;
export type InsertInventoryShrinkage = typeof inventoryShrinkage.$inferInsert;
export type InvoiceAuditEntry = typeof invoiceAudit.$inferSelect;

// Special Types
export type DeadStockReport = {
  productId: number;
  productName: string;
  bottlesOnHand: number;
  value: number;
  daysSinceSale: number;
  lastDistributor: string;
  suggestedMarkdown: number;
};

export type PricingIntelligence = {
  productId: number;
  productName: string;
  currentPrice: number;
  avgCost: number;
  margin: number;
  suggestedPrice: number;
  reason: string;
};

export type ReorderAlert = {
  productId: number;
  productName: string;
  bottlesOnHand: number;
  avgDailySales: number;
  daysSupply: number;
  status: "Safe to reorder" | "Hold off" | "Stockout risk";
};

export type CurrentInventoryItem = {
  productId: number;
  productName: string;
  brand: string;
  sizeMl: number;
  category: string | null;
  bottlesOnHand: number;
  inventoryValue: number;
  lastDistributor: string;
  whenBought: string;
  daysSinceLastSale: number;
};

export type DistributorSpend = {
  distributorId: number;
  distributorName: string;
  monthlySpend: number;
  quarterlyChange: number;
};

export type StopOrderFlag = {
  productId: number;
  productName: string;
  reason: string;
  efficiencyScore: number;
};

export type PriceComparison = {
  productId: number;
  distributorId: number;
  distributorName: string;
  costPerBottle: number;
  isCheapest: boolean;
  priceDifferencePercent: number;
};

export type SalesSummary = {
  totalRevenue: number;
  totalCost: number;
  totalGrossProfit: number;
  avgMarginPercent: number;
  totalUnitsSold: number;
};

export type TopProduct = {
  productId: number;
  productName: string;
  totalQuantity: number;
  totalRevenue: number;
  totalProfit: number;
  marginPercent: number;
  sellThroughRate: number;
};
