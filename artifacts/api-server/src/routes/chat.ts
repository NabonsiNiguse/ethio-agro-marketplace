import { Router, type IRouter } from "express";
import { eq, and, or, desc, ne, count, isNull } from "drizzle-orm";
import {
  db,
  chatRoomsTable,
  messagesTable,
  usersTable,
} from "@workspace/db";
import {
  CreateOrGetChatRoomBody,
  GetMessagesParams,
  GetMessagesQueryParams,
  SendMessageParams,
  SendMessageBody,
  MarkMessagesReadParams,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

function isoOrNull(d: Date | null | undefined): string | null {
  return d ? d.toISOString() : null;
}

router.get("/chat/rooms", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.userId;

  const rooms = await db
    .select()
    .from(chatRoomsTable)
    .where(
      or(
        eq(chatRoomsTable.participant1Id, userId),
        eq(chatRoomsTable.participant2Id, userId),
      ),
    )
    .orderBy(desc(chatRoomsTable.lastMessageAt));
  const result = await Promise.all(
    rooms.map(async (room) => {
      const otherUserId =
        room.participant1Id === userId ? room.participant2Id : room.participant1Id;

      const [otherUser] = await db
        .select({
          id: usersTable.id,
          username: usersTable.username,
          role: usersTable.role,
          location: usersTable.location,
        })
        .from(usersTable)
        .where(eq(usersTable.id, otherUserId));

      const [lastMsg] = await db
        .select()
        .from(messagesTable)
        .where(eq(messagesTable.roomId, room.id))
        .orderBy(desc(messagesTable.createdAt))
        .limit(1);

      const [unreadRow] = await db
        .select({ cnt: count() })
        .from(messagesTable)
        .where(
          and(
            eq(messagesTable.roomId, room.id),
            eq(messagesTable.isRead, false),
            ne(messagesTable.senderId, userId),
          ),
        );

      return {
        id: room.id,
        otherUser: otherUser
          ? {
              id: otherUser.id,
              username: otherUser.username,
              role: otherUser.role,
              location: otherUser.location ?? null,
            }
          : { id: otherUserId, username: "Unknown", role: "buyer", location: null },
        lastMessage: lastMsg
          ? {
              content: lastMsg.content,
              senderId: lastMsg.senderId,
              createdAt: lastMsg.createdAt.toISOString(),
            }
          : null,
        unreadCount: Number(unreadRow?.cnt ?? 0),
        lastMessageAt: isoOrNull(room.lastMessageAt),
        createdAt: room.createdAt.toISOString(),
      };
    }),
  );

  res.json(result);
});

router.post("/chat/rooms", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateOrGetChatRoomBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const userId = req.user!.userId;
  const { otherUserId } = parsed.data;

  if (otherUserId === userId) {
    res.status(400).json({ error: "Cannot start a chat with yourself" });
    return;
  }

  const [otherUser] = await db
    .select({
      id: usersTable.id,
      username: usersTable.username,
      role: usersTable.role,
      location: usersTable.location,
    })
    .from(usersTable)
    .where(eq(usersTable.id, otherUserId));

  if (!otherUser) {
    res.status(400).json({ error: "User not found" });
    return;
  }

  const minId = Math.min(userId, otherUserId);
  const maxId = Math.max(userId, otherUserId);

  const [existing] = await db
    .select()
    .from(chatRoomsTable)
    .where(
      and(
        eq(chatRoomsTable.participant1Id, minId),
        eq(chatRoomsTable.participant2Id, maxId),
      ),
    );

  const room = existing
    ? existing
    : (
        await db
          .insert(chatRoomsTable)
          .values({ participant1Id: minId, participant2Id: maxId })
          .returning()
      )[0];

  const [lastMsg] = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.roomId, room.id))
    .orderBy(desc(messagesTable.createdAt))
    .limit(1);

  const [unreadRow] = await db
    .select({ cnt: count() })
    .from(messagesTable)
    .where(
      and(
        eq(messagesTable.roomId, room.id),
        eq(messagesTable.isRead, false),
        ne(messagesTable.senderId, userId),
      ),
    );

  res.json({
    id: room.id,
    otherUser: {
      id: otherUser.id,
      username: otherUser.username,
      role: otherUser.role,
      location: otherUser.location ?? null,
    },
    lastMessage: lastMsg
      ? {
          content: lastMsg.content,
          senderId: lastMsg.senderId,
          createdAt: lastMsg.createdAt.toISOString(),
        }
      : null,
    unreadCount: Number(unreadRow?.cnt ?? 0),
    lastMessageAt: isoOrNull(room.lastMessageAt),
    createdAt: room.createdAt.toISOString(),
  });
});

router.get(
  "/chat/rooms/:roomId/messages",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = GetMessagesParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const queryParsed = GetMessagesQueryParams.safeParse(req.query);
    const page = queryParsed.success ? (queryParsed.data.page ?? 1) : 1;
    const limit = queryParsed.success ? (queryParsed.data.limit ?? 50) : 50;
    const offset = (page - 1) * limit;

    const userId = req.user!.userId;
    const roomId = params.data.roomId;

    const [room] = await db
      .select()
      .from(chatRoomsTable)
      .where(eq(chatRoomsTable.id, roomId));

    if (
      !room ||
      (room.participant1Id !== userId && room.participant2Id !== userId)
    ) {
      res.status(403).json({ error: "Not a member of this chat room" });
      return;
    }

    const [totalRow] = await db
      .select({ cnt: count() })
      .from(messagesTable)
      .where(eq(messagesTable.roomId, roomId));

    const total = Number(totalRow?.cnt ?? 0);

    const rows = await db
      .select({
        msg: messagesTable,
        sender: {
          username: usersTable.username,
          role: usersTable.role,
        },
      })
      .from(messagesTable)
      .leftJoin(usersTable, eq(messagesTable.senderId, usersTable.id))
      .where(eq(messagesTable.roomId, roomId))
      .orderBy(desc(messagesTable.createdAt))
      .limit(limit)
      .offset(offset);

    const messages = rows.reverse().map((r) => ({
      id: r.msg.id,
      roomId: r.msg.roomId,
      senderId: r.msg.senderId,
      senderName: r.sender?.username ?? "Unknown",
      senderRole: r.sender?.role ?? "buyer",
      content: r.msg.content,
      messageType: r.msg.messageType,
      isRead: r.msg.isRead,
      readAt: isoOrNull(r.msg.readAt),
      createdAt: r.msg.createdAt.toISOString(),
    }));

    res.json({ messages, total, page, limit, totalPages: Math.ceil(total / limit) });
  },
);

router.post(
  "/chat/rooms/:roomId/messages",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = SendMessageParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const parsed = SendMessageBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }

    const userId = req.user!.userId;
    const roomId = params.data.roomId;

    // Content integrity: trim and enforce length
    const trimmedContent = parsed.data.content.trim();
    if (!trimmedContent) {
      res.status(400).json({ error: "Message content cannot be empty" });
      return;
    }
    if (trimmedContent.length > 1000) {
      res.status(400).json({ error: "Message content exceeds 1000 character limit" });
      return;
    }

    const [room] = await db
      .select()
      .from(chatRoomsTable)
      .where(eq(chatRoomsTable.id, roomId));

    if (
      !room ||
      (room.participant1Id !== userId && room.participant2Id !== userId)
    ) {
      res.status(403).json({ error: "Not a member of this chat room" });
      return;
    }

    const [msg] = await db
      .insert(messagesTable)
      .values({
        roomId,
        senderId: userId,
        content: trimmedContent,
        messageType: (parsed.data.messageType as "text" | "image" | "file") ?? "text",
      })
      .returning();

    await db
      .update(chatRoomsTable)
      .set({ lastMessageAt: new Date() })
      .where(eq(chatRoomsTable.id, roomId));

    const [sender] = await db
      .select({ username: usersTable.username, role: usersTable.role })
      .from(usersTable)
      .where(eq(usersTable.id, userId));

    res.status(201).json({
      id: msg.id,
      roomId: msg.roomId,
      senderId: msg.senderId,
      senderName: sender?.username ?? "Unknown",
      senderRole: sender?.role ?? "buyer",
      content: msg.content,
      messageType: msg.messageType,
      isRead: msg.isRead,
      readAt: isoOrNull(msg.readAt),
      createdAt: msg.createdAt.toISOString(),
    });
  },
);

router.post(
  "/chat/rooms/:roomId/read",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = MarkMessagesReadParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const userId = req.user!.userId;
    const roomId = params.data.roomId;

    const [room] = await db
      .select()
      .from(chatRoomsTable)
      .where(eq(chatRoomsTable.id, roomId));

    if (
      !room ||
      (room.participant1Id !== userId && room.participant2Id !== userId)
    ) {
      res.status(403).json({ error: "Not a member of this chat room" });
      return;
    }

    const now = new Date();
    await db
      .update(messagesTable)
      .set({ isRead: true, readAt: now })
      .where(
        and(
          eq(messagesTable.roomId, roomId),
          eq(messagesTable.isRead, false),
          ne(messagesTable.senderId, userId),
        ),
      );

    res.json({ message: "Messages marked as read" });
  },
);

router.get("/chat/unread-count", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.userId;

  const [result] = await db
    .select({ cnt: count() })
    .from(messagesTable)
    .innerJoin(chatRoomsTable, eq(messagesTable.roomId, chatRoomsTable.id))
    .where(
      and(
        or(
          eq(chatRoomsTable.participant1Id, userId),
          eq(chatRoomsTable.participant2Id, userId),
        ),
        eq(messagesTable.isRead, false),
        ne(messagesTable.senderId, userId),
      ),
    );

  res.json({ unreadCount: Number(result?.cnt ?? 0) });
});

export default router;
