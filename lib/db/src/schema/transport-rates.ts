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
 * Government-regulated transport rate table.
 * Fee = baseFee + (ratePerKm * distanceKm)
 * Optionally scoped by region pair.
 */
export const transportRatesTable = pgTable("transport_rates", {
  id: serial("id").primaryKey(),
  fromRegion: text("from_region"),            // null = applies to all origins
  toRegion: text("to_region"),                // null = applies to all destinations
  baseFee: numeric("base_fee", { precision: 10, scale: 2 }).notNull().default("50"),
  ratePerKm: numeric("rate_per_km", { precision: 10, scale: 4 }).notNull().default("2.5"),
  minFee: numeric("min_fee", { precision: 10, scale: 2 }).notNull().default("50"),
  maxFee: numeric("max_fee", { precision: 10, scale: 2 }),
  source: text("source").notNull().default("government"),
  sourceRef: text("source_ref"),
  isActive: boolean("is_active").notNull().default(true),
  effectiveFrom: timestamp("effective_from", { withTimezone: true }).notNull().defaultNow(),
  effectiveTo: timestamp("effective_to", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertTransportRateSchema = createInsertSchema(transportRatesTable).omit({
  id: true,
  createdAt: true,
});
export type InsertTransportRate = z.infer<typeof insertTransportRateSchema>;
export type TransportRate = typeof transportRatesTable.$inferSelect;
