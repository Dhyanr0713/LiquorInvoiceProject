import { z } from 'zod';
import { 
  insertStoreSchema, 
  insertDistributorSchema, 
  insertProductSchema,
  insertSalesHistorySchema,
  stores, 
  distributors, 
  products, 
  invoices, 
  invoiceItems,
  productAliases,
  salesHistory,
  inventorySnapshots
} from './schema';

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
  unauthorized: z.object({
    message: z.string(),
  }),
};

export const api = {
  stores: {
    list: {
      method: 'GET' as const,
      path: '/api/stores' as const,
      responses: {
        200: z.array(z.custom<typeof stores.$inferSelect>()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/stores' as const,
      input: insertStoreSchema.omit({ ownerId: true }), // ownerId comes from session
      responses: {
        201: z.custom<typeof stores.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
    setActive: { // Virtual endpoint to set session context, or just handled in frontend state
      method: 'POST' as const,
      path: '/api/stores/active' as const,
      input: z.object({ storeId: z.number() }),
      responses: {
        200: z.object({ success: z.boolean() }),
      },
    }
  },
  distributors: {
    list: {
      method: 'GET' as const,
      path: '/api/distributors' as const,
      input: z.object({ storeId: z.coerce.number() }),
      responses: {
        200: z.array(z.custom<typeof distributors.$inferSelect>()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/distributors' as const,
      input: insertDistributorSchema,
      responses: {
        201: z.custom<typeof distributors.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
  },
  invoices: {
    list: {
      method: 'GET' as const,
      path: '/api/invoices' as const,
      input: z.object({ storeId: z.coerce.number() }),
      responses: {
        200: z.array(z.custom<typeof invoices.$inferSelect & { distributorName: string }>()),
      },
    },
    upload: {
      method: 'POST' as const,
      path: '/api/invoices/upload' as const,
      // Input is FormData (file + storeId), not strictly typed here but handled in backend
      responses: {
        201: z.custom<typeof invoices.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/invoices/:id' as const,
      responses: {
        200: z.custom<typeof invoices.$inferSelect & { items: (typeof invoiceItems.$inferSelect & { productName: string | null })[] }>(),
        404: errorSchemas.notFound,
      },
    },
  },
  products: {
    list: {
      method: 'GET' as const,
      path: '/api/products' as const,
      input: z.object({ storeId: z.coerce.number(), search: z.string().optional() }),
      responses: {
        200: z.array(z.custom<typeof products.$inferSelect>()),
      },
    },
    mapAlias: {
      method: 'POST' as const,
      path: '/api/products/map-alias' as const,
      input: z.object({ aliasId: z.number(), productId: z.number() }), // Map existing alias to existing product
      responses: {
        200: z.custom<typeof productAliases.$inferSelect>(),
      },
    },
    createFromAlias: {
       method: 'POST' as const,
       path: '/api/products/create-from-alias' as const,
       input: z.object({ aliasId: z.number(), newProduct: insertProductSchema.omit({storeId: true}) }), // Create new product and map alias
       responses: {
         201: z.custom<typeof products.$inferSelect>(),
       }
    }
  },
  sales: {
    upload: {
        method: 'POST' as const,
        path: '/api/sales/upload' as const,
        // CSV upload
        responses: {
            200: z.object({ processed: z.number() })
        }
    }
  },
  dashboard: {
    stats: {
      method: 'GET' as const,
      path: '/api/dashboard/stats' as const,
      input: z.object({ storeId: z.coerce.number() }),
      responses: {
        200: z.object({
          deadStockValue: z.number(),
          reorderCount: z.number(),
          recentInvoices: z.number(),
          stopOrderCount: z.number().optional(),
          totalMargin: z.number().optional(),
          bottomEfficiency: z.array(z.any()).optional(),
          manualEntriesCount: z.number().optional(),
          shrinkageLoss: z.number().optional(),
          highestShrinkageProduct: z.string().optional(),
          accountsPayableTotal: z.number().optional(),
          unpaidInvoiceCount: z.number().optional(),
          paidThisMonthTotal: z.number().optional(),
          paidThisMonthCount: z.number().optional(),
          invoicesThisMonth: z.number().optional(),
        }),
      },
    },
    deadStock: {
      method: 'GET' as const,
      path: '/api/dashboard/dead-stock' as const,
      input: z.object({ storeId: z.coerce.number(), days: z.coerce.number().default(60) }),
      responses: {
        200: z.array(z.custom<{
            productId: number;
            productName: string;
            bottlesOnHand: number;
            value: number;
            daysSinceSale: number;
            lastDistributor: string;
        }>()),
      },
    },
    reorder: {
      method: 'GET' as const,
      path: '/api/dashboard/reorder' as const,
      input: z.object({ storeId: z.coerce.number() }),
      responses: {
        200: z.array(z.custom<{
            productId: number;
            productName: string;
            bottlesOnHand: number;
            avgDailySales: number;
            daysSupply: number;
            status: "Safe to reorder" | "Hold off" | "Stockout risk";
        }>()),
      },
    },
    pricing: {
      method: 'GET' as const,
      path: '/api/dashboard/pricing' as const,
      input: z.object({ storeId: z.coerce.number() }),
      responses: {
        200: z.array(z.custom<{
          productId: number;
          productName: string;
          currentPrice: number;
          avgCost: number;
          margin: number;
          suggestedPrice: number;
          reason: string;
        }>()),
      },
    },
  },
  chat: {
    ask: {
      method: 'POST' as const,
      path: '/api/chat/ask' as const,
      input: z.object({ 
        storeId: z.number(),
        message: z.string(),
        history: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string() })).optional()
      }),
      responses: {
        200: z.object({
            response: z.string(),
        }),
      }
    }
  }
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
