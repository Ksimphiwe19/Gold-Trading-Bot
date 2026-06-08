import { pgTable, serial, text, numeric, integer, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const backtestResultsTable = pgTable("backtest_results", {
  id: serial("id").primaryKey(),
  strategyId: integer("strategy_id").notNull(),
  strategyName: text("strategy_name").notNull(),
  startDate: text("start_date").notNull(),
  endDate: text("end_date").notNull(),
  initialCapital: numeric("initial_capital", { precision: 14, scale: 4 }).notNull(),
  finalCapital: numeric("final_capital", { precision: 14, scale: 4 }).notNull(),
  totalReturn: numeric("total_return", { precision: 14, scale: 4 }).notNull(),
  totalReturnPercent: numeric("total_return_percent", { precision: 10, scale: 4 }).notNull(),
  totalTrades: integer("total_trades").notNull(),
  winningTrades: integer("winning_trades").notNull(),
  losingTrades: integer("losing_trades").notNull(),
  winRate: numeric("win_rate", { precision: 10, scale: 4 }).notNull(),
  avgWin: numeric("avg_win", { precision: 14, scale: 4 }).notNull(),
  avgLoss: numeric("avg_loss", { precision: 14, scale: 4 }).notNull(),
  maxDrawdown: numeric("max_drawdown", { precision: 10, scale: 4 }).notNull(),
  sharpeRatio: numeric("sharpe_ratio", { precision: 10, scale: 4 }).notNull(),
  equityCurve: jsonb("equity_curve"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertBacktestResultSchema = createInsertSchema(backtestResultsTable).omit({ id: true, createdAt: true });
export type InsertBacktestResult = z.infer<typeof insertBacktestResultSchema>;
export type BacktestResult = typeof backtestResultsTable.$inferSelect;
