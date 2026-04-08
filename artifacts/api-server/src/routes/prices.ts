/**
 * /api/prices — official price registry management
 *
 * GET  /api/prices                  — list active official prices (public)
 * GET  /api/prices/transport        — list active transport rates (public)
 * POST /api/prices/sync             — admin: upsert official prices from payload
 * POST /api/prices/transport/sync   — admin: upsert transport rates from payload
 * GET  /api/prices/audit            — admin: view price audit log
 */

import { Router, type IRouter } from "express";
import { eq, desc, and } from "drizzle-orm";
import { db, officialPricesTable, transportRatesTable, priceAuditLogTable } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";
import { seedDefaultPricesIfEmpty } from "../lib/price-service";

const router: IRouter = Router();

// ── Inline body validators (no extra zod dependency needed) ─────────────────

type SyncPriceEntry = {
  category: string; productName?: string; unit: string;
  minPrice: number; maxPrice: number; referencePrice: number;
  source?: string; sourceRef?: string; effectiveFrom?: string; effectiveTo?: string;
};
type SyncRateEntry = {
  fromRegion?: string; toRegion?: string;
  baseFee: number; ratePerKm: number; minFee: number; maxFee?: number;
  source?: string; sourceRef?: string; effectiveFrom?: string; effectiveTo?: string;
};

function parseSyncPricesBody(body: unknown): { success: true; data: { prices: SyncPriceEntry[] } } | { success: false; error: string } {
  if (!body || typeof body !== "object" || !Array.isArray((body as any).prices))
    return { success: false, error: "Body must have a 'prices' array" };
  return { success: true, data: body as any };
}

function parseSyncRatesBody(body: unknown): { success: true; data: { rates: SyncRateEntry[] } } | { success: false; error: string } {
  if (!body || typeof body !== "object" || !Array.isArray((body as any).rates))
    return { success: false, error: "Body must have a 'rates' array" };
  return { success: true, data: body as any };
}

// Simple admin guard — in production replace with a proper admin role check
function requireAdmin(req: any, res: any, next: any) {
  if (!req.user) { res.status(401).json({ error: "Authentication required" }); return; }
  const adminEmails = (process.env.ADMIN_EMAILS ?? "").split(",").map((e: string) => e.trim()).filter(Boolean);
  if (adminEmails.length > 0 && !adminEmails.includes(req.user.email)) {
    res.status(403).json({ error: "Admin access required" });
    return;
  }
  next();
}
// ---------------------------------------------------------------------------
// Public: list active official prices
// ---------------------------------------------------------------------------

router.get("/prices", async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(officialPricesTable)
    .where(eq(officialPricesTable.isActive, true))
    .orderBy(officialPricesTable.category, officialPricesTable.unit);

  res.json(
    rows.map((r) => ({
      id: r.id,
      category: r.category,
      productName: r.productName ?? null,
      unit: r.unit,
      minPrice: parseFloat(r.minPrice),
      maxPrice: parseFloat(r.maxPrice),
      referencePrice: parseFloat(r.referencePrice),
      source: r.source ?? "government",
      sourceRef: r.sourceRef ?? null,
      effectiveFrom: r.effectiveFrom.toISOString(),
      effectiveTo: r.effectiveTo?.toISOString() ?? null,
    })),
  );
});

// ---------------------------------------------------------------------------
// Public: list active transport rates
// ---------------------------------------------------------------------------

router.get("/prices/transport", async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(transportRatesTable)
    .where(eq(transportRatesTable.isActive, true))
    .orderBy(transportRatesTable.fromRegion, transportRatesTable.toRegion);

  res.json(
    rows.map((r) => ({
      id: r.id,
      fromRegion: r.fromRegion ?? null,
      toRegion: r.toRegion ?? null,
      baseFee: parseFloat(r.baseFee),
      ratePerKm: parseFloat(r.ratePerKm),
      minFee: parseFloat(r.minFee),
      maxFee: r.maxFee ? parseFloat(r.maxFee) : null,
      source: r.source ?? "government",
      sourceRef: r.sourceRef ?? null,
      effectiveFrom: r.effectiveFrom.toISOString(),
      effectiveTo: r.effectiveTo?.toISOString() ?? null,
    })),
  );
});

// ---------------------------------------------------------------------------
// Admin: sync official product prices
// ---------------------------------------------------------------------------

router.post("/prices/sync", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const parsed = parseSyncPricesBody(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error }); return; }

  const results: Array<{ category: string; unit: string; action: string }> = [];

  for (const p of parsed.data.prices) {
    await db
      .update(officialPricesTable)
      .set({ isActive: false })
      .where(
        and(
          eq(officialPricesTable.category, p.category),
          eq(officialPricesTable.unit, p.unit),
          eq(officialPricesTable.isActive, true),
        ),
      );

    await db.insert(officialPricesTable).values({
      category: p.category,
      productName: p.productName ?? null,
      unit: p.unit,
      minPrice: String(p.minPrice),
      maxPrice: String(p.maxPrice),
      referencePrice: String(p.referencePrice),
      source: p.source ?? "government",
      sourceRef: p.sourceRef ?? null,
      isActive: true,
      effectiveFrom: p.effectiveFrom ? new Date(p.effectiveFrom) : new Date(),
      effectiveTo: p.effectiveTo ? new Date(p.effectiveTo) : null,
    });

    results.push({ category: p.category, unit: p.unit, action: "upserted" });
  }

  req.log.info({ count: results.length }, "Official prices synced");
  res.json({ synced: results.length, results });
});

// ---------------------------------------------------------------------------
// Admin: sync transport rates
// ---------------------------------------------------------------------------

router.post("/prices/transport/sync", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const parsed = parseSyncRatesBody(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error }); return; }

  let count = 0;
  for (const r of parsed.data.rates) {
    // Deactivate existing matching rate
    await db
      .update(transportRatesTable)
      .set({ isActive: false })
      .where(eq(transportRatesTable.isActive, true));

    await db.insert(transportRatesTable).values({
      fromRegion: r.fromRegion ?? null,
      toRegion: r.toRegion ?? null,
      baseFee: String(r.baseFee),
      ratePerKm: String(r.ratePerKm),
      minFee: String(r.minFee),
      maxFee: r.maxFee != null ? String(r.maxFee) : null,
      source: r.source ?? "government",
      sourceRef: r.sourceRef ?? null,
      isActive: true,
      effectiveFrom: r.effectiveFrom ? new Date(r.effectiveFrom) : new Date(),
      effectiveTo: r.effectiveTo ? new Date(r.effectiveTo) : null,
    });
    count++;
  }

  req.log.info({ count }, "Transport rates synced");
  res.json({ synced: count });
});

// ---------------------------------------------------------------------------
// Admin: seed defaults (idempotent)
// ---------------------------------------------------------------------------

router.post("/prices/seed", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  await seedDefaultPricesIfEmpty();
  res.json({ message: "Default prices seeded (skipped if already present)" });
});

// ---------------------------------------------------------------------------
// Admin: audit log
// ---------------------------------------------------------------------------

router.get("/prices/audit", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const page = parseInt(String(req.query.page ?? "1"), 10);
  const limit = Math.min(parseInt(String(req.query.limit ?? "50"), 10), 200);
  const offset = (page - 1) * limit;

  const rows = await db
    .select()
    .from(priceAuditLogTable)
    .orderBy(desc(priceAuditLogTable.createdAt))
    .limit(limit)
    .offset(offset);

  res.json(
    rows.map((r) => ({
      id: r.id,
      entityType: r.entityType,
      entityId: r.entityId,
      actorId: r.actorId ?? null,
      action: r.action,
      appliedPrice: parseFloat(r.appliedPrice),
      officialPriceId: r.officialPriceId ?? null,
      priceSource: r.priceSource,
      priceSourceRef: r.priceSourceRef ?? null,
      minAllowed: r.minAllowed ? parseFloat(r.minAllowed) : null,
      maxAllowed: r.maxAllowed ? parseFloat(r.maxAllowed) : null,
      metadata: r.metadata ? JSON.parse(r.metadata) : null,
      createdAt: r.createdAt.toISOString(),
    })),
  );
});

export default router;
