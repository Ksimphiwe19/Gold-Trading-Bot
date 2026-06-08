import { Router } from "express";
import { db, tradesTable, portfolioSnapshotsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { getCurrentGoldPrice } from "../lib/priceService.js";

const INITIAL_BALANCE = 100000;
const router = Router();

router.get("/portfolio", async (req, res) => {
  try {
    const price = getCurrentGoldPrice();
    const allTrades = await db
      .select()
      .from(tradesTable)
      .where(eq(tradesTable.isBacktest, false));

    const closedTrades = allTrades.filter((t) => t.status === "closed" && t.pnl !== null);
    const openTrades = allTrades.filter((t) => t.status === "open");

    const realizedPnl = closedTrades.reduce((sum, t) => sum + parseFloat(t.pnl?.toString() ?? "0"), 0);

    let unrealizedPnl = 0;
    for (const t of openTrades) {
      const entry = parseFloat(t.entryPrice.toString());
      const qty = parseFloat(t.quantity.toString());
      const diff = t.direction === "LONG" ? price - entry : entry - price;
      unrealizedPnl += diff * qty;
    }

    const balance = INITIAL_BALANCE + realizedPnl;
    const equity = balance + unrealizedPnl;
    const totalPnl = realizedPnl + unrealizedPnl;
    const totalReturnPercent = (totalPnl / INITIAL_BALANCE) * 100;

    const winners = closedTrades.filter((t) => parseFloat(t.pnl?.toString() ?? "0") > 0);
    const winRate = closedTrades.length > 0 ? (winners.length / closedTrades.length) * 100 : 0;

    res.json({
      balance: parseFloat(balance.toFixed(2)),
      equity: parseFloat(equity.toFixed(2)),
      unrealizedPnl: parseFloat(unrealizedPnl.toFixed(2)),
      realizedPnl: parseFloat(realizedPnl.toFixed(2)),
      openPositions: openTrades.length,
      totalTrades: closedTrades.length,
      winRate: parseFloat(winRate.toFixed(2)),
      totalReturnPercent: parseFloat(totalReturnPercent.toFixed(2)),
      currentGoldPrice: price,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get portfolio");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/portfolio/performance", async (req, res) => {
  try {
    const period = (req.query.period as string) || "1m";
    const periodDays: Record<string, number> = { "1d": 1, "1w": 7, "1m": 30, "3m": 90, "all": 365 };
    const days = periodDays[period] ?? 30;
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const allTrades = await db
      .select()
      .from(tradesTable)
      .where(and(eq(tradesTable.isBacktest, false), eq(tradesTable.status, "closed")));

    const relevantTrades = allTrades
      .filter((t) => t.closedAt && t.closedAt >= since)
      .sort((a, b) => (a.closedAt?.getTime() ?? 0) - (b.closedAt?.getTime() ?? 0));

    let equity = INITIAL_BALANCE;
    let peak = INITIAL_BALANCE;
    const points = [];

    const startPoint = {
      timestamp: since.toISOString(),
      equity: INITIAL_BALANCE,
      drawdown: 0,
    };
    points.push(startPoint);

    for (const trade of relevantTrades) {
      equity += parseFloat(trade.pnl?.toString() ?? "0");
      if (equity > peak) peak = equity;
      const drawdown = peak > 0 ? ((peak - equity) / peak) * 100 : 0;
      points.push({
        timestamp: (trade.closedAt ?? new Date()).toISOString(),
        equity: parseFloat(equity.toFixed(2)),
        drawdown: parseFloat(drawdown.toFixed(4)),
      });
    }

    if (points.length === 1) {
      points.push({
        timestamp: new Date().toISOString(),
        equity: INITIAL_BALANCE,
        drawdown: 0,
      });
    }

    res.json(points);
  } catch (err) {
    req.log.error({ err }, "Failed to get portfolio performance");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/analytics/summary", async (req, res) => {
  try {
    const allTrades = await db
      .select()
      .from(tradesTable)
      .where(eq(tradesTable.isBacktest, false));

    const closedTrades = allTrades.filter((t) => t.status === "closed" && t.pnl !== null);
    const openTrades = allTrades.filter((t) => t.status === "open");
    const winners = closedTrades.filter((t) => parseFloat(t.pnl?.toString() ?? "0") > 0);
    const losers = closedTrades.filter((t) => parseFloat(t.pnl?.toString() ?? "0") <= 0);

    const winRate = closedTrades.length > 0 ? (winners.length / closedTrades.length) * 100 : 0;
    const totalPnl = closedTrades.reduce((s, t) => s + parseFloat(t.pnl?.toString() ?? "0"), 0);

    const avgWin = winners.length > 0
      ? winners.reduce((s, t) => s + parseFloat(t.pnl?.toString() ?? "0"), 0) / winners.length
      : 0;
    const avgLoss = losers.length > 0
      ? Math.abs(losers.reduce((s, t) => s + parseFloat(t.pnl?.toString() ?? "0"), 0) / losers.length)
      : 0;

    const profitFactor = avgLoss > 0 ? (avgWin * winners.length) / (avgLoss * losers.length) : 0;

    const returns = closedTrades.map((t) => parseFloat(t.pnlPercent?.toString() ?? "0") / 100);
    const avgReturn = returns.length > 0 ? returns.reduce((a, b) => a + b, 0) / returns.length : 0;
    const stdReturn = returns.length > 1
      ? Math.sqrt(returns.reduce((s, r) => s + Math.pow(r - avgReturn, 2), 0) / (returns.length - 1))
      : 1;
    const sharpeRatio = stdReturn > 0 ? (avgReturn / stdReturn) * Math.sqrt(252) : 0;

    let equity = INITIAL_BALANCE;
    let peak = INITIAL_BALANCE;
    let maxDrawdown = 0;
    for (const t of closedTrades.sort((a, b) => a.openedAt.getTime() - b.openedAt.getTime())) {
      equity += parseFloat(t.pnl?.toString() ?? "0");
      if (equity > peak) peak = equity;
      const dd = peak > 0 ? ((peak - equity) / peak) * 100 : 0;
      if (dd > maxDrawdown) maxDrawdown = dd;
    }

    const pnls = closedTrades.map((t) => parseFloat(t.pnl?.toString() ?? "0"));
    const bestTrade = pnls.length > 0 ? Math.max(...pnls) : null;
    const worstTrade = pnls.length > 0 ? Math.min(...pnls) : null;

    const holdingTimes = closedTrades
      .filter((t) => t.closedAt)
      .map((t) => ((t.closedAt?.getTime() ?? 0) - t.openedAt.getTime()) / (1000 * 60 * 60));
    const avgHoldingTime = holdingTimes.length > 0
      ? holdingTimes.reduce((a, b) => a + b, 0) / holdingTimes.length
      : null;

    res.json({
      totalTrades: closedTrades.length,
      openTrades: openTrades.length,
      winRate: parseFloat(winRate.toFixed(2)),
      avgWin: parseFloat(avgWin.toFixed(2)),
      avgLoss: parseFloat(avgLoss.toFixed(2)),
      profitFactor: parseFloat(profitFactor.toFixed(4)),
      sharpeRatio: parseFloat(sharpeRatio.toFixed(4)),
      maxDrawdown: parseFloat(maxDrawdown.toFixed(4)),
      totalPnl: parseFloat(totalPnl.toFixed(2)),
      totalPnlPercent: parseFloat(((totalPnl / INITIAL_BALANCE) * 100).toFixed(2)),
      bestTrade: bestTrade !== null ? parseFloat(bestTrade.toFixed(2)) : null,
      worstTrade: worstTrade !== null ? parseFloat(worstTrade.toFixed(2)) : null,
      avgHoldingTime: avgHoldingTime !== null ? parseFloat(avgHoldingTime.toFixed(2)) : null,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get analytics summary");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
