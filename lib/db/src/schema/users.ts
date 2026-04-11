import {
  pgTable,
  text,
  serial,
  timestamp,
  boolean,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ["farmer", "buyer", "transporter", "admin"] })
    .notNull()
    .default("buyer"),
  location: text("location"),
  isVerified: boolean("is_verified").notNull().default(false),
  // ── Chapa payout details (required for farmers & transporters) ────────────
  chapaAccountName: text("chapa_account_name"),   // full name on bank account
  chapaAccountNumber: text("chapa_account_number"), // bank account / mobile wallet number
  chapaBankCode: text("chapa_bank_code"),           // Chapa bank code (e.g. "CBE", "AWASH")
  phone: text("phone"),                             // mobile number for SMS notifications
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const insertUserSchema = createInsertSchema(usersTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;
