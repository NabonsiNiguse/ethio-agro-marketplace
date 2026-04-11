/**
 * Admin-only routes — protected by requireAdmin middleware
 *
 * GET  /api/admin/users              — list all users (with filters)
 * PATCH /api/admin/users/:id/role    — change a user's role
 * DELETE /api/admin/users/:id        — delete a user
 * GET  /api/admin/payment-logs       — all payment logs (paginated)
 * GET  /api/admin/stats              — system-wide stats
 * GET  /api/admin/deliveries         — active deliveries map (moved here from tracking)
 */

import { Router, type IRouter } from "express";
import { eq, desc, count, sql, and, gte, inArray } from "drizzle-orm";
import { db, usersTable, ordersTable, paymentLogsTable, productsTable, trackingLogsTable } from "@workspace/db";
import { requireAuth, requireAdmin } from "../middlewares/auth";

const router: IRouter = Router();

// All admin routes require auth + admin role
router.use(requireAuth, requireAdmin);

// ── GET /api/admin/users ──────────────────────────────────────────────────────
router.get("/admin/users", async (req, res): Promise<void> => {
  const role = req.query.role as string | undefined;
  const search = req.query.search as string | undefined;
  const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10));
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit ?? "20"), 10)));
  const offset = (page - 1) * limit;

  const conditions = [];
  if (role) conditions.push(eq(usersTable.role, role as any));
  if (search) {
    conditions.push(
      sql`(${usersTable.username} ILIKE ${"%" + search + "%"} OR ${usersTable.email} ILIKE ${"%" + search + "%"})`,
    );
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const [users, [{ total }]] = await Promise.all([
    db
      .select({
        id: usersTable.id,
        username: usersTable.username,
        email: usersTable.email,
        role: usersTable.role,
        location: usersTable.location,
        isVerified: usersTable.isVerified,
        phone: usersTable.phone,
        createdAt: usersTable.createdAt,
      })
      .from(usersTable)
      .where(where)
      .orderBy(desc(usersTable.createdAt))
      .limit(limit)
      .offset(offset),
    db.select({ total: count() }).from(usersTable).where(where),
  ]);

  res.json({
    users: users.map((u) => ({ ...u, createdAt: u.createdAt.toISOString() })),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  });
});

// ── PATCH /api/admin/users/:id/role ──────────────────────────────────────────
router.patch("/admin/users/:id/role", async (req, res): Promise<void> => {
  const userId = parseInt(String(req.params.id), 10);
  const { role } = req.body as { role?: string };

  if (!role || !["farmer", "buyer", "transporter", "admin"].includes(role)) {
    res.status(400).json({ error: "role must be one of: farmer, buyer, transporter, admin" });
    return;
  }

  // Prevent admin from demoting themselves
  if (userId === req.user!.userId && role !== "admin") {
    res.status(400).json({ error: "You cannot change your own role" });
    return;
  }

  const [updated] = await db
    .update(usersTable)
    .set({ role: role as any })
    .where(eq(usersTable.id, userId))
    .returning({ id: usersTable.id, username: usersTable.username, role: usersTable.role });

  if (!updated) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  req.log.info({ adminId: req.user!.userId, targetUserId: userId, newRole: role }, "Admin changed user role");
  res.json(updated);
});

// ── DELETE /api/admin/users/:id ───────────────────────────────────────────────
router.delete("/admin/users/:id", async (req, res): Promise<void> => {
  const userId = parseInt(String(req.params.id), 10);

  if (userId === req.user!.userId) {
    res.status(400).json({ error: "You cannot delete your own account" });
    return;
  }

  const [deleted] = await db
    .delete(usersTable)
    .where(eq(usersTable.id, userId))
    .returning({ id: usersTable.id });

  if (!deleted) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  req.log.info({ adminId: req.user!.userId, deletedUserId: userId }, "Admin deleted user");
  res.json({ message: "User deleted" });
});

// ── GET /api/admin/payment-logs ───────────────────────────────────────────────
router.get("/admin/payment-logs", async (req, res): Promise<void> => {
  const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10));
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit ?? "20"), 10)));
  const offset = (page - 1) * limit;
  const status = req.query.status as string | undefined;

  const where = status ? eq(paymentLogsTable.status, status) : undefined;

  const [logs, [{ total }]] = await Promise.all([
    db
      .select()
      .from(paymentLogsTable)
      .where(where)
      .orderBy(desc(paymentLogsTable.createdAt))
      .limit(limit)
      .offset(offset),
    db.select({ total: count() }).from(paymentLogsTable).where(where),
  ]);

  res.json({
    logs: logs.map((l) => ({
      id: l.id,
      orderId: l.orderId,
      actorId: l.actorId,
      recipientId: l.recipientId,
      type: l.type,
      txRef: l.txRef,
      status: l.status,
      amount: parseFloat(l.amount),
      currency: l.currency,
      errorMessage: l.errorMessage ?? null,
      createdAt: l.createdAt.toISOString(),
    })),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  });
});

// ── GET /api/admin/stats ──────────────────────────────────────────────────────
router.get("/admin/stats", async (req, res): Promise<void> => {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const [
    [{ totalUsers }],
    [{ totalOrders }],
    [{ totalProducts }],
    [{ totalRevenue }],
    [{ newUsers30d }],
    [{ newOrders30d }],
    roleBreakdown,
    orderStatusBreakdown,
    paymentStatusBreakdown,
  ] = await Promise.all([
    db.select({ totalUsers: count() }).from(usersTable),
    db.select({ totalOrders: count() }).from(ordersTable),
    db.select({ totalProducts: count() }).from(productsTable),
    db
      .select({ totalRevenue: sql<number>`COALESCE(SUM(CAST(${paymentLogsTable.amount} AS NUMERIC)), 0)` })
      .from(paymentLogsTable)
      .where(eq(paymentLogsTable.status, "success")),
    db
      .select({ newUsers30d: count() })
      .from(usersTable)
      .where(gte(usersTable.createdAt, thirtyDaysAgo)),
    db
      .select({ newOrders30d: count() })
      .from(ordersTable)
      .where(gte(ordersTable.createdAt, thirtyDaysAgo)),
    db
      .select({ role: usersTable.role, count: count() })
      .from(usersTable)
      .groupBy(usersTable.role),
    db
      .select({ status: ordersTable.status, count: count() })
      .from(ordersTable)
      .groupBy(ordersTable.status),
    db
      .select({ status: paymentLogsTable.status, count: count() })
      .from(paymentLogsTable)
      .groupBy(paymentLogsTable.status),
  ]);

  res.json({
    totalUsers,
    totalOrders,
    totalProducts,
    totalRevenue: Number(totalRevenue),
    newUsers30d,
    newOrders30d,
    roleBreakdown,
    orderStatusBreakdown,
    paymentStatusBreakdown,
  });
});

// ── GET /api/admin/deliveries ─────────────────────────────────────────────────
// (kept here so it's properly admin-protected)
router.get("/admin/deliveries", async (req, res): Promise<void> => {
  const activeOrders = await db
    .select({
      id: ordersTable.id,
      status: ordersTable.status,
      buyerId: ordersTable.buyerId,
      farmerId: ordersTable.farmerId,
      transporterId: ordersTable.transporterId,
    })
    .from(ordersTable)
    .where(eq(ordersTable.status, "in_transit"));

  if (activeOrders.length === 0) {
    res.json([]);
    return;
  }

  const orderIds = activeOrders.map((o) => o.id);
  const allUserIds = [
    ...new Set([
      ...activeOrders.map((o) => o.buyerId),
      ...activeOrders.map((o) => o.farmerId),
      ...activeOrders.map((o) => o.transporterId).filter(Boolean) as number[],
    ]),
  ];

  const [users, latestLogs] = await Promise.all([
    db
      .select({ id: usersTable.id, username: usersTable.username })
      .from(usersTable)
      .where(inArray(usersTable.id, allUserIds)),
    db
      .select()
      .from(trackingLogsTable)
      .where(inArray(trackingLogsTable.orderId, orderIds))
      .orderBy(desc(trackingLogsTable.updatedAt)),
  ]);

  const userMap = Object.fromEntries(users.map((u) => [u.id, u.username]));
  const latestByOrder = new Map<number, typeof latestLogs[0]>();
  for (const log of latestLogs) {
    if (!latestByOrder.has(log.orderId)) latestByOrder.set(log.orderId, log);
  }

  const result = activeOrders.map((order) => {
    const lastLog = latestByOrder.get(order.id) ?? null;
    return {
      orderId: order.id,
      status: order.status,
      currentStatus: lastLog?.status ?? null,
      buyerName: userMap[order.buyerId] ?? "Unknown",
      farmerName: userMap[order.farmerId] ?? "Unknown",
      transporterName: order.transporterId ? (userMap[order.transporterId] ?? null) : null,
      transporterId: order.transporterId ?? null,
      lastLocation: lastLog
        ? {
            locationName: lastLog.currentLocationName ?? null,
            latitude: lastLog.latitude ? parseFloat(String(lastLog.latitude)) : null,
            longitude: lastLog.longitude ? parseFloat(String(lastLog.longitude)) : null,
            updatedAt: lastLog.updatedAt.toISOString(),
          }
        : null,
    };
  });

  res.json(result);
});

export default router;
