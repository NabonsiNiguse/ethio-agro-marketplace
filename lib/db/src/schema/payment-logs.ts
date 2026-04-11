import {
  pgTable,
  serial,
  integer,
  text,
  numeric,
  boolean,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { ordersTable } from "./orders";
import { usersTable } from "./users";

/**
 * Immutable log of every Chapa transaction (initialize, webhook, transfer).
 * One row per API call — never updated, only inserted.
 */
export const paymentLogsTable = pgTable("payment_logs", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => ordersTable.id, { onDelete: "restrict" }),
  actorId: integer("actor_id")
    .references(() => usersTable.id, { onDelete: "set null" }),

  // "initialize" | "webhook" | "transfer_farmer" | "transfer_transporter"
  type: text("type").notNull(),

  // Chapa tx_ref — used as idempotency key for transfers
  txRef: text("tx_ref").notNull().unique(),

  // "pending" | "success" | "failed"
  status: text("status").notNull().default("pending"),

  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  currency: text("currency").notNull().default("ETB"),

  // Recipient for transfer rows (farmer / transporter user id)
  recipientId: integer("recipient_id")
    .references(() => usersTable.id, { onDelete: "set null" }),

  // Raw Chapa response or error payload
  chapaResponse: jsonb("chapa_response"),

  // Error message if status = "failed"
  errorMessage: text("error_message"),

  // Idempotency: prevent double-processing the same webhook event
  idempotencyKey: text("idempotency_key").unique(),

  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertPaymentLogSchema = createInsertSchema(paymentLogsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertPaymentLog = z.infer<typeof insertPaymentLogSchema>;
export type PaymentLog = typeof paymentLogsTable.$inferSelect;
