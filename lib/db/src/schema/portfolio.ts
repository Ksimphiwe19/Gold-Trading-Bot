import { pgTable, serial, numeric, timestamp } from "drizzle-orm/pg-core";

export const portfolioSnapshotsTable = pgTable("portfolio_snapshots", {
  id: serial("id").primaryKey(),
  equity: numeric("equity", { precision: 14, scale: 4 }).notNull(),
  drawdown: numeric("drawdown", { precision: 10, scale: 4 }).notNull().default("0"),
  snapshotAt: timestamp("snapshot_at").notNull().defaultNow(),
});

export type PortfolioSnapshot = typeof portfolioSnapshotsTable.$inferSelect;
