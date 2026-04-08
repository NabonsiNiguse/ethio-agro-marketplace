import { Router, type IRouter } from "express";
import { eq, ilike, and, gte, lte, desc, count, avg, sql } from "drizzle-orm";
import { db, productsTable, usersTable } from "@workspace/db";
import {
  CreateProductBody,
  UpdateProductBody,
  GetProductParams,
  UpdateProductParams,
  DeleteProductParams,
  ListProductsQueryParams,
  GetMyProductsQueryParams,
} from "@workspace/api-zod";
import { requireAuth, requireRole } from "../middlewares/auth";

const router: IRouter = Router();

function formatProduct(
  product: {
    id: number;
    farmerId: number;
    name: string;
    category: string;
    price: string;
    quantity: string;
    unit: string;
    description: string;
    location: string;
    imageUrl: string | null;
    createdAt: Date;
    updatedAt: Date;
  },
  farmer?: { username: string; location: string | null },
) {
  return {
    id: product.id,
    farmerId: product.farmerId,
    farmerName: farmer?.username ?? "",
    farmerLocation: farmer?.location ?? null,
    name: product.name,
    category: product.category,
    price: parseFloat(product.price),
    quantity: parseFloat(product.quantity),
    unit: product.unit,
    description: product.description,
    location: product.location,
    imageUrl: product.imageUrl ?? null,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  };
}

router.get("/products", async (req, res): Promise<void> => {
  const parsed = ListProductsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const {
    search,
    category,
    location,
    minPrice,
    maxPrice,
    page = 1,
    limit = 12,
  } = parsed.data;

  const conditions = [];

  if (search) {
    conditions.push(ilike(productsTable.name, `%${search}%`));
  }
  if (category) {
    conditions.push(ilike(productsTable.category, `%${category}%`));
  }
  if (location) {
    conditions.push(ilike(productsTable.location, `%${location}%`));
  }
  if (minPrice != null) {
    conditions.push(gte(productsTable.price, String(minPrice)));
  }
  if (maxPrice != null) {
    conditions.push(lte(productsTable.price, String(maxPrice)));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const offset = (page - 1) * limit;

  const [totalResult] = await db
    .select({ count: count() })
    .from(productsTable)
    .where(whereClause);

  const total = Number(totalResult?.count ?? 0);

  const rows = await db
    .select({
      product: productsTable,
      farmer: {
        username: usersTable.username,
        location: usersTable.location,
      },
    })
    .from(productsTable)
    .leftJoin(usersTable, eq(productsTable.farmerId, usersTable.id))
    .where(whereClause)
    .orderBy(desc(productsTable.createdAt))
    .limit(limit)
    .offset(offset);

  const products = rows.map((r) =>
    formatProduct(r.product, r.farmer ?? undefined),
  );

  res.json({
    products,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  });
});

router.get(
  "/products/categories",
  async (_req, res): Promise<void> => {
    const rows = await db
      .selectDistinct({ category: productsTable.category })
      .from(productsTable)
      .orderBy(productsTable.category);

    const categories = rows.map((r) => r.category);
    res.json(categories);
  },
);

router.get(
  "/products/stats",
  async (_req, res): Promise<void> => {
    const [statsRow] = await db
      .select({
        totalProducts: count(productsTable.id),
        avgPrice: avg(productsTable.price),
      })
      .from(productsTable);

    const [farmerCount] = await db
      .select({ count: sql<number>`count(distinct ${productsTable.farmerId})` })
      .from(productsTable);

    const categoryRows = await db
      .select({
        category: productsTable.category,
        count: count(productsTable.id),
      })
      .from(productsTable)
      .groupBy(productsTable.category)
      .orderBy(desc(count(productsTable.id)));

    const recentRows = await db
      .select({
        product: productsTable,
        farmer: {
          username: usersTable.username,
          location: usersTable.location,
        },
      })
      .from(productsTable)
      .leftJoin(usersTable, eq(productsTable.farmerId, usersTable.id))
      .orderBy(desc(productsTable.createdAt))
      .limit(6);

    res.json({
      totalProducts: Number(statsRow?.totalProducts ?? 0),
      totalFarmers: Number(farmerCount?.count ?? 0),
      totalCategories: categoryRows.length,
      avgPrice: parseFloat(statsRow?.avgPrice ?? "0"),
      categoryBreakdown: categoryRows.map((r) => ({
        category: r.category,
        count: Number(r.count),
      })),
      recentProducts: recentRows.map((r) =>
        formatProduct(r.product, r.farmer ?? undefined),
      ),
    });
  },
);

router.get(
  "/products/my",
  requireAuth,
  requireRole("farmer"),
  async (req, res): Promise<void> => {
    const parsed = GetMyProductsQueryParams.safeParse(req.query);
    const page = parsed.success ? (parsed.data.page ?? 1) : 1;
    const limit = parsed.success ? (parsed.data.limit ?? 12) : 12;
    const offset = (page - 1) * limit;

    const farmerId = req.user!.userId;

    const [totalResult] = await db
      .select({ count: count() })
      .from(productsTable)
      .where(eq(productsTable.farmerId, farmerId));

    const total = Number(totalResult?.count ?? 0);

    const [farmer] = await db
      .select({ username: usersTable.username, location: usersTable.location })
      .from(usersTable)
      .where(eq(usersTable.id, farmerId));

    const rows = await db
      .select()
      .from(productsTable)
      .where(eq(productsTable.farmerId, farmerId))
      .orderBy(desc(productsTable.createdAt))
      .limit(limit)
      .offset(offset);

    res.json({
      products: rows.map((p) => formatProduct(p, farmer)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  },
);

router.get("/products/:id", async (req, res): Promise<void> => {
  const params = GetProductParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [row] = await db
    .select({
      product: productsTable,
      farmer: {
        username: usersTable.username,
        location: usersTable.location,
      },
    })
    .from(productsTable)
    .leftJoin(usersTable, eq(productsTable.farmerId, usersTable.id))
    .where(eq(productsTable.id, params.data.id));

  if (!row) {
    res.status(404).json({ error: "Product not found" });
    return;
  }

  res.json(formatProduct(row.product, row.farmer ?? undefined));
});

router.post(
  "/products",
  requireAuth,
  requireRole("farmer"),
  async (req, res): Promise<void> => {
    const parsed = CreateProductBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }

    const { name, category, price, quantity, unit, description, location, imageUrl } =
      parsed.data;

    const farmerId = req.user!.userId;

    const [product] = await db
      .insert(productsTable)
      .values({
        farmerId,
        name,
        category,
        price: String(price),
        quantity: String(quantity),
        unit,
        description,
        location,
        imageUrl: imageUrl ?? null,
      })
      .returning();

    const [farmer] = await db
      .select({ username: usersTable.username, location: usersTable.location })
      .from(usersTable)
      .where(eq(usersTable.id, farmerId));

    req.log.info({ productId: product.id, farmerId }, "Product created");

    res.status(201).json(formatProduct(product, farmer));
  },
);

router.patch(
  "/products/:id",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = UpdateProductParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const parsed = UpdateProductBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }

    const [existing] = await db
      .select()
      .from(productsTable)
      .where(eq(productsTable.id, params.data.id));

    if (!existing) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    if (existing.farmerId !== req.user!.userId) {
      res.status(403).json({ error: "Not authorized to update this product" });
      return;
    }

    const updateData: Record<string, unknown> = {};
    const d = parsed.data;
    if (d.name != null) updateData.name = d.name;
    if (d.category != null) updateData.category = d.category;
    if (d.price != null) updateData.price = String(d.price);
    if (d.quantity != null) updateData.quantity = String(d.quantity);
    if (d.unit != null) updateData.unit = d.unit;
    if (d.description != null) updateData.description = d.description;
    if (d.location != null) updateData.location = d.location;
    if ("imageUrl" in d) updateData.imageUrl = d.imageUrl ?? null;

    const [updated] = await db
      .update(productsTable)
      .set(updateData)
      .where(eq(productsTable.id, params.data.id))
      .returning();

    const [farmer] = await db
      .select({ username: usersTable.username, location: usersTable.location })
      .from(usersTable)
      .where(eq(usersTable.id, existing.farmerId));

    req.log.info({ productId: updated.id }, "Product updated");

    res.json(formatProduct(updated, farmer));
  },
);

router.delete(
  "/products/:id",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = DeleteProductParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const [existing] = await db
      .select()
      .from(productsTable)
      .where(eq(productsTable.id, params.data.id));

    if (!existing) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    if (existing.farmerId !== req.user!.userId) {
      res.status(403).json({ error: "Not authorized to delete this product" });
      return;
    }

    await db
      .delete(productsTable)
      .where(eq(productsTable.id, params.data.id));

    req.log.info({ productId: params.data.id }, "Product deleted");

    res.sendStatus(204);
  },
);

export default router;
