import { Router } from "express";
import {
  getCurrentGoldPrice,
  generateHistoricalPrices,
  addTechnicalIndicators,
} from "../lib/priceService.js";
import { db, strategiesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/price/current", async (req, res) => {
  const price = getCurrentGoldPrice();
  const change = parseFloat((Math.random() * 40 - 20).toFixed(2));
  const changePercent = parseFloat(((change / price) * 100).toFixed(4));
  res.json({
    symbol: "XAU/USD",
    price,
    change,
    changePercent,
    high24h: parseFloat((price + Math.abs(change) + Math.random() * 15).toFixed(2)),
    low24h: parseFloat((price - Math.abs(change) - Math.random() * 15).toFixed(2)),
    timestamp: new Date().toISOString(),
  });
});

const periodDaysMap: Record<string, number> = {
  "1d": 1,
  "1w": 7,
  "1m": 30,
  "3m": 90,
  "6m": 180,
  "1y": 365,
};

const intervalMinutesMap: Record<string, number> = {
  "1m": 1,
  "5m": 5,
  "15m": 15,
  "1h": 60,
  "4h": 240,
  "1d": 1440,
};

router.get("/price/history", async (req, res) => {
  const period = (req.query.period as string) || "1w";
  const interval = (req.query.interval as string) || "1h";
  const periodDays = periodDaysMap[period] ?? 7;
  const intervalMinutes = intervalMinutesMap[interval] ?? 60;
  const raw = generateHistoricalPrices(periodDays, intervalMinutes);
  const withIndicators = addTechnicalIndicators(raw);
  res.json(withIndicators);
});

router.get("/signals/latest", async (req, res) => {
  try {
    const strategies = await db
      .select()
      .from(strategiesTable)
      .where(eq(strategiesTable.isActive, true));

    const price = getCurrentGoldPrice();
    const candles = addTechnicalIndicators(generateHistoricalPrices(7, 60));
    const last = candles[candles.length - 1];
    const prev = candles[candles.length - 2];

    const signals = strategies.map((s) => {
      let type: "BUY" | "SELL" | "HOLD" = "HOLD";
      let reason = "No clear signal";
      let strength = 0;

      if (s.type === "MA_CROSSOVER" && last.sma20 && last.sma50 && prev?.sma20 && prev?.sma50) {
        if (prev.sma20 <= prev.sma50 && last.sma20 > last.sma50) {
          type = "BUY"; reason = "SMA20 crossed above SMA50"; strength = 0.8;
        } else if (prev.sma20 >= prev.sma50 && last.sma20 < last.sma50) {
          type = "SELL"; reason = "SMA20 crossed below SMA50"; strength = 0.8;
        } else {
          reason = `SMA20: ${last.sma20} vs SMA50: ${last.sma50}`; strength = 0.3;
        }
      } else if (s.type === "RSI" && last.rsi) {
        const oversold = parseFloat(s.rsiOversold?.toString() ?? "30");
        const overbought = parseFloat(s.rsiOverbought?.toString() ?? "70");
        if (last.rsi < oversold) { type = "BUY"; reason = `RSI oversold at ${last.rsi}`; strength = 0.9; }
        else if (last.rsi > overbought) { type = "SELL"; reason = `RSI overbought at ${last.rsi}`; strength = 0.9; }
        else { reason = `RSI neutral at ${last.rsi}`; strength = 0.4; }
      } else if (s.type === "TREND_FOLLOWING") {
        const diff = price - (last.sma50 ?? price);
        if (diff > 5) { type = "BUY"; reason = `Price ${price} trending above MA`; strength = 0.7; }
        else if (diff < -5) { type = "SELL"; reason = `Price ${price} trending below MA`; strength = 0.7; }
        else { reason = "Trend unclear"; strength = 0.2; }
      } else if (s.type === "COMBINED") {
        const rsi = last.rsi ?? 50;
        if (rsi < 35 && last.sma20 && last.sma50 && last.sma20 > last.sma50) {
          type = "BUY"; reason = "RSI oversold + bullish MA alignment"; strength = 0.95;
        } else if (rsi > 65 && last.sma20 && last.sma50 && last.sma20 < last.sma50) {
          type = "SELL"; reason = "RSI overbought + bearish MA alignment"; strength = 0.95;
        } else {
          reason = "Mixed indicators"; strength = 0.3;
        }
      }

      return {
        strategyId: s.id,
        strategyName: s.name,
        type,
        strength,
        price,
        reason,
        timestamp: new Date().toISOString(),
      };
    });

    res.json(signals);
  } catch (err) {
    req.log.error({ err }, "Failed to get signals");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
