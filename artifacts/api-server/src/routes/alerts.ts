import { Router } from "express";
import { db, alertsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreateAlertBody, UpdateAlertBody, UpdateAlertParams, DeleteAlertParams } from "@workspace/api-zod";

const router = Router();

router.get("/alerts", async (req, res) => {
  try {
    const alerts = await db.select().from(alertsTable).orderBy(alertsTable.createdAt);
    res.json(alerts.map(toAlertResponse));
  } catch (err) {
    req.log.error({ err }, "Failed to get alerts");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/alerts", async (req, res) => {
  const parsed = CreateAlertBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.message });

  try {
    const [alert] = await db
      .insert(alertsTable)
      .values({
        name: parsed.data.name,
        type: parsed.data.type,
        value: parsed.data.value?.toString() ?? null,
        isActive: true,
        triggered: false,
      })
      .returning();
    res.status(201).json(toAlertResponse(alert));
  } catch (err) {
    req.log.error({ err }, "Failed to create alert");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/alerts/:id", async (req, res) => {
  const paramsParsed = UpdateAlertParams.safeParse({ id: parseInt(req.params.id) });
  if (!paramsParsed.success) return res.status(400).json({ error: "Invalid id" });
  const bodyParsed = UpdateAlertBody.safeParse(req.body);
  if (!bodyParsed.success) return res.status(400).json({ error: bodyParsed.error.message });

  try {
    const updates: Record<string, unknown> = {};
    const d = bodyParsed.data;
    if (d.name !== undefined) updates.name = d.name;
    if (d.value !== undefined) updates.value = d.value?.toString() ?? null;
    if (d.isActive !== undefined) updates.isActive = d.isActive;

    const [alert] = await db
      .update(alertsTable)
      .set(updates)
      .where(eq(alertsTable.id, paramsParsed.data.id))
      .returning();
    if (!alert) return res.status(404).json({ error: "Not found" });
    res.json(toAlertResponse(alert));
  } catch (err) {
    req.log.error({ err }, "Failed to update alert");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/alerts/:id", async (req, res) => {
  const parsed = DeleteAlertParams.safeParse({ id: parseInt(req.params.id) });
  if (!parsed.success) return res.status(400).json({ error: "Invalid id" });

  try {
    await db.delete(alertsTable).where(eq(alertsTable.id, parsed.data.id));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete alert");
    res.status(500).json({ error: "Internal server error" });
  }
});

function toAlertResponse(a: typeof alertsTable.$inferSelect) {
  return {
    id: a.id,
    name: a.name,
    type: a.type,
    value: a.value ? parseFloat(a.value.toString()) : null,
    isActive: a.isActive,
    triggered: a.triggered,
    triggeredAt: a.triggeredAt?.toISOString() ?? null,
    createdAt: a.createdAt.toISOString(),
  };
}

export default router;
