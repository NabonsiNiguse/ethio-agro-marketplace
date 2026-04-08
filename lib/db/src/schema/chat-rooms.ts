import {
  pgTable,
  serial,
  integer,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const chatRoomsTable = pgTable("chat_rooms", {
  id: serial("id").primaryKey(),
  participant1Id: integer("participant1_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  participant2Id: integer("participant2_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertChatRoomSchema = createInsertSchema(chatRoomsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertChatRoom = z.infer<typeof insertChatRoomSchema>;
export type ChatRoom = typeof chatRoomsTable.$inferSelect;
