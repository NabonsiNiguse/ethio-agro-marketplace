import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import productsRouter from "./products";
import chatRouter from "./chat";
import ordersRouter from "./orders";
import usersRouter from "./users";
import pricesRouter from "./prices";
import trackingRouter from "./tracking";
import paymentsRouter from "./payments";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(productsRouter);
router.use(chatRouter);
router.use(ordersRouter);
router.use(usersRouter);
router.use(pricesRouter);
router.use(trackingRouter);
router.use(paymentsRouter);
router.use(adminRouter);

export default router;
