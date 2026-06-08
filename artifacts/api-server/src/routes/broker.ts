import { Router } from "express";
import { db, brokerConfigTable } from "@workspace/db";
import { UpsertBrokerConfigBody } from "@workspace/api-zod";

const router = Router();

router.get("/broker-config", async (req, res) => {
  try {
    const [config] = await db.select().from(brokerConfigTable).limit(1);
    if (!config) {
      return res.json({
        id: 0,
        brokerName: null,
        apiKeyMasked: null,
        isConnected: false,
        updatedAt: new Date().toISOString(),
      });
    }
    res.json(toBrokerResponse(config));
  } catch (err) {
    req.log.error({ err }, "Failed to get broker config");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/broker-config", async (req, res) => {
  const parsed = UpsertBrokerConfigBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.message });

  try {
    const [existing] = await db.select().from(brokerConfigTable).limit(1);
    let config;
    if (existing) {
      [config] = await db
        .update(brokerConfigTable)
        .set({
          brokerName: parsed.data.brokerName,
          apiKey: parsed.data.apiKey,
          apiSecret: parsed.data.apiSecret,
          isConnected: true,
          updatedAt: new Date(),
        })
        .returning();
    } else {
      [config] = await db
        .insert(brokerConfigTable)
        .values({
          brokerName: parsed.data.brokerName,
          apiKey: parsed.data.apiKey,
          apiSecret: parsed.data.apiSecret,
          isConnected: true,
        })
        .returning();
    }
    res.json(toBrokerResponse(config));
  } catch (err) {
    req.log.error({ err }, "Failed to upsert broker config");
    res.status(500).json({ error: "Internal server error" });
  }
});

function toBrokerResponse(c: typeof brokerConfigTable.$inferSelect) {
  const masked = c.apiKey
    ? c.apiKey.slice(0, 4) + "****" + c.apiKey.slice(-4)
    : null;
  return {
    id: c.id,
    brokerName: c.brokerName ?? null,
    apiKeyMasked: masked,
    isConnected: c.isConnected,
    updatedAt: c.updatedAt.toISOString(),
  };
}

export default router;
