import { pgTable, serial, text, boolean, numeric, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const tradesTable = pgTable("trades", {
  id: serial("id").primaryKey(),
  strategyId: integer("strategy_id"),
  strategyName: text("strategy_name"),
  direction: text("direction").notNull(),
  entryPrice: numeric("entry_price", { precision: 14, scale: 4 }).notNull(),
  exitPrice: numeric("exit_price", { precision: 14, scale: 4 }),
  quantity: numeric("quantity", { precision: 14, scale: 6 }).notNull(),
  stopLoss: numeric("stop_loss", { precision: 14, scale: 4 }),
  takeProfit: numeric("take_profit", { precision: 14, scale: 4 }),
  status: text("status").notNull().default("open"),
  pnl: numeric("pnl", { precision: 14, scale: 4 }),
  pnlPercent: numeric("pnl_percent", { precision: 10, scale: 4 }),
  openedAt: timestamp("opened_at").notNull().defaultNow(),
  closedAt: timestamp("closed_at"),
  notes: text("notes"),
  isBacktest: boolean("is_backtest").notNull().default(false),
  backtestId: integer("backtest_id"),
});

export const insertTradeSchema = createInsertSchema(tradesTable).omit({ id: true, openedAt: true });
export type InsertTrade = z.infer<typeof insertTradeSchema>;
export type Trade = typeof tradesTable.$inferSelect;
