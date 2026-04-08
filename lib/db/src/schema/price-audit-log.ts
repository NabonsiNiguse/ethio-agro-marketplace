import {
  pgTable,
  serial,
  integer,
  text,
  numeric,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

/**
 * Immutable audit trail for every price decision made by the system.
 * Records both product pricing and transport fee calculations.
 */
export const priceAuditLogTable = pgTable("price_audit_log", {
  id: serial("id").primaryKey(),
  entityType: text("entity_type", { enum: ["product", "transport"] }).notNull(),
  entityId: integer("entity_id").notNull(),   // productId or orderId
  actorId: integer("actor_id").references(() => usersTable.id, { onDelete: "set null" }),
  action: text("action").notNull(),           // "price_set" | "price_validated" | "transport_fee_set"
  appliedPrice: numeric("applied_price", { precision: 10, scale: 2 }).notNull(),
  officialPriceId: integer("official_price_id"),
  priceSource: text("price_source").notNull(),
  priceSourceRef: text("price_source_ref"),
  minAllowed: numeric("min_allowed", { precision: 10, scale: 2 }),
  maxAllowed: numeric("max_allowed", { precision: 10, scale: 2 }),
  metadata: text("metadata"),                 // JSON string for extra context
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertPriceAuditLogSchema = createInsertSchema(priceAuditLogTable).omit({
  id: true,
  createdAt: true,
});
export type InsertPriceAuditLog = z.infer<typeof insertPriceAuditLogSchema>;
export type PriceAuditLog = typeof priceAuditLogTable.$inferSelect;
