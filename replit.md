# AgroEthiopia Marketplace

## Overview

A full-stack direct farmer-to-buyer marketplace for Ethiopian agricultural products. Farmers can list their produce, buyers can browse and order, transporters manage deliveries, and all parties can communicate via one-to-one chat.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Authentication**: JWT (jsonwebtoken) + bcryptjs password hashing
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Frontend**: React + Vite, TailwindCSS, Wouter, React Query, Framer Motion
- **Build**: esbuild (CJS bundle)

## Features

- JWT authentication with access + refresh token flow
- Role-based access: `farmer`, `buyer`, and `transporter` roles
- Farmers can create, edit, and delete their own product listings
- Buyers can browse, search, filter, and purchase products
- Search by name, filter by category, location, price range
- Marketplace stats (total products, farmers, categories, avg price)
- Paginated product listings
- **One-to-one chat messaging** between any two users with unread count badge
- **Order system**: buyers place orders, farmers confirm/assign transporters, transporters update delivery status
- **Transport dashboard**: transporters see all assigned deliveries with status tracking

## Demo Accounts

| Email | Password | Role |
|-------|----------|------|
| demo@farmer.et | password123 | Farmer |
| demo@buyer.et | password123 | Buyer |
| demo@transporter.et | password123 | Transporter |
| abebe@farm.et | password123 | Farmer |
| tigist@farm.et | password123 | Farmer |
| sara@buyer.et | password123 | Buyer |

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally
- `pnpm --filter @workspace/agroethiopia run dev` — run frontend locally

## Architecture

### Backend (artifacts/api-server)
- `src/routes/auth.ts` — register, login, logout, refresh, me endpoints
- `src/routes/products.ts` — product CRUD, search/filter, stats, categories
- `src/routes/chat.ts` — chat rooms, messages, read status, unread count
- `src/routes/orders.ts` — order CRUD, transporter assignment, status transitions, transport dashboard
- `src/middlewares/auth.ts` — JWT middleware, requireAuth, requireRole

### Database (lib/db)
- `src/schema/users.ts` — users table (farmer/buyer/transporter roles)
- `src/schema/products.ts` — products table
- `src/schema/refresh-tokens.ts` — refresh token invalidation
- `src/schema/chat-rooms.ts` — chat rooms (deduplicated by participant pair)
- `src/schema/messages.ts` — messages with read status
- `src/schema/orders.ts` — orders with status transitions and timestamps

### Frontend (artifacts/agroethiopia)
- Auth context with localStorage token persistence
- Protected routes based on role
- Pages: Home/Marketplace, Product Detail, Farmer Dashboard, Buyer Dashboard, Login, Register
- Pages: Chat List (/chat), Chat Detail (/chat/:id)
- Pages: Buyer Orders (/orders), Order Detail (/orders/:id)
- Pages: Farmer Orders (/farmer/orders), Transporter Dashboard (/transporter/dashboard)
- Order status badge component with visual indicators
- Unread message count badge in navbar (polls every 30s)

### API Contract (lib/api-spec)
- OpenAPI spec at `openapi.yaml` (v0.2 — includes chat + orders)
- Generated hooks in `lib/api-client-react`
- Generated Zod schemas in `lib/api-zod`

## Order Status Flow

```
pending → confirmed (farmer) → assigned (farmer assigns transporter)
       → in_transit (transporter picks up) → delivered (transporter delivers)
pending → cancelled (buyer, before confirmation)
confirmed/assigned → cancelled (farmer)
```
