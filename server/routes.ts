import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { z } from "zod";
import { setupAuth, registerAuthRoutes, isAuthenticated } from "./replit_integrations/auth";
import { openai } from "./replit_integrations/audio/client";
import multer from "multer";

const upload = multer({ limits: { fileSize: 10 * 1024 * 1024 } });

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  await setupAuth(app);
  registerAuthRoutes(app);

  app.get("/api/stores", isAuthenticated, async (req: any, res) => {
    const userId = req.user.claims.sub;
    const stores = await storage.getStores(userId);
    res.json(stores);
  });

  app.post("/api/stores", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const store = await storage.createStore({ ...req.body, ownerId: userId });
      res.status(201).json(store);
    } catch (err) {
      res.status(400).json({ message: "Failed to create store" });
    }
  });

  app.post("/api/invoices/upload", isAuthenticated, upload.single('file'), async (req: any, res) => {
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });
    const storeId = Number(req.body.storeId);
    const imageBase64 = req.file.buffer.toString('base64');
    
    try {
        const response = await (openai as any).chat.completions.create({
            model: "gpt-5.2",
            messages: [
                { role: "system", content: "Extract invoice data. JSON structure: {distributor_name, invoice_date, total_amount, items: [{product_name, brand, size_ml, cases, bottles_per_case, cost_per_case, cost_per_bottle}]}" },
                { role: "user", content: [{ type: "image_url", image_url: { url: `data:${req.file.mimetype};base64,${imageBase64}` } }] }
            ],
            response_format: { type: "json_object" }
        });

        const data = JSON.parse(response.choices[0]?.message?.content || "{}");
        let distributor = (await storage.getDistributors(storeId)).find(d => d.name === data.distributor_name);
        if (!distributor) {
            distributor = await storage.createDistributor({ name: data.distributor_name || "Unknown", storeId });
        }
        
        const invoiceItemsToAdd = data.items.map((item: any) => ({
            productId: null,
            rawLine: item.product_name,
            cases: item.cases || 0,
            bottlesPerCase: item.bottles_per_case || 1,
            totalBottles: (item.cases || 0) * (item.bottles_per_case || 1),
            costPerCase: item.cost_per_case || 0,
            costPerBottle: item.cost_per_bottle || 0
        }));

        const invoice = await storage.createInvoice({
            storeId,
            distributorId: distributor.id,
            invoiceDate: data.invoice_date || new Date().toISOString().split('T')[0],
            totalAmount: String(data.total_amount || 0),
        }, invoiceItemsToAdd);

        res.status(201).json(invoice);
    } catch (err) {
        res.status(500).json({ message: "Failed to parse invoice" });
    }
  });

  app.get("/api/products", isAuthenticated, async (req: any, res) => {
    res.json(await storage.getProducts(Number(req.query.storeId), req.query.search as string | undefined));
  });

  app.post("/api/products", isAuthenticated, async (req: any, res) => {
    try {
      const product = await storage.createProduct(req.body);
      res.status(201).json(product);
    } catch (err) {
      res.status(400).json({ message: "Failed to create product" });
    }
  });

  app.get("/api/distributors", isAuthenticated, async (req: any, res) => {
    res.json(await storage.getDistributors(Number(req.query.storeId)));
  });

  app.post("/api/distributors", isAuthenticated, async (req: any, res) => {
    try {
      const dist = await storage.createDistributor(req.body);
      res.status(201).json(dist);
    } catch (err) {
      res.status(400).json({ message: "Failed to create distributor" });
    }
  });

  app.get("/api/invoices", isAuthenticated, async (req: any, res) => {
    res.json(await storage.getInvoices(Number(req.query.storeId)));
  });

  app.post("/api/invoices/manual", isAuthenticated, async (req: any, res) => {
    try {
      const { items, ...invoiceData } = req.body;
      if (!invoiceData.storeId || !invoiceData.distributorId || !invoiceData.invoiceDate || !items?.length) {
        return res.status(400).json({ message: "Missing required fields: storeId, distributorId, invoiceDate, items" });
      }
      const invoice = await storage.createInvoice({
        storeId: Number(invoiceData.storeId),
        distributorId: Number(invoiceData.distributorId),
        invoiceDate: invoiceData.invoiceDate,
        totalAmount: String(invoiceData.totalAmount || 0),
        manualEntry: true,
        notes: invoiceData.notes || null,
        processingStatus: "processed",
      }, items.map((item: any) => ({
        productId: item.productId ? Number(item.productId) : null,
        rawLine: item.rawLine || null,
        cases: Number(item.cases),
        bottlesPerCase: Number(item.bottlesPerCase),
        totalBottles: Number(item.totalBottles),
        costPerCase: String(item.costPerCase),
        costPerBottle: String(item.costPerBottle),
      })));
      res.status(201).json(invoice);
    } catch (err: any) {
      res.status(400).json({ message: err?.message || "Failed to create manual invoice" });
    }
  });

  app.get("/api/dashboard/stats", isAuthenticated, async (req: any, res) => {
    res.json(await storage.getDashboardStats(Number(req.query.storeId)));
  });

  app.get("/api/dashboard/dead-stock", isAuthenticated, async (req: any, res) => {
    res.json(await storage.getDeadStock(Number(req.query.storeId), Number(req.query.days || 60)));
  });

  app.get("/api/dashboard/reorder", isAuthenticated, async (req: any, res) => {
    res.json(await storage.getReorderRisks(Number(req.query.storeId)));
  });

  app.get("/api/dashboard/pricing", isAuthenticated, async (req: any, res) => {
    res.json(await storage.getPricingIntelligence(Number(req.query.storeId)));
  });

  app.get("/api/inventory", isAuthenticated, async (req: any, res) => {
    res.json(await storage.getCurrentInventory(Number(req.query.storeId)));
  });

  app.get("/api/dashboard/spend", isAuthenticated, async (req: any, res) => {
    res.json(await storage.getDistributorSpend(Number(req.query.storeId)));
  });

  app.get("/api/dashboard/stop-ordering", isAuthenticated, async (req: any, res) => {
    res.json(await storage.getStopOrderFlags(Number(req.query.storeId)));
  });

  app.get("/api/products/:id/price-comparison", isAuthenticated, async (req: any, res) => {
    res.json(await storage.getPriceComparison(Number(req.params.id)));
  });

  app.get("/api/floor-plans", isAuthenticated, async (req: any, res) => {
    res.json(await storage.getFloorPlans(Number(req.query.storeId)));
  });

  app.post("/api/floor-plans", isAuthenticated, async (req: any, res) => {
    try {
      const { storeId, name, fileUrl, mimeType, zones } = req.body;
      if (!storeId || !name || !fileUrl || !mimeType) {
        return res.status(400).json({ message: "Missing required fields: storeId, name, fileUrl, mimeType" });
      }
      const result = await storage.createFloorPlan({
        storeId: Number(storeId),
        name,
        fileUrl,
        mimeType,
        zones: zones || null,
      });
      res.status(201).json(result);
    } catch (err: any) {
      res.status(400).json({ message: err?.message || "Failed to create floor plan" });
    }
  });

  app.get("/api/shrinkage", isAuthenticated, async (req: any, res) => {
    res.json(await storage.getShrinkage(Number(req.query.storeId)));
  });

  app.post("/api/shrinkage", isAuthenticated, async (req: any, res) => {
    try {
      const { storeId, productId, bottlesLost, reason, date } = req.body;
      if (!storeId || !productId || !bottlesLost || !reason || !date) {
        return res.status(400).json({ message: "Missing required fields" });
      }
      if (!["spill", "breakage", "theft", "adjustment"].includes(reason)) {
        return res.status(400).json({ message: "Invalid reason. Must be: spill, breakage, theft, or adjustment" });
      }
      const result = await storage.createShrinkage({
        storeId: Number(storeId),
        productId: Number(productId),
        bottlesLost: Number(bottlesLost),
        reason,
        date,
        floorPlanZone: req.body.floorPlanZone || null,
        notes: req.body.notes || null,
      });
      res.status(201).json(result);
    } catch (err: any) {
      res.status(400).json({ message: err?.message || "Failed to log shrinkage" });
    }
  });

  app.get("/api/dashboard/shrinkage-summary", isAuthenticated, async (req: any, res) => {
    res.json(await storage.getShrinkageSummary(Number(req.query.storeId), Number(req.query.days || 30)));
  });

  app.post("/api/chat/ask", isAuthenticated, async (req: any, res) => {
    const { storeId, message, history } = req.body;
    const tools = [
        { type: "function", function: { name: "get_current_inventory", description: "Get inventory snapshot", parameters: { type: "object", properties: {} } } },
        { type: "function", function: { name: "get_dead_stock", description: "Get dead stock", parameters: { type: "object", properties: { days: { type: "number" } } } } },
        { type: "function", function: { name: "get_distributor_spend", description: "Get distributor spend intelligence", parameters: { type: "object", properties: {} } } },
        { type: "function", function: { name: "get_stop_order_flags", description: "Get products flagged for elimination", parameters: { type: "object", properties: {} } } },
        { type: "function", function: { name: "get_shrinkage_summary", description: "Get shrinkage summary (7, 30, or 90 days)", parameters: { type: "object", properties: { days: { type: "number" } } } } },
        { type: "function", function: { name: "get_manual_inventory_entries", description: "Get manual inventory entries", parameters: { type: "object", properties: { days: { type: "number" } } } } }
    ];

    try {
        const response = await (openai as any).chat.completions.create({
            model: "gpt-5.2",
            messages: [{ role: "system", content: "You are a helpful assistant." }, ...(history || []), { role: "user", content: message }],
            tools: tools as any
        });

        const msg = response.choices[0]?.message;
        if (msg?.tool_calls) {
            const toolOutputs = [];
            for (const toolCall of msg.tool_calls) {
                const tc = toolCall as any;
                let data;
                if (tc.function.name === "get_current_inventory") data = await storage.getCurrentInventory(storeId);
                else if (tc.function.name === "get_dead_stock") data = await storage.getDeadStock(storeId, tc.function.arguments?.days || 60);
                else if (tc.function.name === "get_distributor_spend") data = await storage.getDistributorSpend(storeId);
                else if (tc.function.name === "get_stop_order_flags") data = await storage.getStopOrderFlags(storeId);
                else if (tc.function.name === "get_shrinkage_summary") data = await storage.getShrinkageSummary(storeId, tc.function.arguments?.days || 30);
                else if (tc.function.name === "get_manual_inventory_entries") data = await storage.getManualInventoryEntries(storeId, tc.function.arguments?.days || 30);
                const sliceable = Array.isArray(data) ? data.slice(0, 5) : data;
                toolOutputs.push({ tool_call_id: tc.id, role: "tool", name: tc.function.name, content: JSON.stringify(sliceable || "No data") });
            }
            const final = await (openai as any).chat.completions.create({
                model: "gpt-5.2",
                messages: [{ role: "system", content: "You are a helpful assistant." }, ...(history || []), { role: "user", content: message }, msg, ...toolOutputs] as any
            });
            res.json({ response: final.choices[0]?.message?.content });
        } else {
            res.json({ response: msg?.content });
        }
    } catch (err) {
        res.status(500).json({ message: "Chat failed" });
    }
  });

  return httpServer;
}
