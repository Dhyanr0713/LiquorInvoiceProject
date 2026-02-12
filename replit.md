# replit.md

## Overview

StockKeeper is an AI-powered inventory management SaaS application designed for independent liquor store owners. It transforms distributor invoices and sales history into actionable inventory insights — helping owners reduce cash tied up in inventory, avoid over-ordering, and catch dead stock early. The app features invoice upload with AI-powered OCR processing, dead stock detection, reorder alerts, pricing/margin intelligence, manual inventory insertion, floor plan management with zone labeling, inventory shrinkage tracking, and a conversational AI assistant for querying inventory data.

This is **not** enterprise software. It's designed to be simple, fast, owner-friendly, and low mental effort. It does not replace POS systems, does not use real-time inventory, and does not invent or infer missing data.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Full-Stack Architecture
- **Monorepo structure** with three main directories:
  - `client/` — React SPA frontend
  - `server/` — Express.js backend API
  - `shared/` — Shared types, schemas, and route definitions used by both client and server

### Frontend (client/)
- **React** with **TypeScript**, bundled by **Vite**
- **Routing**: `wouter` (lightweight client-side router)
- **State Management**: `@tanstack/react-query` for server state, `zustand` (with persistence) for client-side store context (active store selection)
- **UI Components**: `shadcn/ui` (new-york style) built on Radix UI primitives, styled with **Tailwind CSS**
- **Animations**: `framer-motion` for page transitions and micro-interactions
- **Charts**: `recharts` for dashboard analytics
- **Forms**: `react-hook-form` with `zod` validation via `@hookform/resolvers`
- **Fonts**: Outfit (display) and Plus Jakarta Sans (body) via CSS variables
- Path aliases: `@/` maps to `client/src/`, `@shared/` maps to `shared/`

### Backend (server/)
- **Express.js** with TypeScript, run via `tsx` in development
- **Database**: PostgreSQL via `drizzle-orm` (node-postgres driver)
- **Schema management**: Drizzle Kit with `drizzle-kit push` for schema sync
- **Authentication**: Replit Auth (OpenID Connect) via Passport.js with PostgreSQL session store (`connect-pg-simple`)
- **File uploads**: `multer` for invoice image uploads (10MB limit)
- **AI Integration**: OpenAI API (via Replit AI Integrations) for invoice OCR processing and chat assistant
- **Build**: esbuild bundles the server for production; Vite builds the client to `dist/public`

### Shared Layer (shared/)
- `schema.ts` — Drizzle ORM table definitions for all domain models
- `routes.ts` — Type-safe API route definitions with Zod schemas for input/output validation
- `models/auth.ts` — User and session table definitions (mandatory for Replit Auth)
- `models/chat.ts` — Conversation and message tables for AI chat

### Database Schema (PostgreSQL)
Key domain tables:
- **users** / **sessions** — Auth (Replit Auth mandated, do not drop)
- **stores** — Multi-store support, scoped to owner user
- **distributors** — Per-store distributor tracking with reliability scores
- **products** — Canonical SKUs scoped to store (name, brand, size, category, cost, retail price)
- **productAliases** — Maps raw distributor names to canonical products
- **invoices** / **invoiceItems** — Invoice records with AI-extracted line items
- **salesHistory** — POS export data for velocity calculations
- **inventorySnapshots** — Point-in-time inventory state
- **conversations** / **messages** — AI chat history
- **floorPlans** — Store floor plan layouts with zone labeling (URL-based)
- **inventoryShrinkage** — Inventory loss tracking with reason categorization

### API Structure
All API routes are prefixed with `/api/` and defined in `shared/routes.ts`. Key endpoint groups:
- `/api/auth/*` — Authentication (Replit Auth)
- `/api/stores` — CRUD for stores
- `/api/invoices` — Invoice upload (multipart), listing, detail
- `/api/invoices/manual` — Manual inventory insertion (creates invoice + items)
- `/api/sales` — Sales recording, listing, summary, analytics, time series, CSV export
- `/api/sales/list` — Filtered sales listing
- `/api/sales/summary` — Revenue, cost, profit, margin, units sold aggregates
- `/api/sales/top-products` — Top products by quantity or profit
- `/api/sales/margin-products` — Low (<15%) and high (>40%) margin products
- `/api/sales/time-series` — Daily/weekly/monthly revenue breakdown
- `/api/sales/export` — CSV export with filters
- `/api/dashboard/*` — Stats, dead stock, reorder alerts, pricing intelligence, shrinkage summary
- `/api/floor-plans` — Floor plan CRUD with zone labeling
- `/api/shrinkage` — Inventory shrinkage event logging
- `/api/chat` — AI assistant queries
- `/api/conversations` — Chat conversation CRUD

### Key Design Decisions
1. **Multi-store scoping**: All data queries are scoped to the user's active store. Store selection is persisted client-side in localStorage via zustand.
2. **AI-powered invoice processing**: Invoice images are uploaded and processed (OCR + extraction) using OpenAI's vision capabilities via Replit AI Integrations.
3. **Type-safe API contract**: Route definitions in `shared/routes.ts` with Zod schemas ensure type safety across client and server.
4. **Replit Auth**: Authentication uses Replit's OpenID Connect flow — no custom email/password auth is implemented despite the product spec mentioning it. The auth tables (users, sessions) are mandatory and must not be dropped.
5. **Sales system**: Individual sales are stored in the `sales` table with auto-calculated fields (revenue, cost, profit, margin). On sale creation, `salesHistory` is also updated (daily aggregates) so existing inventory calculations continue working seamlessly. Dead stock uses 60/90 day no-sale criteria.
6. **AI Assistant**: Uses OpenAI function calling with 10 tools covering inventory, dead stock, spending, shrinkage, and sales data (summary, top products, margins, time series).

### Build & Development
- `npm run dev` — Starts dev server with Vite HMR middleware
- `npm run build` — Builds client (Vite) and server (esbuild) to `dist/`
- `npm run db:push` — Pushes Drizzle schema to PostgreSQL
- Production serves static files from `dist/public` with SPA fallback

## External Dependencies

### Database
- **PostgreSQL** — Primary data store, connected via `DATABASE_URL` environment variable
- **Drizzle ORM** — Query builder and schema definition
- **connect-pg-simple** — Session storage in PostgreSQL

### AI Services
- **OpenAI API** (via Replit AI Integrations) — Used for:
  - Invoice OCR and data extraction (GPT vision models)
  - Chat assistant for inventory queries
  - Image generation capabilities (gpt-image-1)
  - Speech-to-text and text-to-speech (audio routes)
- Environment variables: `AI_INTEGRATIONS_OPENAI_API_KEY`, `AI_INTEGRATIONS_OPENAI_BASE_URL`

### Authentication
- **Replit Auth** (OpenID Connect) — `ISSUER_URL`, `REPL_ID`, `SESSION_SECRET` environment variables
- **Passport.js** with openid-client strategy

### Key NPM Packages
- `express` — HTTP server
- `drizzle-orm` / `drizzle-kit` / `drizzle-zod` — Database ORM and schema validation
- `zod` — Runtime type validation
- `multer` — File upload handling
- `openai` — OpenAI SDK
- `react`, `vite`, `tailwindcss` — Frontend stack
- `@tanstack/react-query` — Server state management
- `zustand` — Client state management
- `wouter` — Client-side routing
- `framer-motion` — Animations
- `recharts` — Charts
- `date-fns` — Date formatting
- `xlsx` — Spreadsheet parsing (for sales CSV uploads)