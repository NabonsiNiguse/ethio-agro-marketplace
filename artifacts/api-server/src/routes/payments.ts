/**
 * Escrow & Payout Splitting — Chapa Integration
 *
 * POST /api/payments/initialize        — buyer initiates checkout
 * POST /api/payments/webhook           — Chapa webhook (payment confirmed)
 * POST /api/orders/:id/confirm         — buyer confirms delivery → triggers payouts
 */

import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, ordersTable, usersTable, paymentLogsTable } from "@workspace/db";
import { requireAuth, requireRole } from "../middlewares/auth";
import {
  chapaInitialize,
  chapaTransfer,
  chapaVerify,
  verifyChapaWebhookSignature,
  sendSmsNotification,
} from "../lib/chapa";
import { logger } from "../lib/logger";

const router: IRouter = Router();

// ── Payout split constants ────────────────────────────────────────────────────
const FARMER_SHARE     = 0.90;  // 90%
const TRANSPORTER_SHARE = 0.07; // 7%
// Platform keeps 3% — no transfer needed, stays in Chapa account

// ── Helpers ───────────────────────────────────────────────────────────────────

function generateTxRef(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

// Notify admin via logger (replace with email/Slack in production)
function notifyAdmin(message: string, context: Record<string, unknown>): void {
  logger.error({ ...context, adminAlert: true }, `[ADMIN ALERT] ${message}`);
}

// ── POST /api/payments/initialize ────────────────────────────────────────────

router.post("/payments/initialize", requireAuth, requireRole("buyer"), async (req, res): Promise<void> => {
  const orderId = parseInt(String(req.body?.orderId), 10);
  if (isNaN(orderId)) {
    res.status(400).json({ error: "orderId is required" });
    return;
  }

  const buyerId = req.user!.userId;

  const [order] = await db
    .select()
    .from(ordersTable)
    .where(and(eq(ordersTable.id, orderId), eq(ordersTable.buyerId, buyerId)));

  if (!order) {
    res.status(404).json({ error: "Order not found or does not belong to you" });
    return;
  }

  if (!["confirmed", "assigned"].includes(order.status)) {
    res.status(400).json({ error: `Cannot pay for an order with status '${order.status}'. Order must be confirmed first.` });
    return;
  }

  if (order.paymentStatus === "paid_escrow" || order.paymentStatus === "payout_done") {
    res.status(400).json({ error: "This order has already been paid" });
    return;
  }

  const [buyer] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, buyerId));

  if (!buyer) {
    res.status(404).json({ error: "Buyer not found" });
    return;
  }

  const totalAmount = parseFloat(order.totalPrice);
  const transportFee = order.transportFee ? parseFloat(order.transportFee) : 0;
  const grandTotal = round2(totalAmount + transportFee);

  const txRef = generateTxRef(`agro-order-${orderId}`);

  // Log the initialize attempt
  await db.insert(paymentLogsTable).values({
    orderId,
    actorId: buyerId,
    type: "initialize",
    txRef,
    status: "pending",
    amount: String(grandTotal),
    currency: "ETB",
    chapaResponse: null,
  });

  let checkoutUrl: string;
  try {
    const result = await chapaInitialize({
      amount: grandTotal,
      email: buyer.email,
      firstName: buyer.username.split(" ")[0] ?? buyer.username,
      lastName: buyer.username.split(" ").slice(1).join(" ") || "-",
      txRef,
      callbackUrl: `${process.env.API_BASE_URL ?? ""}/api/payments/webhook`,
      returnUrl: `${process.env.FRONTEND_URL ?? ""}/orders/${orderId}`,
      meta: { order_id: orderId, buyer_id: buyerId },
    });
    checkoutUrl = result.checkoutUrl;
  } catch (err: any) {
    await db.update(paymentLogsTable)
      .set({ status: "failed", errorMessage: err.message })
      .where(eq(paymentLogsTable.txRef, txRef));
    res.status(502).json({ error: `Payment initialization failed: ${err.message}` });
    return;
  }

  // Update order
  await db.update(ordersTable)
    .set({ paymentStatus: "payment_pending", chapaTxRef: txRef, chapaCheckoutUrl: checkoutUrl })
    .where(eq(ordersTable.id, orderId));

  // Update log with checkout URL
  await db.update(paymentLogsTable)
    .set({ chapaResponse: { checkoutUrl } })
    .where(eq(paymentLogsTable.txRef, txRef));

  req.log.info({ orderId, txRef, grandTotal }, "Payment initialized");

  res.json({ checkoutUrl, txRef, amount: grandTotal, currency: "ETB" });
});

// ── POST /api/payments/webhook ────────────────────────────────────────────────
// Must be registered BEFORE express.json() middleware so we can read raw body.
// In app.ts, mount this router before the json middleware, or use express.raw here.

router.post(
  "/payments/webhook",
  // Read raw body for signature verification
  (req, res, next) => {
    let raw = "";
    req.on("data", (chunk) => { raw += chunk; });
    req.on("end", () => {
      (req as any).rawBody = raw;
      try { req.body = JSON.parse(raw); } catch { req.body = {}; }
      next();
    });
  },
  async (req, res): Promise<void> => {
    const signature = String(req.headers["x-chapa-signature"] ?? "");
    const rawBody: string = (req as any).rawBody ?? "";

    // Verify signature
    if (!verifyChapaWebhookSignature(rawBody, signature)) {
      logger.warn({ signature }, "Chapa webhook: invalid signature");
      res.status(401).json({ error: "Invalid webhook signature" });
      return;
    }

    const payload = req.body as {
      event?: string;
      tx_ref?: string;
      status?: string;
      amount?: string;
      [key: string]: unknown;
    };

    const txRef = payload.tx_ref;
    const status = payload.status;

    if (!txRef) {
      res.status(400).json({ error: "Missing tx_ref" });
      return;
    }

    // Idempotency — skip if already processed
    const [existingLog] = await db
      .select()
      .from(paymentLogsTable)
      .where(eq(paymentLogsTable.txRef, txRef));

    if (existingLog?.status === "success") {
      logger.info({ txRef }, "Webhook already processed — skipping");
      res.json({ received: true });
      return;
    }

    // Find the order by tx_ref
    const [order] = await db
      .select()
      .from(ordersTable)
      .where(eq(ordersTable.chapaTxRef, txRef));

    if (!order) {
      logger.warn({ txRef }, "Webhook: no order found for tx_ref");
      res.status(404).json({ error: "Order not found for this tx_ref" });
      return;
    }

    if (status === "success") {
      // Double-verify with Chapa API
      let verified;
      try {
        verified = await chapaVerify(txRef);
      } catch (err: any) {
        logger.error({ txRef, err: err.message }, "Chapa verify failed");
        res.status(502).json({ error: "Could not verify payment" });
        return;
      }

      if (verified.status !== "success") {
        logger.warn({ txRef, verified }, "Webhook says success but verify disagrees");
        res.status(400).json({ error: "Payment verification failed" });
        return;
      }

      // Update order to PAID_ESCROW
      await db.update(ordersTable)
        .set({ paymentStatus: "paid_escrow", paidAt: new Date() })
        .where(eq(ordersTable.id, order.id));

      // Update payment log
      await db.update(paymentLogsTable)
        .set({ status: "success", chapaResponse: payload })
        .where(eq(paymentLogsTable.txRef, txRef));

      // Notify farmer via SMS
      const [farmer] = await db
        .select()
        .from(usersTable)
        .where(eq(usersTable.id, order.farmerId));

      sendSmsNotification(
        farmer?.phone ?? null,
        `AgroEthiopia: Payment of ${verified.amount} ETB received for Order #${order.id}. Funds are held in escrow until delivery is confirmed.`,
      );

      logger.info({ orderId: order.id, txRef, amount: verified.amount }, "Payment confirmed — escrow held");
    } else {
      // Payment failed or cancelled
      await db.update(paymentLogsTable)
        .set({ status: "failed", chapaResponse: payload })
        .where(eq(paymentLogsTable.txRef, txRef));

      await db.update(ordersTable)
        .set({ paymentStatus: "unpaid" })
        .where(eq(ordersTable.id, order.id));

      logger.info({ orderId: order.id, txRef, status }, "Payment failed/cancelled");
    }

    res.json({ received: true });
  },
);

// ── POST /api/orders/:id/confirm — buyer confirms delivery → trigger payouts ──

router.post("/orders/:id/confirm", requireAuth, requireRole("buyer"), async (req, res): Promise<void> => {
  const orderId = parseInt(String(req.params.id), 10);
  if (isNaN(orderId)) {
    res.status(400).json({ error: "Invalid order ID" });
    return;
  }

  const buyerId = req.user!.userId;

  const [order] = await db
    .select()
    .from(ordersTable)
    .where(and(eq(ordersTable.id, orderId), eq(ordersTable.buyerId, buyerId)));

  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }

  // Must be in_transit and paid_escrow
  if (order.status !== "in_transit") {
    res.status(400).json({ error: `Order must be in_transit to confirm delivery. Current status: ${order.status}` });
    return;
  }

  if (order.paymentStatus !== "paid_escrow") {
    res.status(400).json({ error: `Payment must be in escrow before confirming delivery. Current payment status: ${order.paymentStatus}` });
    return;
  }

  // Idempotency — don't double-pay
  if ((order.paymentStatus as string) === "payout_done") {
    res.status(400).json({ error: "Payouts have already been processed for this order" });
    return;
  }

  const totalAmount = parseFloat(order.totalPrice);
  const transportFee = order.transportFee ? parseFloat(order.transportFee) : 0;
  const grandTotal = round2(totalAmount + transportFee);

  const farmerAmount = round2(grandTotal * FARMER_SHARE);
  const transporterAmount = order.transporterId ? round2(grandTotal * TRANSPORTER_SHARE) : 0;

  // Mark as processing to prevent race conditions
  await db.update(ordersTable)
    .set({ paymentStatus: "payout_processing", status: "delivered", deliveredAt: new Date() })
    .where(eq(ordersTable.id, orderId));

  const errors: string[] = [];

  // ── Farmer payout ──────────────────────────────────────────────────────────
  const [farmer] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, order.farmerId));

  const farmerTxRef = generateTxRef(`payout-farmer-${orderId}`);

  if (!farmer?.chapaAccountNumber || !farmer?.chapaBankCode) {
    const errMsg = `Farmer (ID ${order.farmerId}) has no bank account configured`;
    errors.push(errMsg);
    notifyAdmin("Farmer payout failed — missing bank details", { orderId, farmerId: order.farmerId });

    await db.insert(paymentLogsTable).values({
      orderId,
      actorId: buyerId,
      type: "transfer_farmer",
      txRef: farmerTxRef,
      status: "failed",
      amount: String(farmerAmount),
      recipientId: order.farmerId,
      errorMessage: errMsg,
    });
  } else {
    await db.insert(paymentLogsTable).values({
      orderId,
      actorId: buyerId,
      type: "transfer_farmer",
      txRef: farmerTxRef,
      status: "pending",
      amount: String(farmerAmount),
      recipientId: order.farmerId,
      idempotencyKey: farmerTxRef,
    });

    try {
      const result = await chapaTransfer({
        accountName: farmer.chapaAccountName ?? farmer.username,
        accountNumber: farmer.chapaAccountNumber,
        bankCode: farmer.chapaBankCode,
        amount: farmerAmount,
        reference: farmerTxRef,
        beneficiaryName: farmer.chapaAccountName ?? farmer.username,
      });

      await db.update(paymentLogsTable)
        .set({ status: "success", chapaResponse: result })
        .where(eq(paymentLogsTable.txRef, farmerTxRef));

      sendSmsNotification(
        farmer.phone ?? null,
        `AgroEthiopia: ${farmerAmount.toLocaleString()} ETB has been transferred to your account for Order #${orderId}. Thank you!`,
      );

      logger.info({ orderId, farmerId: order.farmerId, amount: farmerAmount }, "Farmer payout success");
    } catch (err: any) {
      await db.update(paymentLogsTable)
        .set({ status: "failed", errorMessage: err.message })
        .where(eq(paymentLogsTable.txRef, farmerTxRef));

      errors.push(`Farmer transfer failed: ${err.message}`);
      notifyAdmin("Farmer payout failed", { orderId, farmerId: order.farmerId, error: err.message });
    }
  }

  // ── Transporter payout ─────────────────────────────────────────────────────
  if (order.transporterId && transporterAmount > 0) {
    const [transporter] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, order.transporterId));

    const transporterTxRef = generateTxRef(`payout-transporter-${orderId}`);

    if (!transporter?.chapaAccountNumber || !transporter?.chapaBankCode) {
      const errMsg = `Transporter (ID ${order.transporterId}) has no bank account configured`;
      errors.push(errMsg);
      notifyAdmin("Transporter payout failed — missing bank details", { orderId, transporterId: order.transporterId });

      await db.insert(paymentLogsTable).values({
        orderId,
        actorId: buyerId,
        type: "transfer_transporter",
        txRef: transporterTxRef,
        status: "failed",
        amount: String(transporterAmount),
        recipientId: order.transporterId,
        errorMessage: errMsg,
      });
    } else {
      await db.insert(paymentLogsTable).values({
        orderId,
        actorId: buyerId,
        type: "transfer_transporter",
        txRef: transporterTxRef,
        status: "pending",
        amount: String(transporterAmount),
        recipientId: order.transporterId,
        idempotencyKey: transporterTxRef,
      });

      try {
        const result = await chapaTransfer({
          accountName: transporter.chapaAccountName ?? transporter.username,
          accountNumber: transporter.chapaAccountNumber,
          bankCode: transporter.chapaBankCode,
          amount: transporterAmount,
          reference: transporterTxRef,
          beneficiaryName: transporter.chapaAccountName ?? transporter.username,
        });

        await db.update(paymentLogsTable)
          .set({ status: "success", chapaResponse: result })
          .where(eq(paymentLogsTable.txRef, transporterTxRef));

        sendSmsNotification(
          transporter.phone ?? null,
          `AgroEthiopia: ${transporterAmount.toLocaleString()} ETB has been transferred to your account for delivering Order #${orderId}.`,
        );

        logger.info({ orderId, transporterId: order.transporterId, amount: transporterAmount }, "Transporter payout success");
      } catch (err: any) {
        await db.update(paymentLogsTable)
          .set({ status: "failed", errorMessage: err.message })
          .where(eq(paymentLogsTable.txRef, transporterTxRef));

        errors.push(`Transporter transfer failed: ${err.message}`);
        notifyAdmin("Transporter payout failed", { orderId, transporterId: order.transporterId, error: err.message });
      }
    }
  }

  // Mark payout complete (even if some transfers failed — admin is notified)
  const finalPaymentStatus = errors.length === 0 ? "payout_done" : "payout_processing";
  await db.update(ordersTable)
    .set({
      paymentStatus: finalPaymentStatus,
      payoutCompletedAt: errors.length === 0 ? new Date() : null,
    })
    .where(eq(ordersTable.id, orderId));

  const platformCommission = round2(grandTotal * 0.03);

  logger.info({
    orderId,
    grandTotal,
    farmerAmount,
    transporterAmount,
    platformCommission,
    errors,
  }, "Payout split completed");

  res.json({
    orderId,
    status: errors.length === 0 ? "payout_done" : "payout_partial",
    split: {
      grandTotal,
      farmer: { amount: farmerAmount, share: "90%" },
      transporter: { amount: transporterAmount, share: "7%" },
      platform: { amount: platformCommission, share: "3%" },
    },
    errors: errors.length > 0 ? errors : undefined,
  });
});

// ── GET /api/payments/logs/:orderId — view payment history for an order ───────

router.get("/payments/logs/:orderId", requireAuth, async (req, res): Promise<void> => {
  const orderId = parseInt(String(req.params.orderId), 10);
  if (isNaN(orderId)) {
    res.status(400).json({ error: "Invalid order ID" });
    return;
  }

  const userId = req.user!.userId;
  const role = req.user!.role;

  // Verify access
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
    (role === "transporter" && order.transporterId === userId);

  if (!canView) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const logs = await db
    .select()
    .from(paymentLogsTable)
    .where(eq(paymentLogsTable.orderId, orderId));

  res.json(
    logs.map((l) => ({
      id: l.id,
      type: l.type,
      txRef: l.txRef,
      status: l.status,
      amount: parseFloat(l.amount),
      currency: l.currency,
      recipientId: l.recipientId ?? null,
      errorMessage: l.errorMessage ?? null,
      createdAt: l.createdAt.toISOString(),
    })),
  );
});

export default router;
