import { Router, type IRouter } from "express";
import { eq, and, or, desc, count, sql } from "drizzle-orm";
import {
  db,
  ordersTable,
  usersTable,
  productsTable,
} from "@workspace/db";
import {
  CreateOrderBody,
  GetOrderParams,
  AssignTransporterParams,
  AssignTransporterBody,
  UpdateOrderStatusParams,
  UpdateOrderStatusBody,
  ListOrdersQueryParams,
} from "@workspace/api-zod";
import { requireAuth, requireRole } from "../middlewares/auth";

const router: IRouter = Router();

function isoOrNull(d: Date | null | undefined): string | null {
  return d ? d.toISOString() : null;
}

function formatOrder(
  order: {
    id: number;
    buyerId: number;
    farmerId: number;
    productId: number;
    quantity: string;
    totalPrice: string;
    status: string;
    notes: string | null;
    deliveryAddress: string | null;
    transporterId: number | null;
    pickedUpAt: Date | null;
    deliveredAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  },
  buyer: { id: number; username: string; location: string | null } | null,
  farmer: { id: number; username: string; location: string | null } | null,
  product: { id: number; name: string; imageUrl: string | null; unit: string } | null,
  transporter: { id: number; username: string; location: string | null } | null,
) {
  return {
    id: order.id,
    buyerId: order.buyerId,
    farmerId: order.farmerId,
    productId: order.productId,
    quantity: parseFloat(order.quantity),
    totalPrice: parseFloat(order.totalPrice),
    status: order.status,
    notes: order.notes ?? null,
    deliveryAddress: order.deliveryAddress ?? null,
    transporterId: order.transporterId ?? null,
    pickedUpAt: isoOrNull(order.pickedUpAt),
    deliveredAt: isoOrNull(order.deliveredAt),
    buyer: buyer ?? { id: order.buyerId, username: "Unknown", location: null },
    farmer: farmer ?? { id: order.farmerId, username: "Unknown", location: null },
    product: product ?? { id: order.productId, name: "Unknown", imageUrl: null, unit: "kg" },
    transporter: transporter ?? null,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
  };
}

async function fetchOrderWithRelations(orderId: number) {
  const [order] = await db
    .select()
    .from(ordersTable)
    .where(eq(ordersTable.id, orderId));

  if (!order) return null;

  const [buyer] = await db
    .select({ id: usersTable.id, username: usersTable.username, location: usersTable.location })
    .from(usersTable)
    .where(eq(usersTable.id, order.buyerId));

  const [farmer] = await db
    .select({ id: usersTable.id, username: usersTable.username, location: usersTable.location })
    .from(usersTable)
    .where(eq(usersTable.id, order.farmerId));

  const [product] = await db
    .select({ id: productsTable.id, name: productsTable.name, imageUrl: productsTable.imageUrl, unit: productsTable.unit })
    .from(productsTable)
    .where(eq(productsTable.id, order.productId));

  let transporter = null;
  if (order.transporterId) {
    const [t] = await db
      .select({ id: usersTable.id, username: usersTable.username, location: usersTable.location })
      .from(usersTable)
      .where(eq(usersTable.id, order.transporterId));
    transporter = t ?? null;
  }

  return formatOrder(order, buyer ?? null, farmer ?? null, product ?? null, transporter);
}

router.get("/orders", requireAuth, async (req, res): Promise<void> => {
  const parsed = ListOrdersQueryParams.safeParse(req.query);
  const page = parsed.success ? (parsed.data.page ?? 1) : 1;
  const limit = parsed.success ? (parsed.data.limit ?? 20) : 20;
  const statusFilter = parsed.success ? parsed.data.status : undefined;
  const offset = (page - 1) * limit;

  const userId = req.user!.userId;
  const role = req.user!.role;

  const conditions = [];

  if (role === "buyer") {
    conditions.push(eq(ordersTable.buyerId, userId));
  } else if (role === "farmer") {
    conditions.push(eq(ordersTable.farmerId, userId));
  } else if (role === "transporter") {
    conditions.push(eq(ordersTable.transporterId, userId));
  }

  if (statusFilter) {
    conditions.push(eq(ordersTable.status, statusFilter));
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const [totalRow] = await db
    .select({ cnt: count() })
    .from(ordersTable)
    .where(where);

  const total = Number(totalRow?.cnt ?? 0);

  const rows = await db
    .select()
    .from(ordersTable)
    .where(where)
    .orderBy(desc(ordersTable.createdAt))
    .limit(limit)
    .offset(offset);

  const orders = await Promise.all(rows.map(async (order) => {
    const [buyer] = await db
      .select({ id: usersTable.id, username: usersTable.username, location: usersTable.location })
      .from(usersTable).where(eq(usersTable.id, order.buyerId));
    const [farmer] = await db
      .select({ id: usersTable.id, username: usersTable.username, location: usersTable.location })
      .from(usersTable).where(eq(usersTable.id, order.farmerId));
    const [product] = await db
      .select({ id: productsTable.id, name: productsTable.name, imageUrl: productsTable.imageUrl, unit: productsTable.unit })
      .from(productsTable).where(eq(productsTable.id, order.productId));
    let transporter = null;
    if (order.transporterId) {
      const [t] = await db
        .select({ id: usersTable.id, username: usersTable.username, location: usersTable.location })
        .from(usersTable).where(eq(usersTable.id, order.transporterId));
      transporter = t ?? null;
    }
    return formatOrder(order, buyer ?? null, farmer ?? null, product ?? null, transporter);
  }));

  res.json({ orders, total, page, limit, totalPages: Math.ceil(total / limit) });
});

router.post("/orders", requireAuth, requireRole("buyer"), async (req, res): Promise<void> => {
  const parsed = CreateOrderBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const buyerId = req.user!.userId;
  const { productId, quantity, notes, deliveryAddress } = parsed.data;

  const [product] = await db
    .select()
    .from(productsTable)
    .where(eq(productsTable.id, productId));

  if (!product) {
    res.status(400).json({ error: "Product not found" });
    return;
  }

  if (parseFloat(product.quantity) < quantity) {
    res.status(400).json({ error: `Insufficient stock. Available: ${product.quantity} ${product.unit}` });
    return;
  }

  const totalPrice = parseFloat(product.price) * quantity;

  const [order] = await db
    .insert(ordersTable)
    .values({
      buyerId,
      farmerId: product.farmerId,
      productId,
      quantity: String(quantity),
      totalPrice: String(totalPrice),
      notes: notes ?? null,
      deliveryAddress: deliveryAddress ?? null,
    })
    .returning();

  req.log.info({ orderId: order.id, buyerId, productId }, "Order created");

  const formatted = await fetchOrderWithRelations(order.id);
  res.status(201).json(formatted);
});

router.get("/orders/transport/dashboard", requireAuth, requireRole("transporter"), async (req, res): Promise<void> => {
  const transporterId = req.user!.userId;

  const [assigned] = await db
    .select({ cnt: count() })
    .from(ordersTable)
    .where(eq(ordersTable.transporterId, transporterId));

  const [inTransit] = await db
    .select({ cnt: count() })
    .from(ordersTable)
    .where(and(eq(ordersTable.transporterId, transporterId), eq(ordersTable.status, "in_transit")));

  const [delivered] = await db
    .select({ cnt: count() })
    .from(ordersTable)
    .where(and(eq(ordersTable.transporterId, transporterId), eq(ordersTable.status, "delivered")));

  const [pending] = await db
    .select({ cnt: count() })
    .from(ordersTable)
    .where(and(eq(ordersTable.transporterId, transporterId), eq(ordersTable.status, "assigned")));

  const recent = await db
    .select()
    .from(ordersTable)
    .where(eq(ordersTable.transporterId, transporterId))
    .orderBy(desc(ordersTable.updatedAt))
    .limit(10);

  const recentFormatted = await Promise.all(recent.map(async (order) => {
    const [buyer] = await db
      .select({ id: usersTable.id, username: usersTable.username, location: usersTable.location })
      .from(usersTable).where(eq(usersTable.id, order.buyerId));
    const [farmer] = await db
      .select({ id: usersTable.id, username: usersTable.username, location: usersTable.location })
      .from(usersTable).where(eq(usersTable.id, order.farmerId));
    const [product] = await db
      .select({ id: productsTable.id, name: productsTable.name, imageUrl: productsTable.imageUrl, unit: productsTable.unit })
      .from(productsTable).where(eq(productsTable.id, order.productId));
    const [t] = await db
      .select({ id: usersTable.id, username: usersTable.username, location: usersTable.location })
      .from(usersTable).where(eq(usersTable.id, transporterId));
    return formatOrder(order, buyer ?? null, farmer ?? null, product ?? null, t ?? null);
  }));

  res.json({
    totalAssigned: Number(assigned?.cnt ?? 0),
    inTransit: Number(inTransit?.cnt ?? 0),
    delivered: Number(delivered?.cnt ?? 0),
    pending: Number(pending?.cnt ?? 0),
    recentAssignments: recentFormatted,
  });
});

router.get("/orders/:id", requireAuth, async (req, res): Promise<void> => {
  const params = GetOrderParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const userId = req.user!.userId;
  const role = req.user!.role;

  const formatted = await fetchOrderWithRelations(params.data.id);
  if (!formatted) {
    res.status(404).json({ error: "Order not found" });
    return;
  }

  const canView =
    role === "transporter" && formatted.transporterId === userId ||
    formatted.buyerId === userId ||
    formatted.farmerId === userId;

  if (!canView) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  res.json(formatted);
});

router.post("/orders/:id/assign", requireAuth, async (req, res): Promise<void> => {
  const params = AssignTransporterParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = AssignTransporterBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const userId = req.user!.userId;
  const role = req.user!.role;

  const [order] = await db
    .select()
    .from(ordersTable)
    .where(eq(ordersTable.id, params.data.id));

  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }

  if (role !== "farmer" || order.farmerId !== userId) {
    res.status(403).json({ error: "Only the farmer who owns this order can assign a transporter" });
    return;
  }

  if (order.transporterId) {
    res.status(400).json({ error: "A transporter is already assigned to this order" });
    return;
  }

  if (!["confirmed"].includes(order.status)) {
    res.status(400).json({ error: `Cannot assign transporter to order with status: ${order.status}` });
    return;
  }

  const [transporter] = await db
    .select()
    .from(usersTable)
    .where(and(eq(usersTable.id, parsed.data.transporterId), eq(usersTable.role, "transporter")));

  if (!transporter) {
    res.status(400).json({ error: "Transporter not found or user is not a transporter" });
    return;
  }

  await db
    .update(ordersTable)
    .set({ transporterId: transporter.id, status: "assigned" })
    .where(eq(ordersTable.id, order.id));

  req.log.info({ orderId: order.id, transporterId: transporter.id }, "Transporter assigned");

  const formatted = await fetchOrderWithRelations(order.id);
  res.json(formatted);
});

router.patch("/orders/:id/status", requireAuth, async (req, res): Promise<void> => {
  const params = UpdateOrderStatusParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateOrderStatusBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const userId = req.user!.userId;
  const role = req.user!.role;
  const newStatus = parsed.data.status;

  const [order] = await db
    .select()
    .from(ordersTable)
    .where(eq(ordersTable.id, params.data.id));

  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }

  const farmerAllowed = ["confirmed", "cancelled"];
  const transporterAllowed = ["in_transit", "delivered"];
  const buyerAllowed = ["cancelled"];

  let canUpdate = false;
  if (role === "farmer" && order.farmerId === userId && farmerAllowed.includes(newStatus)) {
    canUpdate = true;
  } else if (role === "transporter" && order.transporterId === userId && transporterAllowed.includes(newStatus)) {
    canUpdate = true;
  } else if (role === "buyer" && order.buyerId === userId && buyerAllowed.includes(newStatus) && order.status === "pending") {
    canUpdate = true;
  }

  if (!canUpdate) {
    res.status(403).json({ error: "Not authorized to set this status" });
    return;
  }

  const updateData: Record<string, unknown> = { status: newStatus };
  if (parsed.data.notes) updateData.notes = parsed.data.notes;
  if (newStatus === "in_transit") updateData.pickedUpAt = new Date();
  if (newStatus === "delivered") updateData.deliveredAt = new Date();

  await db
    .update(ordersTable)
    .set(updateData)
    .where(eq(ordersTable.id, order.id));

  req.log.info({ orderId: order.id, newStatus }, "Order status updated");

  const formatted = await fetchOrderWithRelations(order.id);
  res.json(formatted);
});

export default router;
