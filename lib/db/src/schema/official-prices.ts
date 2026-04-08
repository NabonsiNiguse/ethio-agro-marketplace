import {
  pgTable,
  serial,
  text,
  numeric,
  timestamp,
  boolean,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

/**
 * Government / market official price registry.
 * One row per (category, unit) pair — the latest active row wins.
 */
export const officialPricesTable = pgTable("official_prices", {
  id: serial("id").primaryKey(),
  category: text("category").notNull(),
  productName: text("product_name"),          // optional: per-product override
  unit: text("unit").notNull(),
  minPrice: numeric("min_price", { precision: 10, scale: 2 }).notNull(),
  maxPrice: numeric("max_price", { precision: 10, scale: 2 }).notNull(),
  referencePrice: numeric("reference_price", { precision: 10, scale: 2 }).notNull(),
  source: text("source").notNull().default("government"),  // "government" | "market" | "manual"
  sourceRef: text("source_ref"),              // e.g. gazette number, API endpoint
  isActive: boolean("is_active").notNull().default(true),
  effectiveFrom: timestamp("effective_from", { withTimezone: true }).notNull().defaultNow(),
  effectiveTo: timestamp("effective_to", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const insertOfficialPriceSchema = createInsertSchema(officialPricesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertOfficialPrice = z.infer<typeof insertOfficialPriceSchema>;
export type OfficialPrice = typeof officialPricesTable.$inferSelect;
