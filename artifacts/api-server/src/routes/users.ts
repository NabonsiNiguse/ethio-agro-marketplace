import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

// List all transporters (for farmer to assign)
router.get("/users/transporters", requireAuth, async (req, res): Promise<void> => {
  const transporters = await db
    .select({
      id: usersTable.id,
      username: usersTable.username,
      location: usersTable.location,
    })
    .from(usersTable)
    .where(eq(usersTable.role, "transporter"))
    .orderBy(usersTable.username);

  res.json(transporters);
});

export default router;
