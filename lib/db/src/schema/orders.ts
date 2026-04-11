import {
  pgTable,
  serial,
  integer,
  numeric,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";
import { productsTable } from "./products";

export const ordersTable = pgTable("orders", {
  id: serial("id").primaryKey(),
  buyerId: integer("buyer_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "restrict" }),
  farmerId: integer("farmer_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "restrict" }),
  productId: integer("product_id")
    .notNull()
    .references(() => productsTable.id, { onDelete: "restrict" }),
  quantity: numeric("quantity", { precision: 10, scale: 2 }).notNull(),
  totalPrice: numeric("total_price", { precision: 10, scale: 2 }).notNull(),
  status: text("status", {
    enum: ["pending", "confirmed", "assigned", "in_transit", "delivered", "cancelled"],
  })
    .notNull()
    .default("pending"),
  notes: text("notes"),
  deliveryAddress: text("delivery_address"),
  transporterId: integer("transporter_id").references(() => usersTable.id, {
    onDelete: "set null",
  }),
  // Transport fee — computed by PriceService, never manually entered
  transportFee: numeric("transport_fee", { precision: 10, scale: 2 }),
  transportRateId: integer("transport_rate_id"),
  estimatedDistanceKm: numeric("estimated_distance_km", { precision: 8, scale: 2 }),
  pickedUpAt: timestamp("picked_up_at", { withTimezone: true }),
  deliveredAt: timestamp("delivered_at", { withTimezone: true }),
  // Mirrors the latest tracking_logs.status — updated automatically on each tracking update
  currentStatus: text("current_status", {
    enum: ["pending", "picked_up", "in_transit", "delivered"],
  }),
  // ── Escrow / Payment ──────────────────────────────────────────────────────
  // "payment_pending" | "paid_escrow" | "payout_processing" | "payout_done" | "refunded"
  paymentStatus: text("payment_status").default("unpaid"),
  // Chapa checkout URL returned on initialize
  chapaCheckoutUrl: text("chapa_checkout_url"),
  // Chapa tx_ref for the buyer's payment
  chapaTxRef: text("chapa_tx_ref"),
  // Timestamp when escrow was confirmed (webhook success)
  paidAt: timestamp("paid_at", { withTimezone: true }),
  // Timestamp when all payouts completed
  payoutCompletedAt: timestamp("payout_completed_at", { withTimezone: true }),  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const insertOrderSchema = createInsertSchema(ordersTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type Order = typeof ordersTable.$inferSelect;
