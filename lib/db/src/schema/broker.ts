import { pgTable, serial, text, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const brokerConfigTable = pgTable("broker_config", {
  id: serial("id").primaryKey(),
  brokerName: text("broker_name"),
  apiKey: text("api_key"),
  apiSecret: text("api_secret"),
  isConnected: boolean("is_connected").notNull().default(false),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertBrokerConfigSchema = createInsertSchema(brokerConfigTable).omit({ id: true, updatedAt: true });
export type InsertBrokerConfig = z.infer<typeof insertBrokerConfigSchema>;
export type BrokerConfig = typeof brokerConfigTable.$inferSelect;
