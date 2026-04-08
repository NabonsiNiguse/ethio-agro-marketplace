import { Router, type IRouter } from "express";
import { eq, ilike, and, gte, lte, desc, count, avg, sql } from "drizzle-orm";
import { db, productsTable, usersTable } from "@workspace/db";
import { CreateProductBody, UpdateProductBody, GetProductParams, UpdateProductParams, DeleteProductParams, ListProductsQueryParams, GetMyProductsQueryParams } from "@workspace/api-zod";
import { requireAuth, requireRole } from "../middlewares/auth";
import { getOfficialProductPrice, logPriceAudit, PriceUnavailableError } from "../lib/price-service";

const router: IRouter = Router();

function formatProduct(product: { id: number; farmerId: number; name: string; category: string; price: string; quantity: string; unit: string; description: string; location: string; imageUrl: string | null; priceSource: string; priceSourceRef: string | null; officialPriceId: number | null; createdAt: Date; updatedAt: Date; }, farmer?: { username: string; location: string | null }) {
  return { id: product.id, farmerId: product.farmerId, farmerName: farmer?.username ?? "", farmerLocation: farmer?.location ?? null, name: product.name, category: product.category, price: parseFloat(product.price), quantity: parseFloat(product.quantity), unit: product.unit, description: product.description, location: product.location, imageUrl: product.imageUrl ?? null, priceSource: product.priceSource, priceSourceRef: product.priceSourceRef ?? null, officialPriceId: product.officialPriceId ?? null, createdAt: product.createdAt.toISOString(), updatedAt: product.updatedAt.toISOString() };
}

router.get("/products", async (req, res): Promise<void> => {
  const parsed = ListProductsQueryParams.safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const { search, category, location, minPrice, maxPrice, page = 1, limit = 12 } = parsed.data;
  const conditions = [];
  if (search) conditions.push(ilike(productsTable.name, `%${search}%`));
  if (category) conditions.push(ilike(productsTable.category, `%${category}%`));
  if (location) conditions.push(ilike(productsTable.location, `%${location}%`));
  if (minPrice != null) conditions.push(gte(productsTable.price, String(minPrice)));
  if (maxPrice != null) conditions.push(lte(productsTable.price, String(maxPrice)));
  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const offset = (page - 1) * limit;
  const [totalResult] = await db.select({ count: count() }).from(productsTable).where(whereClause);
  const total = Number(totalResult?.count ?? 0);
  const rows = await db.select({ product: productsTable, farmer: { username: usersTable.username, location: usersTable.location } }).from(productsTable).leftJoin(usersTable, eq(productsTable.farmerId, usersTable.id)).where(whereClause).orderBy(desc(productsTable.createdAt)).limit(limit).offset(offset);
  res.json({ products: rows.map((r) => formatProduct(r.product, r.farmer ?? undefined)), total, page, limit, totalPages: Math.ceil(total / limit) });
});

router.get("/products/categories", async (_req, res): Promise<void> => {
  const rows = await db.selectDistinct({ category: productsTable.category }).from(productsTable).orderBy(productsTable.category);
  res.json(rows.map((r) => r.category));
});

router.get("/products/stats", async (_req, res): Promise<void> => {
  const [statsRow] = await db.select({ totalProducts: count(productsTable.id), avgPrice: avg(productsTable.price) }).from(productsTable);
  const [farmerCount] = await db.select({ count: sql<number>`count(distinct ${productsTable.farmerId})` }).from(productsTable);
  const categoryRows = await db.select({ category: productsTable.category, count: count(productsTable.id) }).from(productsTable).groupBy(productsTable.category).orderBy(desc(count(productsTable.id)));
  const recentRows = await db.select({ product: productsTable, farmer: { username: usersTable.username, location: usersTable.location } }).from(productsTable).leftJoin(usersTable, eq(productsTable.farmerId, usersTable.id)).orderBy(desc(productsTable.createdAt)).limit(6);
  res.json({ totalProducts: Number(statsRow?.totalProducts ?? 0), totalFarmers: Number(farmerCount?.count ?? 0), totalCategories: categoryRows.length, avgPrice: parseFloat(statsRow?.avgPrice ?? "0"), categoryBreakdown: categoryRows.map((r) => ({ category: r.category, count: Number(r.count) })), recentProducts: recentRows.map((r) => formatProduct(r.product, r.farmer ?? undefined)) });
});

router.get("/products/my", requireAuth, requireRole("farmer"), async (req, res): Promise<void> => {
  const parsed = GetMyProductsQueryParams.safeParse(req.query);
  const page = parsed.success ? (parsed.data.page ?? 1) : 1;
  const limit = parsed.success ? (parsed.data.limit ?? 12) : 12;
  const offset = (page - 1) * limit;
  const farmerId = req.user!.userId;
  const [totalResult] = await db.select({ count: count() }).from(productsTable).where(eq(productsTable.farmerId, farmerId));
  const total = Number(totalResult?.count ?? 0);
  const [farmer] = await db.select({ username: usersTable.username, location: usersTable.location }).from(usersTable).where(eq(usersTable.id, farmerId));
  const rows = await db.select().from(productsTable).where(eq(productsTable.farmerId, farmerId)).orderBy(desc(productsTable.createdAt)).limit(limit).offset(offset);
  res.json({ products: rows.map((p) => formatProduct(p, farmer)), total, page, limit, totalPages: Math.ceil(total / limit) });
});

router.get("/products/price-preview", requireAuth, requireRole("farmer"), async (req, res): Promise<void> => {
  const { category, unit, name } = req.query as Record<string, string>;
  if (!category || !unit) { res.status(400).json({ error: "category and unit are required" }); return; }
  try {
    const result = await getOfficialProductPrice(category, unit, name);
    res.json({ price: result.price, min: result.min, max: result.max, source: result.source, sourceRef: result.sourceRef });
  } catch (err) {
    if (err instanceof PriceUnavailableError) { res.status(422).json({ error: err.message }); return; }
    throw err;
  }
});

router.get("/products/:id", async (req, res): Promise<void> => {
  const params = GetProductParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const [row] = await db.select({ product: productsTable, farmer: { username: usersTable.username, location: usersTable.location } }).from(productsTable).leftJoin(usersTable, eq(productsTable.farmerId, usersTable.id)).where(eq(productsTable.id, params.data.id));
  if (!row) { res.status(404).json({ error: "Product not found" }); return; }
  res.json(formatProduct(row.product, row.farmer ?? undefined));
});

router.post("/products", requireAuth, requireRole("farmer"), async (req, res): Promise<void> => {
  const parsed = CreateProductBody.omit({ price: true }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const { name, category, quantity, unit, description, location, imageUrl } = parsed.data;
  const farmerId = req.user!.userId;
  let priceResult;
  try { priceResult = await getOfficialProductPrice(category, unit, name); }
  catch (err) { if (err instanceof PriceUnavailableError) { res.status(422).json({ error: err.message }); return; } throw err; }
  const [product] = await db.insert(productsTable).values({ farmerId, name, category, price: String(priceResult.price), quantity: String(quantity), unit, description, location, imageUrl: imageUrl ?? null, priceSource: priceResult.source, priceSourceRef: priceResult.sourceRef, officialPriceId: priceResult.officialPriceId > 0 ? priceResult.officialPriceId : null }).returning();
  await logPriceAudit({ entityType: "product", entityId: product.id, actorId: farmerId, action: "price_set", appliedPrice: priceResult.price, officialPriceId: priceResult.officialPriceId > 0 ? priceResult.officialPriceId : null, priceSource: priceResult.source, priceSourceRef: priceResult.sourceRef, minAllowed: priceResult.min, maxAllowed: priceResult.max, metadata: { category, unit, name } });
  const [farmer] = await db.select({ username: usersTable.username, location: usersTable.location }).from(usersTable).where(eq(usersTable.id, farmerId));
  req.log.info({ productId: product.id, farmerId, price: priceResult.price }, "Product created with enforced price");
  res.status(201).json(formatProduct(product, farmer));
});

router.patch("/products/:id", requireAuth, async (req, res): Promise<void> => {
  const params = UpdateProductParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const parsed = UpdateProductBody.omit({ price: true }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [existing] = await db.select().from(productsTable).where(eq(productsTable.id, params.data.id));
  if (!existing) { res.status(404).json({ error: "Product not found" }); return; }
  if (existing.farmerId !== req.user!.userId) { res.status(403).json({ error: "Not authorized to update this product" }); return; }
  const d = parsed.data;
  const newCategory = d.category ?? existing.category;
  const newUnit = d.unit ?? existing.unit;
  const newName = d.name ?? existing.name;
  let priceResult;
  try { priceResult = await getOfficialProductPrice(newCategory, newUnit, newName); }
  catch (err) { if (err instanceof PriceUnavailableError) { res.status(422).json({ error: err.message }); return; } throw err; }
  const updateData: Record<string, unknown> = { price: String(priceResult.price), priceSource: priceResult.source, priceSourceRef: priceResult.sourceRef, officialPriceId: priceResult.officialPriceId > 0 ? priceResult.officialPriceId : null };
  if (d.name != null) updateData.name = d.name;
  if (d.category != null) updateData.category = d.category;
  if (d.quantity != null) updateData.quantity = String(d.quantity);
  if (d.unit != null) updateData.unit = d.unit;
  if (d.description != null) updateData.description = d.description;
  if (d.location != null) updateData.location = d.location;
  if ("imageUrl" in d) updateData.imageUrl = d.imageUrl ?? null;
  const [updated] = await db.update(productsTable).set(updateData).where(eq(productsTable.id, params.data.id)).returning();
  await logPriceAudit({ entityType: "product", entityId: updated.id, actorId: req.user!.userId, action: "price_validated", appliedPrice: priceResult.price, officialPriceId: priceResult.officialPriceId > 0 ? priceResult.officialPriceId : null, priceSource: priceResult.source, priceSourceRef: priceResult.sourceRef, minAllowed: priceResult.min, maxAllowed: priceResult.max, metadata: { category: newCategory, unit: newUnit, name: newName } });
  const [farmer] = await db.select({ username: usersTable.username, location: usersTable.location }).from(usersTable).where(eq(usersTable.id, existing.farmerId));
  req.log.info({ productId: updated.id, price: priceResult.price }, "Product updated with enforced price");
  res.json(formatProduct(updated, farmer));
});

router.delete("/products/:id", requireAuth, async (req, res): Promise<void> => {
  const params = DeleteProductParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const [existing] = await db.select().from(productsTable).where(eq(productsTable.id, params.data.id));
  if (!existing) { res.status(404).json({ error: "Product not found" }); return; }
  if (existing.farmerId !== req.user!.userId) { res.status(403).json({ error: "Not authorized to delete this product" }); return; }
  await db.delete(productsTable).where(eq(productsTable.id, params.data.id));
  req.log.info({ productId: params.data.id }, "Product deleted");
  res.sendStatus(204);
});

export default router;
