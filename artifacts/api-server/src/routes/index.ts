import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import productsRouter from "./products";
import chatRouter from "./chat";
import ordersRouter from "./orders";
import usersRouter from "./users";
import pricesRouter from "./prices";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(productsRouter);
router.use(chatRouter);
router.use(ordersRouter);
router.use(usersRouter);
router.use(pricesRouter);

export default router;
