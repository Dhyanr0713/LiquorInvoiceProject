import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { z } from "zod";
import { setupAuth, registerAuthRoutes, isAuthenticated } from "./replit_integrations/auth";
import { openai } from "./replit_integrations/audio/client";
import multer from "multer";
import * as pdfParseModule from "pdf-parse";
const pdfParse = (pdfParseModule as any).default || pdfParseModule;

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
    
    try {
        const isPdf = req.file.mimetype === 'application/pdf';
        let userContent: any[];

        if (isPdf) {
            const pdfData = await pdfParse(req.file.buffer);
            const extractedText = pdfData.text;
            if (!extractedText || extractedText.trim().length === 0) {
                return res.status(400).json({ message: "Could not extract text from PDF. Try uploading an image instead." });
            }
            userContent = [{ type: "text", text: `Here is the text extracted from an invoice PDF. Parse it carefully:\n\n${extractedText}` }];
        } else {
            const imageBase64 = req.file.buffer.toString('base64');
            userContent = [
                { type: "text", text: "Extract the invoice data from this image." },
                { type: "image_url", image_url: { url: `data:${req.file.mimetype};base64,${imageBase64}` } }
            ];
        }

        const systemPrompt = `You are an invoice data extraction assistant for a liquor store inventory system.
Extract all data from the invoice and return valid JSON with this exact structure:
{
  "distributor_name": "Name of the distributor/vendor",
  "invoice_number": "Invoice number/reference as shown on the document, or null",
  "invoice_date": "YYYY-MM-DD format",
  "payment_terms": "Payment terms like Net 30, COD, etc. or null",
  "total_amount": number (the invoice total),
  "items": [
    {
      "product_name": "Full product name including brand and variant",
      "sku": "SKU/item code as shown on invoice, or null",
      "bottle_size": "Bottle size as shown (e.g. '750ml', '1L', '1.75L', '375ml'). MANDATORY - always extract this.",
      "brand": "Brand name or null",
      "cases": number (number of cases ordered, or 0 if not shown),
      "bottles_per_case": number (bottles per case, or 1 if sold individually),
      "quantity": number (total bottles/units ordered),
      "cost_per_bottle": number (price per single unit/bottle)
    }
  ]
}

Important rules:
- "quantity" is the total number of individual bottles/units, NOT cases
- "cost_per_bottle" is the price per single bottle/unit
- "bottle_size" is MANDATORY - extract it from the product description. Common sizes: 50ml, 200ml, 375ml, 750ml, 1L, 1.75L
- "sku" is the item code, product number, or UPC shown on the invoice
- "cases" is the number of cases ordered (0 if not applicable)
- "bottles_per_case" is bottles per case (1 if sold individually)
- If the invoice shows cases, multiply cases x bottles_per_case to get total quantity
- If the price shown is per case, divide by bottles_per_case to get cost_per_bottle
- If the invoice lists individual unit prices, use those directly
- Parse the date into YYYY-MM-DD format
- Return ONLY valid JSON, no other text`;

        const response = await (openai as any).chat.completions.create({
            model: "gpt-5.1",
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: userContent }
            ],
            response_format: { type: "json_object" }
        });

        const rawContent = response.choices[0]?.message?.content || "{}";
        const data = JSON.parse(rawContent);

        if (!data.items || !Array.isArray(data.items) || data.items.length === 0) {
            return res.status(400).json({ message: "Could not extract any items from the invoice. Please try a clearer image." });
        }

        let distributor = (await storage.getDistributors(storeId)).find(
            d => d.name.toLowerCase() === (data.distributor_name || "").toLowerCase()
        );
        if (!distributor) {
            distributor = await storage.createDistributor({ name: data.distributor_name || "Unknown Distributor", storeId });
        }
        
        const invoiceItemsToAdd = data.items.map((item: any) => {
            const qty = item.quantity || item.cases || 0;
            const costPerBottle = item.cost_per_bottle || 0;
            return {
                productId: null,
                rawLine: item.product_name || "Unknown Item",
                sku: item.sku || null,
                bottleSize: item.bottle_size || null,
                cases: item.cases || 0,
                bottlesPerCase: item.bottles_per_case || 1,
                totalBottles: qty,
                costPerCase: (item.bottles_per_case || 1) * costPerBottle,
                costPerBottle: costPerBottle
            };
        });

        const fileBase64 = req.file.buffer.toString('base64');
        const invoice = await storage.createInvoice({
            storeId,
            distributorId: distributor.id,
            invoiceDate: data.invoice_date || new Date().toISOString().split('T')[0],
            invoiceNumber: data.invoice_number || null,
            totalAmount: String(data.total_amount || 0),
            fileData: fileBase64,
            fileMimeType: req.file.mimetype,
            fileName: req.file.originalname,
            processingStatus: "processed",
        }, invoiceItemsToAdd);

        if (data.payment_terms && distributor) {
            try {
                await storage.updateDistributor(distributor.id, { paymentTerms: data.payment_terms });
            } catch {}
        }

        res.status(201).json(invoice);
    } catch (err: any) {
        console.error("Invoice upload error:", err?.message || err);
        const msg = err?.message?.includes("model") ? "AI service temporarily unavailable. Please try again." :
                    err?.message?.includes("JSON") ? "Failed to parse invoice data. Please try a clearer image." :
                    "Failed to process invoice. Please try again.";
        res.status(500).json({ message: msg });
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

  app.get("/api/distributors/:id", isAuthenticated, async (req: any, res) => {
    try {
      const storeId = Number(req.query.storeId);
      const detail = await storage.getDistributorDetail(Number(req.params.id), storeId);
      if (!detail) return res.status(404).json({ message: "Vendor not found" });
      res.json(detail);
    } catch (err: any) {
      res.status(500).json({ message: "Failed to fetch vendor details" });
    }
  });

  app.put("/api/distributors/:id", isAuthenticated, async (req: any, res) => {
    try {
      const { name, contactPerson, phone, email, address, paymentTerms } = req.body;
      const data: any = {};
      if (name !== undefined) data.name = name;
      if (contactPerson !== undefined) data.contactPerson = contactPerson;
      if (phone !== undefined) data.phone = phone;
      if (email !== undefined) data.email = email;
      if (address !== undefined) data.address = address;
      if (paymentTerms !== undefined) data.paymentTerms = paymentTerms;
      const updated = await storage.updateDistributor(Number(req.params.id), data);
      res.json(updated);
    } catch (err: any) {
      res.status(400).json({ message: "Failed to update vendor" });
    }
  });

  app.get("/api/finance/accounts-payable", isAuthenticated, async (req: any, res) => {
    res.json(await storage.getAccountsPayable(Number(req.query.storeId)));
  });

  app.get("/api/invoices", isAuthenticated, async (req: any, res) => {
    const raw = await storage.getInvoices(Number(req.query.storeId));
    const flat = raw.map((r: any) => ({ ...r.invoice, distributorName: r.distributorName }));
    res.json(flat);
  });

  app.get("/api/invoices/:id", isAuthenticated, async (req: any, res) => {
    try {
      const detail = await storage.getInvoiceDetail(Number(req.params.id));
      if (!detail) return res.status(404).json({ message: "Invoice not found" });
      const { fileData, ...rest } = detail;
      res.json({ ...rest, hasFile: !!fileData });
    } catch (err: any) {
      res.status(500).json({ message: "Failed to fetch invoice" });
    }
  });

  app.get("/api/invoices/:id/file", isAuthenticated, async (req: any, res) => {
    try {
      const file = await storage.getInvoiceFile(Number(req.params.id));
      if (!file || !file.fileData) return res.status(404).json({ message: "File not found" });
      const buffer = Buffer.from(file.fileData, 'base64');
      res.setHeader('Content-Type', file.fileMimeType || 'application/octet-stream');
      res.setHeader('Content-Disposition', `inline; filename="${file.fileName || 'invoice'}"`);
      res.send(buffer);
    } catch (err: any) {
      res.status(500).json({ message: "Failed to fetch file" });
    }
  });

  app.delete("/api/invoices/:id", isAuthenticated, async (req: any, res) => {
    try {
      const detail = await storage.getInvoiceDetail(Number(req.params.id));
      if (!detail) return res.status(404).json({ message: "Invoice not found" });
      const wasPaid = detail.paymentStatus === "paid";
      let warnings: string[] = [];
      if (wasPaid) {
        const safety = await storage.checkReversalSafety(Number(req.params.id), detail.storeId);
        warnings = safety.warnings;
      }
      await storage.logAudit({
        invoiceId: Number(req.params.id),
        storeId: detail.storeId,
        action: "invoice_deleted",
        details: `Deleted invoice. Amount: $${detail.totalAmount}. Was ${wasPaid ? "paid" : "unpaid"}.${warnings.length > 0 ? " Warnings: " + warnings.join("; ") : ""}`,
        userId: req.user?.claims?.sub,
      });
      await storage.deleteInvoice(Number(req.params.id));
      res.json({ success: true, warnings });
    } catch (err: any) {
      console.error("Delete invoice error:", err);
      res.status(500).json({ message: "Failed to delete invoice" });
    }
  });

  app.put("/api/invoices/:id/items/:itemId", isAuthenticated, async (req: any, res) => {
    try {
      const { rawLine, cases, bottlesPerCase, totalBottles, costPerCase, costPerBottle, sku, bottleSize } = req.body;
      const updated = await storage.updateInvoiceItem(Number(req.params.itemId), {
        rawLine,
        sku: sku !== undefined ? sku : undefined,
        bottleSize: bottleSize !== undefined ? bottleSize : undefined,
        cases: cases != null ? Number(cases) : undefined,
        bottlesPerCase: bottlesPerCase != null ? Number(bottlesPerCase) : undefined,
        totalBottles: totalBottles != null ? Number(totalBottles) : undefined,
        costPerCase: costPerCase != null ? String(costPerCase) : undefined,
        costPerBottle: costPerBottle != null ? String(costPerBottle) : undefined,
      });
      res.json(updated);
    } catch (err: any) {
      res.status(400).json({ message: "Failed to update item" });
    }
  });

  app.put("/api/invoices/:id", isAuthenticated, async (req: any, res) => {
    try {
      const { totalAmount, invoiceDate, notes, invoiceNumber, dueDate } = req.body;
      const data: any = {};
      if (totalAmount != null) data.totalAmount = String(totalAmount);
      if (invoiceDate) data.invoiceDate = invoiceDate;
      if (notes !== undefined) data.notes = notes;
      if (invoiceNumber !== undefined) data.invoiceNumber = invoiceNumber;
      if (dueDate !== undefined) data.dueDate = dueDate || null;
      const updated = await storage.updateInvoice(Number(req.params.id), data);
      res.json(updated);
    } catch (err: any) {
      res.status(400).json({ message: "Failed to update invoice" });
    }
  });

  app.post("/api/invoices/:id/pay", isAuthenticated, async (req: any, res) => {
    try {
      const { paymentDate, paymentMethod } = req.body;
      if (!paymentDate || !paymentMethod) {
        return res.status(400).json({ message: "Payment date and method are required" });
      }
      if (!["Cash", "ACH", "Card", "Wire", "Other"].includes(paymentMethod)) {
        return res.status(400).json({ message: "Invalid payment method" });
      }
      const detail = await storage.getInvoiceDetail(Number(req.params.id));
      if (!detail) return res.status(404).json({ message: "Invoice not found" });
      if (detail.paymentStatus === "paid") return res.status(400).json({ message: "Invoice is already paid" });
      const updated = await storage.markInvoicePaid(Number(req.params.id), paymentDate, paymentMethod);
      await storage.logAudit({
        invoiceId: Number(req.params.id),
        storeId: detail.storeId,
        action: "payment_recorded",
        details: `Paid via ${paymentMethod} on ${paymentDate}. Amount: $${detail.totalAmount}`,
        userId: req.user?.claims?.sub,
      });
      res.json(updated);
    } catch (err: any) {
      console.error("Mark paid error:", err);
      res.status(500).json({ message: "Failed to mark invoice as paid" });
    }
  });

  app.post("/api/invoices/:id/unpay", isAuthenticated, async (req: any, res) => {
    try {
      const detail = await storage.getInvoiceDetail(Number(req.params.id));
      if (!detail) return res.status(404).json({ message: "Invoice not found" });
      const safety = await storage.checkReversalSafety(Number(req.params.id), detail.storeId);
      const updated = await storage.updateInvoice(Number(req.params.id), {
        paymentStatus: "unpaid",
        paymentDate: null,
        paymentMethod: null,
      });
      await storage.logAudit({
        invoiceId: Number(req.params.id),
        storeId: detail.storeId,
        action: "payment_reverted",
        details: safety.warnings.length > 0 
          ? `Payment reverted with warnings: ${safety.warnings.join("; ")}` 
          : "Payment reverted. Inventory removed.",
        userId: req.user?.claims?.sub,
      });
      res.json({ ...updated, reversalWarnings: safety.warnings });
    } catch (err: any) {
      res.status(500).json({ message: "Failed to revert payment" });
    }
  });

  app.get("/api/invoices/:id/reversal-check", isAuthenticated, async (req: any, res) => {
    try {
      const detail = await storage.getInvoiceDetail(Number(req.params.id));
      if (!detail) return res.status(404).json({ message: "Invoice not found" });
      const safety = await storage.checkReversalSafety(Number(req.params.id), detail.storeId);
      res.json(safety);
    } catch (err: any) {
      res.status(500).json({ message: "Failed to check reversal safety" });
    }
  });

  app.get("/api/invoices/:id/audit", isAuthenticated, async (req: any, res) => {
    try {
      const log = await storage.getAuditLog(Number(req.params.id));
      res.json(log);
    } catch (err: any) {
      res.status(500).json({ message: "Failed to fetch audit log" });
    }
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
        sku: item.sku || null,
        bottleSize: item.bottleSize || null,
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

  // === SALES ===
  app.post("/api/sales", isAuthenticated, async (req: any, res) => {
    try {
      const { storeId, productId, quantitySold, salePrice, saleDate, paymentMethod } = req.body;
      if (!storeId || !productId || !quantitySold || !salePrice || !saleDate || !paymentMethod) {
        return res.status(400).json({ message: "Missing required fields" });
      }
      if (!["Cash", "Card", "Online", "Other"].includes(paymentMethod)) {
        return res.status(400).json({ message: "Invalid payment method" });
      }
      const sale = await storage.createSale(req.body);
      res.status(201).json(sale);
    } catch (err: any) {
      res.status(400).json({ message: err?.message || "Failed to record sale" });
    }
  });

  app.get("/api/sales/list", isAuthenticated, async (req: any, res) => {
    const { storeId, startDate, endDate, productId, paymentMethod, customerId, search } = req.query;
    res.json(await storage.getSales(Number(storeId), { startDate, endDate, productId, paymentMethod, customerId, search }));
  });

  app.get("/api/sales/summary", isAuthenticated, async (req: any, res) => {
    const { storeId, startDate, endDate, productId, paymentMethod, customerId } = req.query;
    res.json(await storage.getSalesSummary(Number(storeId), { startDate, endDate, productId, paymentMethod, customerId }));
  });

  app.get("/api/sales/top-products", isAuthenticated, async (req: any, res) => {
    const { storeId, sortBy, limit } = req.query;
    res.json(await storage.getSalesTopProducts(Number(storeId), (sortBy as string) || "quantity", Number(limit || 10)));
  });

  app.get("/api/sales/margin-products", isAuthenticated, async (req: any, res) => {
    const { storeId, type } = req.query;
    res.json(await storage.getSalesMarginProducts(Number(storeId), (type as "low" | "high") || "low"));
  });

  app.get("/api/sales/time-series", isAuthenticated, async (req: any, res) => {
    const { storeId, groupBy, startDate, endDate } = req.query;
    res.json(await storage.getSalesTimeSeries(Number(storeId), (groupBy as string) || "daily", { startDate, endDate }));
  });

  app.get("/api/sales/export", isAuthenticated, async (req: any, res) => {
    const { storeId, startDate, endDate, productId, paymentMethod, customerId } = req.query;
    const salesData = await storage.getSales(Number(storeId), { startDate, endDate, productId, paymentMethod, customerId });
    const header = "Sale ID,Date,Customer,Product,Quantity,Cost Price,Sale Price,Total Revenue,Total Cost,Gross Profit,Margin %,Payment Method,Invoice Number,Notes\n";
    const rows = salesData.map(s => 
      `${s.id},${s.saleDate},${s.customerId || ''},${s.productName},${s.quantitySold},${s.costPrice},${s.salePrice},${s.totalRevenue},${s.totalCost},${s.grossProfit},${s.profitMarginPercent},${s.paymentMethod},${s.invoiceNumber || ''},${(s.notes || '').replace(/,/g, ';')}`
    ).join("\n");
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=sales_export.csv");
    res.send(header + rows);
  });

  app.post("/api/chat/ask", isAuthenticated, async (req: any, res) => {
    const { storeId, message, history } = req.body;
    const tools = [
        { type: "function", function: { name: "get_current_inventory", description: "Get inventory snapshot", parameters: { type: "object", properties: {} } } },
        { type: "function", function: { name: "get_dead_stock", description: "Get dead stock", parameters: { type: "object", properties: { days: { type: "number" } } } } },
        { type: "function", function: { name: "get_distributor_spend", description: "Get distributor spend intelligence", parameters: { type: "object", properties: {} } } },
        { type: "function", function: { name: "get_stop_order_flags", description: "Get products flagged for elimination", parameters: { type: "object", properties: {} } } },
        { type: "function", function: { name: "get_shrinkage_summary", description: "Get shrinkage summary (7, 30, or 90 days)", parameters: { type: "object", properties: { days: { type: "number" } } } } },
        { type: "function", function: { name: "get_manual_inventory_entries", description: "Get manual inventory entries", parameters: { type: "object", properties: { days: { type: "number" } } } } },
        { type: "function", function: { name: "get_sales_summary", description: "Get sales summary with total revenue, cost, profit, margin, units sold", parameters: { type: "object", properties: {} } } },
        { type: "function", function: { name: "get_top_selling_products", description: "Get top 10 best selling products by quantity or profit", parameters: { type: "object", properties: { sortBy: { type: "string", enum: ["quantity", "profit"] } } } } },
        { type: "function", function: { name: "get_margin_products", description: "Get products by margin category", parameters: { type: "object", properties: { type: { type: "string", enum: ["low", "high"] } } } } },
        { type: "function", function: { name: "get_sales_time_series", description: "Get revenue/profit trends over time", parameters: { type: "object", properties: { groupBy: { type: "string", enum: ["daily", "weekly", "monthly"] } } } } }
    ];

    try {
        const response = await (openai as any).chat.completions.create({
            model: "gpt-5.1",
            messages: [{ role: "system", content: "You are an AI assistant for StockKeeper, a liquor store inventory management system. You help store owners understand their inventory, sales performance, margins, dead stock, and spending. Use the available tools to answer questions with real data. Be concise and actionable." }, ...(history || []), { role: "user", content: message }],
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
                else if (tc.function.name === "get_sales_summary") data = await storage.getSalesSummary(storeId);
                else if (tc.function.name === "get_top_selling_products") data = await storage.getSalesTopProducts(storeId, tc.function.arguments?.sortBy || "quantity", 10);
                else if (tc.function.name === "get_margin_products") data = await storage.getSalesMarginProducts(storeId, tc.function.arguments?.type || "low");
                else if (tc.function.name === "get_sales_time_series") data = await storage.getSalesTimeSeries(storeId, tc.function.arguments?.groupBy || "daily");
                const sliceable = Array.isArray(data) ? data.slice(0, 5) : data;
                toolOutputs.push({ tool_call_id: tc.id, role: "tool", name: tc.function.name, content: JSON.stringify(sliceable || "No data") });
            }
            const final = await (openai as any).chat.completions.create({
                model: "gpt-5.1",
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
