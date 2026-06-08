import { Router } from "express";
import { db, strategiesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  CreateStrategyBody,
  UpdateStrategyBody,
  UpdateStrategyParams,
  DeleteStrategyParams,
  ToggleStrategyParams,
  GetStrategyParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/strategies", async (req, res) => {
  try {
    const strategies = await db.select().from(strategiesTable).orderBy(strategiesTable.createdAt);
    res.json(strategies.map(toStrategyResponse));
  } catch (err) {
    req.log.error({ err }, "Failed to get strategies");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/strategies", async (req, res) => {
  const parsed = CreateStrategyBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.message });

  try {
    const [strategy] = await db
      .insert(strategiesTable)
      .values({
        name: parsed.data.name,
        type: parsed.data.type,
        isActive: false,
        riskPerTrade: parsed.data.riskPerTrade?.toString() ?? "1",
        stopLossPercent: parsed.data.stopLossPercent?.toString() ?? "2",
        takeProfitPercent: parsed.data.takeProfitPercent?.toString() ?? "4",
        fastMaPeriod: parsed.data.fastMaPeriod ?? null,
        slowMaPeriod: parsed.data.slowMaPeriod ?? null,
        maType: parsed.data.maType ?? null,
        rsiPeriod: parsed.data.rsiPeriod ?? null,
        rsiOverbought: parsed.data.rsiOverbought?.toString() ?? null,
        rsiOversold: parsed.data.rsiOversold?.toString() ?? null,
        trendPeriod: parsed.data.trendPeriod ?? null,
        paperTrading: parsed.data.paperTrading ?? true,
      })
      .returning();
    res.status(201).json(toStrategyResponse(strategy));
  } catch (err) {
    req.log.error({ err }, "Failed to create strategy");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/strategies/:id", async (req, res) => {
  const parsed = GetStrategyParams.safeParse({ id: parseInt(req.params.id) });
  if (!parsed.success) return res.status(400).json({ error: "Invalid id" });

  try {
    const [strategy] = await db
      .select()
      .from(strategiesTable)
      .where(eq(strategiesTable.id, parsed.data.id));
    if (!strategy) return res.status(404).json({ error: "Not found" });
    res.json(toStrategyResponse(strategy));
  } catch (err) {
    req.log.error({ err }, "Failed to get strategy");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/strategies/:id", async (req, res) => {
  const paramsParsed = UpdateStrategyParams.safeParse({ id: parseInt(req.params.id) });
  if (!paramsParsed.success) return res.status(400).json({ error: "Invalid id" });
  const bodyParsed = UpdateStrategyBody.safeParse(req.body);
  if (!bodyParsed.success) return res.status(400).json({ error: bodyParsed.error.message });

  try {
    const updates: Record<string, unknown> = {};
    const d = bodyParsed.data;
    if (d.name !== undefined) updates.name = d.name;
    if (d.riskPerTrade !== undefined) updates.riskPerTrade = d.riskPerTrade?.toString();
    if (d.stopLossPercent !== undefined) updates.stopLossPercent = d.stopLossPercent?.toString();
    if (d.takeProfitPercent !== undefined) updates.takeProfitPercent = d.takeProfitPercent?.toString();
    if (d.fastMaPeriod !== undefined) updates.fastMaPeriod = d.fastMaPeriod;
    if (d.slowMaPeriod !== undefined) updates.slowMaPeriod = d.slowMaPeriod;
    if (d.maType !== undefined) updates.maType = d.maType;
    if (d.rsiPeriod !== undefined) updates.rsiPeriod = d.rsiPeriod;
    if (d.rsiOverbought !== undefined) updates.rsiOverbought = d.rsiOverbought?.toString();
    if (d.rsiOversold !== undefined) updates.rsiOversold = d.rsiOversold?.toString();
    if (d.trendPeriod !== undefined) updates.trendPeriod = d.trendPeriod;
    if (d.paperTrading !== undefined) updates.paperTrading = d.paperTrading;
    updates.updatedAt = new Date();

    const [strategy] = await db
      .update(strategiesTable)
      .set(updates)
      .where(eq(strategiesTable.id, paramsParsed.data.id))
      .returning();
    if (!strategy) return res.status(404).json({ error: "Not found" });
    res.json(toStrategyResponse(strategy));
  } catch (err) {
    req.log.error({ err }, "Failed to update strategy");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/strategies/:id", async (req, res) => {
  const parsed = DeleteStrategyParams.safeParse({ id: parseInt(req.params.id) });
  if (!parsed.success) return res.status(400).json({ error: "Invalid id" });

  try {
    await db.delete(strategiesTable).where(eq(strategiesTable.id, parsed.data.id));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete strategy");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/strategies/:id/toggle", async (req, res) => {
  const parsed = ToggleStrategyParams.safeParse({ id: parseInt(req.params.id) });
  if (!parsed.success) return res.status(400).json({ error: "Invalid id" });

  try {
    const [current] = await db
      .select()
      .from(strategiesTable)
      .where(eq(strategiesTable.id, parsed.data.id));
    if (!current) return res.status(404).json({ error: "Not found" });

    const [strategy] = await db
      .update(strategiesTable)
      .set({ isActive: !current.isActive, updatedAt: new Date() })
      .where(eq(strategiesTable.id, parsed.data.id))
      .returning();
    res.json(toStrategyResponse(strategy));
  } catch (err) {
    req.log.error({ err }, "Failed to toggle strategy");
    res.status(500).json({ error: "Internal server error" });
  }
});

function toStrategyResponse(s: typeof strategiesTable.$inferSelect) {
  return {
    id: s.id,
    name: s.name,
    type: s.type,
    isActive: s.isActive,
    riskPerTrade: parseFloat(s.riskPerTrade?.toString() ?? "1"),
    stopLossPercent: parseFloat(s.stopLossPercent?.toString() ?? "2"),
    takeProfitPercent: parseFloat(s.takeProfitPercent?.toString() ?? "4"),
    fastMaPeriod: s.fastMaPeriod ?? null,
    slowMaPeriod: s.slowMaPeriod ?? null,
    maType: s.maType ?? null,
    rsiPeriod: s.rsiPeriod ?? null,
    rsiOverbought: s.rsiOverbought ? parseFloat(s.rsiOverbought.toString()) : null,
    rsiOversold: s.rsiOversold ? parseFloat(s.rsiOversold.toString()) : null,
    trendPeriod: s.trendPeriod ?? null,
    paperTrading: s.paperTrading,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  };
}

export default router;
