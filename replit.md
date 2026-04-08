# AgroEthiopia Marketplace

## Overview

A direct farmer-to-buyer marketplace for Ethiopian agricultural products. Farmers can list their produce, grains, spices, and more. Buyers can browse, search, and filter products from across Ethiopia.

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
- Role-based access: `farmer` and `buyer` roles
- Farmers can create, edit, and delete their own product listings
- Buyers can browse, search, and filter products
- Search by name, filter by category, location, price range
- Marketplace stats (total products, farmers, categories, avg price)
- Paginated product listings
- Responsive grid layout with real product images

## Demo Accounts

| Email | Password | Role |
|-------|----------|------|
| demo@farmer.et | password123 | Farmer |
| demo@buyer.et | password123 | Buyer |
| abebe@farm.et | password123 | Farmer |
| tigist@farm.et | password123 | Farmer |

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
- `src/middlewares/auth.ts` — JWT middleware, requireAuth, requireRole

### Database (lib/db)
- `src/schema/users.ts` — users table (farmer/buyer roles)
- `src/schema/products.ts` — products table
- `src/schema/refresh-tokens.ts` — refresh token invalidation

### Frontend (artifacts/agroethiopia)
- Auth context with localStorage token persistence
- Protected routes based on role
- Pages: Home/Marketplace, Product Detail, Farmer Dashboard, Buyer Dashboard, Login, Register

### API Contract (lib/api-spec)
- OpenAPI spec at `openapi.yaml`
- Generated hooks in `lib/api-client-react`
- Generated Zod schemas in `lib/api-zod`
