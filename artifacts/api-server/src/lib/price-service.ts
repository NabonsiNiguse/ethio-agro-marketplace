/**
 * PriceService — enforces price integrity for products and transport.
 *
 * Product pricing:
 *   - Looks up the active official price for (category, unit).
 *   - Returns the referencePrice to be stored; rejects if no entry exists.
 *   - Optionally fetches from an external market-price API when configured.
 *
 * Transport pricing:
 *   - Looks up the active transport rate for the relevant region pair.
 *   - Computes fee = max(minFee, baseFee + ratePerKm * distanceKm).
 *   - Falls back to the default (null-region) rate if no regional rate exists.
 */

import { and, eq, isNull, lte, gte, or } from "drizzle-orm";
import { db, officialPricesTable, transportRatesTable, priceAuditLogTable } from "@workspace/db";
import { logger } from "./logger";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface OfficialPriceResult {
  price: number;
  min: number;
  max: number;
  source: string;
  sourceRef: string | null;
  officialPriceId: number;
}

export interface TransportFeeResult {
  fee: number;
  rateId: number;
  distanceKm: number;
  source: string;
  sourceRef: string | null;
}

export class PriceUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PriceUnavailableError";
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function now() {
  return new Date();
}

/**
 * Estimate straight-line distance between two Ethiopian region names.
 * In production this would call a geocoding / routing API.
 * We use a lookup table of approximate inter-city distances (km).
 */
const REGION_DISTANCES: Record<string, Record<string, number>> = {
  "Addis Ababa": {
    "Oromia": 120, "Amhara": 350, "Tigray": 780, "SNNPR": 330,
    "Somali": 630, "Afar": 290, "Benishangul-Gumuz": 510,
    "Gambela": 770, "Harari": 520, "Dire Dawa": 515,
  },
  "Oromia": { "Addis Ababa": 120, "SNNPR": 250, "Amhara": 400, "Somali": 500 },
  "Amhara": { "Addis Ababa": 350, "Tigray": 450, "Oromia": 400 },
  "Tigray": { "Addis Ababa": 780, "Amhara": 450 },
  "SNNPR": { "Addis Ababa": 330, "Oromia": 250 },
  "Dire Dawa": { "Addis Ababa": 515, "Harari": 50, "Somali": 200 },
  "Harari": { "Addis Ababa": 520, "Dire Dawa": 50 },
  "Somali": { "Addis Ababa": 630, "Dire Dawa": 200 },
};

const DEFAULT_DISTANCE_KM = 200; // fallback when regions unknown

export function estimateDistanceKm(fromRegion: string | null, toRegion: string | null): number {
  if (!fromRegion || !toRegion) return DEFAULT_DISTANCE_KM;
  if (fromRegion === toRegion) return 30; // intra-region
  const dist = REGION_DISTANCES[fromRegion]?.[toRegion]
    ?? REGION_DISTANCES[toRegion]?.[fromRegion]
    ?? DEFAULT_DISTANCE_KM;
  return dist;
}

// ---------------------------------------------------------------------------
// Product price lookup
// ---------------------------------------------------------------------------

export async function getOfficialProductPrice(
  category: string,
  unit: string,
  productName?: string,
): Promise<OfficialPriceResult> {
  const today = now();

  // 1. Try exact product-name match first
  if (productName) {
    const [exact] = await db
      .select()
      .from(officialPricesTable)
      .where(
        and(
          eq(officialPricesTable.category, category),
          eq(officialPricesTable.unit, unit),
          eq(officialPricesTable.productName, productName),
          eq(officialPricesTable.isActive, true),
          lte(officialPricesTable.effectiveFrom, today),
          or(
            isNull(officialPricesTable.effectiveTo),
            gte(officialPricesTable.effectiveTo, today),
          ),
        ),
      )
      .limit(1);

    if (exact) return toResult(exact);
  }

  // 2. Category + unit match (no product-name restriction)
  const [row] = await db
    .select()
    .from(officialPricesTable)
    .where(
      and(
        eq(officialPricesTable.category, category),
        eq(officialPricesTable.unit, unit),
        isNull(officialPricesTable.productName),
        eq(officialPricesTable.isActive, true),
        lte(officialPricesTable.effectiveFrom, today),
        or(
          isNull(officialPricesTable.effectiveTo),
          gte(officialPricesTable.effectiveTo, today),
        ),
      ),
    )
    .limit(1);

  if (row) return toResult(row);

  // 3. Try external market-price API if configured
  const externalResult = await fetchExternalPrice(category, unit);
  if (externalResult) return externalResult;

  throw new PriceUnavailableError(
    `No official price found for category "${category}" / unit "${unit}". ` +
    `Upload rejected. Please contact the marketplace administrator to add this price.`,
  );
}

function toResult(row: typeof officialPricesTable.$inferSelect): OfficialPriceResult {
  return {
    price: parseFloat(row.referencePrice),
    min: parseFloat(row.minPrice),
    max: parseFloat(row.maxPrice),
    source: row.source,
    sourceRef: row.sourceRef ?? null,
    officialPriceId: row.id,
  };
}

/**
 * Optional: fetch from an external government/market price API.
 * Set MARKET_PRICE_API_URL in env to enable.
 * Expected response: { price: number, min: number, max: number, source: string, ref: string }
 */
async function fetchExternalPrice(
  category: string,
  unit: string,
): Promise<OfficialPriceResult | null> {
  const apiUrl = process.env.MARKET_PRICE_API_URL;
  if (!apiUrl) return null;

  try {
    const url = `${apiUrl}/prices?category=${encodeURIComponent(category)}&unit=${encodeURIComponent(unit)}`;
    const res = await fetch(url, {
      headers: { "X-API-Key": process.env.MARKET_PRICE_API_KEY ?? "" },
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) return null;

    const data = await res.json() as {
      price: number; min: number; max: number; source: string; ref: string;
    };

    if (!data.price) return null;

    logger.info({ category, unit, price: data.price }, "External market price fetched");

    return {
      price: data.price,
      min: data.min ?? data.price * 0.9,
      max: data.max ?? data.price * 1.1,
      source: data.source ?? "market-api",
      sourceRef: data.ref ?? null,
      officialPriceId: -1, // external, no local DB id
    };
  } catch (err) {
    logger.warn({ err, category, unit }, "External price API call failed");
    return null;
  }
}

// ---------------------------------------------------------------------------
// Transport fee calculation
// ---------------------------------------------------------------------------

export async function calculateTransportFee(
  fromRegion: string | null,
  toRegion: string | null,
): Promise<TransportFeeResult> {
  const today = now();
  const distanceKm = estimateDistanceKm(fromRegion, toRegion);

  // 1. Try region-specific rate
  let rate = await findRate(fromRegion, toRegion, today);

  // 2. Fall back to default (null-region) rate
  if (!rate) {
    rate = await findRate(null, null, today);
  }

  if (!rate) {
    throw new PriceUnavailableError(
      "No active transport rate found. Please contact the marketplace administrator.",
    );
  }

  const baseFee = parseFloat(rate.baseFee);
  const ratePerKm = parseFloat(rate.ratePerKm);
  const minFee = parseFloat(rate.minFee);
  const maxFee = rate.maxFee ? parseFloat(rate.maxFee) : Infinity;

  const computed = baseFee + ratePerKm * distanceKm;
  const fee = Math.min(maxFee, Math.max(minFee, computed));

  return {
    fee: Math.round(fee * 100) / 100,
    rateId: rate.id,
    distanceKm,
    source: rate.source,
    sourceRef: rate.sourceRef ?? null,
  };
}

async function findRate(
  fromRegion: string | null,
  toRegion: string | null,
  today: Date,
) {
  const fromCond = fromRegion
    ? eq(transportRatesTable.fromRegion, fromRegion)
    : isNull(transportRatesTable.fromRegion);
  const toCond = toRegion
    ? eq(transportRatesTable.toRegion, toRegion)
    : isNull(transportRatesTable.toRegion);

  const [row] = await db
    .select()
    .from(transportRatesTable)
    .where(
      and(
        fromCond,
        toCond,
        eq(transportRatesTable.isActive, true),
        lte(transportRatesTable.effectiveFrom, today),
        or(
          isNull(transportRatesTable.effectiveTo),
          gte(transportRatesTable.effectiveTo, today),
        ),
      ),
    )
    .limit(1);

  return row ?? null;
}

// ---------------------------------------------------------------------------
// Audit logging
// ---------------------------------------------------------------------------

export async function logPriceAudit(entry: {
  entityType: "product" | "transport";
  entityId: number;
  actorId: number | null;
  action: string;
  appliedPrice: number;
  officialPriceId?: number | null;
  priceSource: string;
  priceSourceRef?: string | null;
  minAllowed?: number | null;
  maxAllowed?: number | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await db.insert(priceAuditLogTable).values({
      entityType: entry.entityType,
      entityId: entry.entityId,
      actorId: entry.actorId ?? null,
      action: entry.action,
      appliedPrice: String(entry.appliedPrice),
      officialPriceId: entry.officialPriceId ?? null,
      priceSource: entry.priceSource,
      priceSourceRef: entry.priceSourceRef ?? null,
      minAllowed: entry.minAllowed != null ? String(entry.minAllowed) : null,
      maxAllowed: entry.maxAllowed != null ? String(entry.maxAllowed) : null,
      metadata: entry.metadata ? JSON.stringify(entry.metadata) : null,
    });
  } catch (err) {
    // Audit log failure must never break the main flow
    logger.error({ err }, "Failed to write price audit log");
  }
}

// ---------------------------------------------------------------------------
// Seed helper — inserts default prices if the table is empty
// ---------------------------------------------------------------------------

export async function seedDefaultPricesIfEmpty(): Promise<void> {
  const [existing] = await db.select().from(officialPricesTable).limit(1);
  if (existing) return;

  logger.info("Seeding default official prices...");

  const defaults = [
    // Grains (per quintal)
    { category: "Grains", productName: "Teff (White)", unit: "quintal", min: 4500, max: 6500, ref: 5500 },
    { category: "Grains", productName: "Teff (Mixed)", unit: "quintal", min: 4000, max: 5800, ref: 4900 },
    { category: "Grains", productName: "Wheat", unit: "quintal", min: 3200, max: 4800, ref: 4000 },
    { category: "Grains", productName: "Barley", unit: "quintal", min: 2800, max: 4200, ref: 3500 },
    { category: "Grains", productName: "Maize", unit: "quintal", min: 2200, max: 3500, ref: 2800 },
    { category: "Grains", productName: "Sorghum", unit: "quintal", min: 2000, max: 3200, ref: 2600 },
    // Grains (per kg)
    { category: "Grains", unit: "kg", min: 28, max: 65, ref: 46 },
    // Coffee (per kg)
    { category: "Coffee", productName: "Harar Coffee", unit: "kg", min: 350, max: 650, ref: 500 },
    { category: "Coffee", productName: "Yirgacheffe Coffee", unit: "kg", min: 380, max: 700, ref: 540 },
    { category: "Coffee", productName: "Sidama Coffee", unit: "kg", min: 320, max: 600, ref: 460 },
    { category: "Coffee", unit: "kg", min: 300, max: 700, ref: 480 },
    // Vegetables (per kg)
    { category: "Vegetables", unit: "kg", min: 15, max: 80, ref: 35 },
    // Fruits (per kg)
    { category: "Fruits", unit: "kg", min: 20, max: 120, ref: 55 },
    // Livestock (per head)
    { category: "Livestock", unit: "head", min: 8000, max: 35000, ref: 18000 },
    // Dairy (per liter)
    { category: "Dairy", unit: "liter", min: 25, max: 60, ref: 40 },
    // Other (per kg)
    { category: "Other", unit: "kg", min: 20, max: 500, ref: 100 },
    { category: "Other", unit: "pieces", min: 5, max: 200, ref: 50 },
  ];

  for (const d of defaults) {
    await db.insert(officialPricesTable).values({
      category: d.category,
      productName: (d as any).productName ?? null,
      unit: d.unit,
      minPrice: String(d.min),
      maxPrice: String(d.max),
      referencePrice: String(d.ref),
      source: "government",
      sourceRef: "MoA-Ethiopia-2024",
      isActive: true,
    });
  }

  // Seed default transport rate
  const [existingRate] = await db.select().from(transportRatesTable).limit(1);
  if (!existingRate) {
    await db.insert(transportRatesTable).values({
      fromRegion: null,
      toRegion: null,
      baseFee: "50",
      ratePerKm: "2.5",
      minFee: "50",
      maxFee: "5000",
      source: "government",
      sourceRef: "MoT-Ethiopia-2024",
      isActive: true,
    });
    logger.info("Default transport rate seeded");
  }

  logger.info("Default official prices seeded");
}
