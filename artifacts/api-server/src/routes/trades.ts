import { Router } from "express";
import { db, tradesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import {
  CreateTradeBody,
  CloseTradeBody,
  CloseTradeParams,
  DeleteTradeParams,
  GetTradesQueryParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/trades", async (req, res) => {
  const parsed = GetTradesQueryParams.safeParse(req.query);
  const status = parsed.success ? parsed.data.status : "all";
  const limit = parsed.success ? (parsed.data.limit ?? 50) : 50;

  try {
    const query = db
      .select()
      .from(tradesTable)
      .where(eq(tradesTable.isBacktest, false))
      .orderBy(tradesTable.openedAt)
      .limit(limit);

    const trades = await query;
    const filtered = status === "all" ? trades : trades.filter((t) => t.status === status);
    res.json(filtered.map(toTradeResponse));
  } catch (err) {
    req.log.error({ err }, "Failed to get trades");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/trades", async (req, res) => {
  const parsed = CreateTradeBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.message });

  try {
    const [trade] = await db
      .insert(tradesTable)
      .values({
        strategyId: parsed.data.strategyId ?? null,
        direction: parsed.data.direction,
        entryPrice: parsed.data.entryPrice.toString(),
        quantity: parsed.data.quantity.toString(),
        stopLoss: parsed.data.stopLoss?.toString() ?? null,
        takeProfit: parsed.data.takeProfit?.toString() ?? null,
        notes: parsed.data.notes ?? null,
        status: "open",
        isBacktest: false,
      })
      .returning();
    res.status(201).json(toTradeResponse(trade));
  } catch (err) {
    req.log.error({ err }, "Failed to create trade");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/trades/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  try {
    const [trade] = await db.select().from(tradesTable).where(eq(tradesTable.id, id));
    if (!trade) return res.status(404).json({ error: "Not found" });
    res.json(toTradeResponse(trade));
  } catch (err) {
    req.log.error({ err }, "Failed to get trade");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/trades/:id", async (req, res) => {
  const parsed = DeleteTradeParams.safeParse({ id: parseInt(req.params.id) });
  if (!parsed.success) return res.status(400).json({ error: "Invalid id" });

  try {
    await db.delete(tradesTable).where(eq(tradesTable.id, parsed.data.id));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete trade");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/trades/:id/close", async (req, res) => {
  const paramsParsed = CloseTradeParams.safeParse({ id: parseInt(req.params.id) });
  if (!paramsParsed.success) return res.status(400).json({ error: "Invalid id" });
  const bodyParsed = CloseTradeBody.safeParse(req.body);
  if (!bodyParsed.success) return res.status(400).json({ error: bodyParsed.error.message });

  try {
    const [trade] = await db
      .select()
      .from(tradesTable)
      .where(and(eq(tradesTable.id, paramsParsed.data.id), eq(tradesTable.status, "open")));
    if (!trade) return res.status(404).json({ error: "Trade not found or already closed" });

    const exitPrice = bodyParsed.data.exitPrice;
    const entryPrice = parseFloat(trade.entryPrice.toString());
    const quantity = parseFloat(trade.quantity.toString());
    const priceDiff = trade.direction === "LONG" ? exitPrice - entryPrice : entryPrice - exitPrice;
    const pnl = priceDiff * quantity;
    const pnlPercent = (priceDiff / entryPrice) * 100;

    const [updated] = await db
      .update(tradesTable)
      .set({
        exitPrice: exitPrice.toString(),
        status: "closed",
        pnl: pnl.toFixed(4),
        pnlPercent: pnlPercent.toFixed(4),
        closedAt: new Date(),
        notes: bodyParsed.data.notes ?? trade.notes,
      })
      .where(eq(tradesTable.id, paramsParsed.data.id))
      .returning();
    res.json(toTradeResponse(updated));
  } catch (err) {
    req.log.error({ err }, "Failed to close trade");
    res.status(500).json({ error: "Internal server error" });
  }
});

export function toTradeResponse(t: typeof tradesTable.$inferSelect) {
  return {
    id: t.id,
    strategyId: t.strategyId ?? null,
    strategyName: t.strategyName ?? null,
    direction: t.direction,
    entryPrice: parseFloat(t.entryPrice.toString()),
    exitPrice: t.exitPrice ? parseFloat(t.exitPrice.toString()) : null,
    quantity: parseFloat(t.quantity.toString()),
    stopLoss: t.stopLoss ? parseFloat(t.stopLoss.toString()) : null,
    takeProfit: t.takeProfit ? parseFloat(t.takeProfit.toString()) : null,
    status: t.status,
    pnl: t.pnl ? parseFloat(t.pnl.toString()) : null,
    pnlPercent: t.pnlPercent ? parseFloat(t.pnlPercent.toString()) : null,
    openedAt: t.openedAt.toISOString(),
    closedAt: t.closedAt ? t.closedAt.toISOString() : null,
    notes: t.notes ?? null,
  };
}

export default router;
