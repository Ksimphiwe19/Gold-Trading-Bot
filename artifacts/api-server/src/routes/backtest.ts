import { Router } from "express";
import { db, backtestResultsTable, strategiesTable, tradesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { RunBacktestBody, GetBacktestResultParams } from "@workspace/api-zod";
import { runBacktest } from "../lib/backtestEngine.js";

const router = Router();

router.post("/backtest", async (req, res) => {
  const parsed = RunBacktestBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.message });

  try {
    const [strategy] = await db
      .select()
      .from(strategiesTable)
      .where(eq(strategiesTable.id, parsed.data.strategyId));
    if (!strategy) return res.status(404).json({ error: "Strategy not found" });

    const stats = runBacktest(
      strategy,
      parsed.data.startDate,
      parsed.data.endDate,
      parsed.data.initialCapital,
    );

    const [result] = await db
      .insert(backtestResultsTable)
      .values({
        strategyId: strategy.id,
        strategyName: strategy.name,
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate,
        initialCapital: parsed.data.initialCapital.toString(),
        finalCapital: stats.finalCapital.toString(),
        totalReturn: stats.totalReturn.toString(),
        totalReturnPercent: stats.totalReturnPercent.toString(),
        totalTrades: stats.totalTrades,
        winningTrades: stats.winningTrades,
        losingTrades: stats.losingTrades,
        winRate: stats.winRate.toString(),
        avgWin: stats.avgWin.toString(),
        avgLoss: stats.avgLoss.toString(),
        maxDrawdown: stats.maxDrawdown.toString(),
        sharpeRatio: stats.sharpeRatio.toString(),
        equityCurve: stats.equityCurve,
      })
      .returning();

    const backtestId = result.id;
    if (stats.trades.length > 0) {
      await db.insert(tradesTable).values(
        stats.trades.map((t) => ({
          strategyId: t.strategyId,
          strategyName: t.strategyName,
          direction: t.direction,
          entryPrice: t.entryPrice.toString(),
          exitPrice: t.exitPrice?.toString() ?? null,
          quantity: t.quantity.toString(),
          stopLoss: t.stopLoss?.toString() ?? null,
          takeProfit: t.takeProfit?.toString() ?? null,
          status: t.status,
          pnl: t.pnl?.toString() ?? null,
          pnlPercent: t.pnlPercent?.toString() ?? null,
          openedAt: new Date(t.openedAt),
          closedAt: t.closedAt ? new Date(t.closedAt) : null,
          notes: t.notes,
          isBacktest: true,
          backtestId,
        })),
      );
    }

    res.status(201).json(toBacktestResponse(result, stats.trades));
  } catch (err) {
    req.log.error({ err }, "Failed to run backtest");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/backtest/results", async (req, res) => {
  try {
    const results = await db
      .select()
      .from(backtestResultsTable)
      .orderBy(backtestResultsTable.createdAt);
    res.json(results.map((r) => toBacktestResponse(r, [])));
  } catch (err) {
    req.log.error({ err }, "Failed to get backtest results");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/backtest/results/:id", async (req, res) => {
  const parsed = GetBacktestResultParams.safeParse({ id: parseInt(req.params.id) });
  if (!parsed.success) return res.status(400).json({ error: "Invalid id" });

  try {
    const [result] = await db
      .select()
      .from(backtestResultsTable)
      .where(eq(backtestResultsTable.id, parsed.data.id));
    if (!result) return res.status(404).json({ error: "Not found" });

    const trades = await db
      .select()
      .from(tradesTable)
      .where(eq(tradesTable.backtestId, parsed.data.id));

    res.json(toBacktestResponse(result, trades.map((t) => ({
      direction: t.direction as "LONG" | "SHORT",
      entryPrice: parseFloat(t.entryPrice.toString()),
      exitPrice: t.exitPrice ? parseFloat(t.exitPrice.toString()) : null,
      quantity: parseFloat(t.quantity.toString()),
      stopLoss: t.stopLoss ? parseFloat(t.stopLoss.toString()) : null,
      takeProfit: t.takeProfit ? parseFloat(t.takeProfit.toString()) : null,
      status: t.status as "open" | "closed",
      pnl: t.pnl ? parseFloat(t.pnl.toString()) : null,
      pnlPercent: t.pnlPercent ? parseFloat(t.pnlPercent.toString()) : null,
      openedAt: t.openedAt.toISOString(),
      closedAt: t.closedAt?.toISOString() ?? null,
      strategyId: t.strategyId,
      strategyName: t.strategyName,
      notes: t.notes,
    }))));
  } catch (err) {
    req.log.error({ err }, "Failed to get backtest result");
    res.status(500).json({ error: "Internal server error" });
  }
});

function toBacktestResponse(
  r: typeof backtestResultsTable.$inferSelect,
  trades: Array<{ direction: string; entryPrice: number; exitPrice: number | null; quantity: number; stopLoss: number | null; takeProfit: number | null; status: string; pnl: number | null; pnlPercent: number | null; openedAt: string; closedAt: string | null; strategyId: number | null; strategyName: string | null; notes: string | null }>,
) {
  const equityCurve = Array.isArray(r.equityCurve) ? r.equityCurve : [];
  return {
    id: r.id,
    strategyId: r.strategyId,
    strategyName: r.strategyName,
    startDate: r.startDate,
    endDate: r.endDate,
    initialCapital: parseFloat(r.initialCapital.toString()),
    finalCapital: parseFloat(r.finalCapital.toString()),
    totalReturn: parseFloat(r.totalReturn.toString()),
    totalReturnPercent: parseFloat(r.totalReturnPercent.toString()),
    totalTrades: r.totalTrades,
    winningTrades: r.winningTrades,
    losingTrades: r.losingTrades,
    winRate: parseFloat(r.winRate.toString()),
    avgWin: parseFloat(r.avgWin.toString()),
    avgLoss: parseFloat(r.avgLoss.toString()),
    maxDrawdown: parseFloat(r.maxDrawdown.toString()),
    sharpeRatio: parseFloat(r.sharpeRatio.toString()),
    equityCurve,
    trades: trades.map((t) => ({
      id: 0,
      strategyId: t.strategyId ?? null,
      strategyName: t.strategyName ?? null,
      direction: t.direction,
      entryPrice: t.entryPrice,
      exitPrice: t.exitPrice,
      quantity: t.quantity,
      stopLoss: t.stopLoss,
      takeProfit: t.takeProfit,
      status: t.status,
      pnl: t.pnl,
      pnlPercent: t.pnlPercent,
      openedAt: t.openedAt,
      closedAt: t.closedAt,
      notes: t.notes,
    })),
    createdAt: r.createdAt.toISOString(),
  };
}

export default router;
