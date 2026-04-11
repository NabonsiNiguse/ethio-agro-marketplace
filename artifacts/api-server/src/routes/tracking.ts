/**
 * Real-time order tracking
 *
 * PATCH /api/orders/:id/tracking  - transporter updates GPS + status
 * GET   /api/orders/:id/tracking  - buyer/farmer/transporter views full log
 */

import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, ordersTable, trackingLogsTable, usersTable } from "@workspace/db";
import { requireAuth, requireRole } from "../middlewares/auth";

const router: IRouter = Router();

// ── Validation ────────────────────────────────────────────────────────────────

type TrackingStatus = "pending" | "picked_up" | "in_transit" | "delivered";
const VALID_STATUSES: TrackingStatus[] = ["pending", "picked_up", "in_transit", "delivered"];

// Map tracking status → order status (for orders.status column)
const TRACKING_TO_ORDER_STATUS: Record<TrackingStatus, string> = {
  pending:    "assigned",
  picked_up:  "in_transit",
  in_transit: "in_transit",
  delivered:  "delivered",
};

// Enforce forward-only progression
const STATUS_ORDER: TrackingStatus[] = ["pending", "picked_up", "in_transit", "delivered"];

function statusRank(s: TrackingStatus): number {
  return STATUS_ORDER.indexOf(s);
}

function parseBody(body: unknown): {
  status: TrackingStatus;
  currentLocationName?: string;
  latitude?: number;
  longitude?: number;
  notes?: string;
} | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;

  const status = b.status as string;
  if (!VALID_STATUSES.includes(status as TrackingStatus)) return null;

  const lat = b.latitude != null ? Number(b.latitude) : undefined;
  const lng = b.longitude != null ? Number(b.longitude) : undefined;

  if (lat !== undefined && (isNaN(lat) || lat < -90 || lat > 90)) return null;
  if (lng !== undefined && (isNaN(lng) || lng < -180 || lng > 180)) return null;

  return {
    status: status as TrackingStatus,
    currentLocationName: typeof b.currentLocationName === "string" ? b.currentLocationName.trim() || undefined : undefined,
    latitude: lat,
    longitude: lng,
    notes: typeof b.notes === "string" ? b.notes.trim() || undefined : undefined,
  };
}

// ── PATCH /api/orders/:id/tracking ───────────────────────────────────────────

router.patch(
  "/orders/:id/tracking",
  requireAuth,
  requireRole("transporter"),
  async (req, res): Promise<void> => {
    const orderId = parseInt(String(req.params.id), 10);
    if (isNaN(orderId)) {
      res.status(400).json({ error: "Invalid order ID" });
      return;
    }

    const body = parseBody(req.body);
    if (!body) {
      res.status(400).json({
        error: `status is required and must be one of: ${VALID_STATUSES.join(", ")}. latitude/longitude must be valid numbers.`,
      });
      return;
    }

    const transporterId = req.user!.userId;

    // Verify order exists and belongs to this transporter
    const [order] = await db
      .select()
      .from(ordersTable)
      .where(eq(ordersTable.id, orderId));

    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    if (order.transporterId !== transporterId) {
      res.status(403).json({ error: "You are not the assigned transporter for this order" });
      return;
    }

    if (!["assigned", "in_transit"].includes(order.status)) {
      res.status(400).json({
        error: `Cannot update tracking for an order with status '${order.status}'`,
      });
      return;
    }

    // Enforce forward-only status progression
    const lastLog = await db
      .select({ status: trackingLogsTable.status })
      .from(trackingLogsTable)
      .where(eq(trackingLogsTable.orderId, orderId))
      .orderBy(desc(trackingLogsTable.updatedAt))
      .limit(1);

    if (lastLog.length > 0) {
      const lastStatus = lastLog[0].status as TrackingStatus;
      if (statusRank(body.status) < statusRank(lastStatus)) {
        res.status(400).json({
          error: `Cannot move tracking status backwards from '${lastStatus}' to '${body.status}'`,
        });
        return;
      }
    }

    // Insert tracking log
    const [log] = await db
      .insert(trackingLogsTable)
      .values({
        orderId,
        transporterId,
        status: body.status,
        currentLocationName: body.currentLocationName ?? null,
        latitude: body.latitude != null ? String(body.latitude) : null,
        longitude: body.longitude != null ? String(body.longitude) : null,
        notes: body.notes ?? null,
      })
      .returning();

    // Auto-update orders.currentStatus and orders.status
    const newOrderStatus = TRACKING_TO_ORDER_STATUS[body.status];
    const orderUpdate: Record<string, unknown> = {
      currentStatus: body.status,
      status: newOrderStatus,
    };
    if (body.status === "picked_up" && !order.pickedUpAt) {
      orderUpdate.pickedUpAt = new Date();
    }
    if (body.status === "delivered" && !order.deliveredAt) {
      orderUpdate.deliveredAt = new Date();
    }

    await db
      .update(ordersTable)
      .set(orderUpdate)
      .where(eq(ordersTable.id, orderId));

    req.log.info(
      { orderId, transporterId, status: body.status, lat: body.latitude, lng: body.longitude },
      "Tracking updated",
    );

    res.json({
      id: log.id,
      orderId: log.orderId,
      transporterId: log.transporterId,
      status: log.status,
      currentLocationName: log.currentLocationName ?? null,
      latitude: log.latitude ? parseFloat(log.latitude) : null,
      longitude: log.longitude ? parseFloat(log.longitude) : null,
      notes: log.notes ?? null,
      updatedAt: log.updatedAt.toISOString(),
      orderStatus: newOrderStatus,
    });
  },
);

// ── GET /api/orders/:id/tracking ─────────────────────────────────────────────

router.get(
  "/orders/:id/tracking",
  requireAuth,
  async (req, res): Promise<void> => {
    const orderId = parseInt(String(req.params.id), 10);
    if (isNaN(orderId)) {
      res.status(400).json({ error: "Invalid order ID" });
      return;
    }

    const userId = req.user!.userId;
    const role = req.user!.role;

    // Verify the caller has access to this order
    const [order] = await db
      .select()
      .from(ordersTable)
      .where(eq(ordersTable.id, orderId));

    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    const canView =
      order.buyerId === userId ||
      order.farmerId === userId ||
      (role === "transporter" && order.transporterId === userId) ||
      role === "admin";

    if (!canView) {
      res.status(403).json({ error: "Access denied" });
      return;
    }

    const logs = await db
      .select({
        log: trackingLogsTable,
        transporter: {
          username: usersTable.username,
        },
      })
      .from(trackingLogsTable)
      .leftJoin(usersTable, eq(trackingLogsTable.transporterId, usersTable.id))
      .where(eq(trackingLogsTable.orderId, orderId))
      .orderBy(desc(trackingLogsTable.updatedAt));

    res.json(
      logs.map((r) => ({
        id: r.log.id,
        orderId: r.log.orderId,
        transporterId: r.log.transporterId,
        transporterName: r.transporter?.username ?? "Unknown",
        status: r.log.status,
        currentLocationName: r.log.currentLocationName ?? null,
        latitude: r.log.latitude ? parseFloat(r.log.latitude) : null,
        longitude: r.log.longitude ? parseFloat(r.log.longitude) : null,
        notes: r.log.notes ?? null,
        updatedAt: r.log.updatedAt.toISOString(),
      })),
    );
  },
);

export default router;
