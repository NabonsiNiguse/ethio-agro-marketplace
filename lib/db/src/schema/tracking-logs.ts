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
import { ordersTable } from "./orders";
import { usersTable } from "./users";

/**
 * Real-time delivery tracking log.
 * Every time a transporter updates their position or status,
 * a new row is inserted here and orders.current_status is updated.
 */
export const trackingLogsTable = pgTable("tracking_logs", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => ordersTable.id, { onDelete: "cascade" }),
  transporterId: integer("transporter_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "restrict" }),
  status: text("status", {
    enum: ["pending", "picked_up", "in_transit", "delivered"],
  }).notNull(),
  currentLocationName: text("current_location_name"),
  latitude: numeric("latitude", { precision: 10, scale: 7 }),
  longitude: numeric("longitude", { precision: 10, scale: 7 }),
  notes: text("notes"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertTrackingLogSchema = createInsertSchema(trackingLogsTable).omit({
  id: true,
  updatedAt: true,
});
export type InsertTrackingLog = z.infer<typeof insertTrackingLogSchema>;
export type TrackingLog = typeof trackingLogsTable.$inferSelect;
