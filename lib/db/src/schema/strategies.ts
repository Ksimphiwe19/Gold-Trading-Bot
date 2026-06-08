import { pgTable, serial, text, boolean, numeric, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const strategiesTable = pgTable("strategies", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull(),
  isActive: boolean("is_active").notNull().default(false),
  riskPerTrade: numeric("risk_per_trade", { precision: 10, scale: 4 }).notNull().default("1.0"),
  stopLossPercent: numeric("stop_loss_percent", { precision: 10, scale: 4 }).notNull().default("2.0"),
  takeProfitPercent: numeric("take_profit_percent", { precision: 10, scale: 4 }).notNull().default("4.0"),
  fastMaPeriod: integer("fast_ma_period"),
  slowMaPeriod: integer("slow_ma_period"),
  maType: text("ma_type"),
  rsiPeriod: integer("rsi_period"),
  rsiOverbought: numeric("rsi_overbought", { precision: 5, scale: 2 }),
  rsiOversold: numeric("rsi_oversold", { precision: 5, scale: 2 }),
  trendPeriod: integer("trend_period"),
  paperTrading: boolean("paper_trading").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertStrategySchema = createInsertSchema(strategiesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertStrategy = z.infer<typeof insertStrategySchema>;
export type Strategy = typeof strategiesTable.$inferSelect;
