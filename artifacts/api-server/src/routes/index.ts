import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import priceRouter from "./price.js";
import strategiesRouter from "./strategies.js";
import tradesRouter from "./trades.js";
import backtestRouter from "./backtest.js";
import portfolioRouter from "./portfolio.js";
import alertsRouter from "./alerts.js";
import brokerRouter from "./broker.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use(priceRouter);
router.use(strategiesRouter);
router.use(tradesRouter);
router.use(backtestRouter);
router.use(portfolioRouter);
router.use(alertsRouter);
router.use(brokerRouter);

export default router;
