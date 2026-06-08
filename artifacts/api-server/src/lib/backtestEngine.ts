import { generateHistoricalPrices, addTechnicalIndicators } from "./priceService.js";
import type { Strategy } from "@workspace/db";

interface BacktestTrade {
  direction: "LONG" | "SHORT";
  entryPrice: number;
  exitPrice: number | null;
  quantity: number;
  stopLoss: number | null;
  takeProfit: number | null;
  status: "open" | "closed";
  pnl: number | null;
  pnlPercent: number | null;
  openedAt: string;
  closedAt: string | null;
  strategyId: number | null;
  strategyName: string | null;
  notes: string | null;
}

interface EquityPoint {
  timestamp: string;
  equity: number;
  drawdown: number;
}

interface BacktestStats {
  finalCapital: number;
  totalReturn: number;
  totalReturnPercent: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  avgWin: number;
  avgLoss: number;
  maxDrawdown: number;
  sharpeRatio: number;
  equityCurve: EquityPoint[];
  trades: BacktestTrade[];
}

export function runBacktest(
  strategy: Strategy,
  startDate: string,
  endDate: string,
  initialCapital: number,
): BacktestStats {
  const startMs = new Date(startDate).getTime();
  const endMs = new Date(endDate).getTime();
  const periodDays = Math.ceil((endMs - startMs) / (1000 * 60 * 60 * 24));

  const rawCandles = generateHistoricalPrices(periodDays, 60);
  const candles = addTechnicalIndicators(rawCandles);

  const filteredCandles = candles.filter((c) => {
    const ts = new Date(c.timestamp).getTime();
    return ts >= startMs && ts <= endMs;
  });

  let capital = initialCapital;
  let peakCapital = initialCapital;
  let maxDrawdown = 0;
  const trades: BacktestTrade[] = [];
  const equityCurve: EquityPoint[] = [];
  let openTrade: BacktestTrade | null = null;

  const stopLoss = parseFloat(strategy.stopLossPercent?.toString() ?? "2");
  const takeProfit = parseFloat(strategy.takeProfitPercent?.toString() ?? "4");
  const riskPct = parseFloat(strategy.riskPerTrade?.toString() ?? "1");

  for (let i = 50; i < filteredCandles.length; i++) {
    const candle = filteredCandles[i];
    const prev = filteredCandles[i - 1];

    if (openTrade) {
      const price = candle.close;
      const entry = openTrade.entryPrice;
      const sl = openTrade.stopLoss;
      const tp = openTrade.takeProfit;

      let shouldClose = false;
      let exitPrice = price;

      if (openTrade.direction === "LONG") {
        if (sl && price <= sl) { shouldClose = true; exitPrice = sl; }
        else if (tp && price >= tp) { shouldClose = true; exitPrice = tp; }
      } else {
        if (sl && price >= sl) { shouldClose = true; exitPrice = sl; }
        else if (tp && price <= tp) { shouldClose = true; exitPrice = tp; }
      }

      if (!shouldClose && i === filteredCandles.length - 1) {
        shouldClose = true;
        exitPrice = price;
      }

      if (shouldClose) {
        const priceDiff = openTrade.direction === "LONG"
          ? exitPrice - entry
          : entry - exitPrice;
        const pnl = priceDiff * openTrade.quantity;
        const pnlPercent = (priceDiff / entry) * 100;
        capital += pnl;

        openTrade.exitPrice = exitPrice;
        openTrade.closedAt = candle.timestamp;
        openTrade.status = "closed";
        openTrade.pnl = parseFloat(pnl.toFixed(4));
        openTrade.pnlPercent = parseFloat(pnlPercent.toFixed(4));
        trades.push({ ...openTrade });
        openTrade = null;

        if (capital > peakCapital) peakCapital = capital;
        const dd = ((peakCapital - capital) / peakCapital) * 100;
        if (dd > maxDrawdown) maxDrawdown = dd;
      }
    }

    if (!openTrade) {
      const signal = generateSignal(strategy, filteredCandles, i);
      if (signal && signal !== "HOLD") {
        const price = candle.close;
        const tradeCapital = capital * (riskPct / 100);
        const quantity = parseFloat((tradeCapital / price).toFixed(6));

        const sl = signal === "BUY"
          ? price * (1 - stopLoss / 100)
          : price * (1 + stopLoss / 100);
        const tp = signal === "BUY"
          ? price * (1 + takeProfit / 100)
          : price * (1 - takeProfit / 100);

        openTrade = {
          direction: signal === "BUY" ? "LONG" : "SHORT",
          entryPrice: price,
          exitPrice: null,
          quantity,
          stopLoss: parseFloat(sl.toFixed(2)),
          takeProfit: parseFloat(tp.toFixed(2)),
          status: "open",
          pnl: null,
          pnlPercent: null,
          openedAt: candle.timestamp,
          closedAt: null,
          strategyId: strategy.id,
          strategyName: strategy.name,
          notes: `Backtest signal: ${signal}`,
        };
      }
    }

    const drawdown = peakCapital > 0 ? ((peakCapital - capital) / peakCapital) * 100 : 0;
    equityCurve.push({
      timestamp: candle.timestamp,
      equity: parseFloat(capital.toFixed(2)),
      drawdown: parseFloat(drawdown.toFixed(4)),
    });
  }

  const closedTrades = trades.filter((t) => t.status === "closed" && t.pnl !== null);
  const winners = closedTrades.filter((t) => (t.pnl ?? 0) > 0);
  const losers = closedTrades.filter((t) => (t.pnl ?? 0) <= 0);
  const totalReturn = capital - initialCapital;
  const totalReturnPercent = (totalReturn / initialCapital) * 100;
  const winRate = closedTrades.length > 0 ? (winners.length / closedTrades.length) * 100 : 0;
  const avgWin = winners.length > 0
    ? winners.reduce((s, t) => s + (t.pnl ?? 0), 0) / winners.length
    : 0;
  const avgLoss = losers.length > 0
    ? losers.reduce((s, t) => s + (t.pnl ?? 0), 0) / losers.length
    : 0;

  const returns = closedTrades.map((t) => (t.pnlPercent ?? 0) / 100);
  const avgReturn = returns.length > 0 ? returns.reduce((a, b) => a + b, 0) / returns.length : 0;
  const stdReturn = returns.length > 1
    ? Math.sqrt(returns.reduce((s, r) => s + Math.pow(r - avgReturn, 2), 0) / (returns.length - 1))
    : 1;
  const sharpeRatio = stdReturn > 0 ? (avgReturn / stdReturn) * Math.sqrt(252) : 0;

  return {
    finalCapital: parseFloat(capital.toFixed(4)),
    totalReturn: parseFloat(totalReturn.toFixed(4)),
    totalReturnPercent: parseFloat(totalReturnPercent.toFixed(4)),
    totalTrades: closedTrades.length,
    winningTrades: winners.length,
    losingTrades: losers.length,
    winRate: parseFloat(winRate.toFixed(4)),
    avgWin: parseFloat(avgWin.toFixed(4)),
    avgLoss: parseFloat(avgLoss.toFixed(4)),
    maxDrawdown: parseFloat(maxDrawdown.toFixed(4)),
    sharpeRatio: parseFloat(sharpeRatio.toFixed(4)),
    equityCurve,
    trades,
  };
}

function generateSignal(
  strategy: Strategy,
  candles: ReturnType<typeof addTechnicalIndicators>,
  i: number,
): "BUY" | "SELL" | "HOLD" {
  const c = candles[i];
  const prev = candles[i - 1];

  switch (strategy.type) {
    case "MA_CROSSOVER": {
      if (!c.sma20 || !c.sma50 || !prev.sma20 || !prev.sma50) return "HOLD";
      if (prev.sma20 <= prev.sma50 && c.sma20 > c.sma50) return "BUY";
      if (prev.sma20 >= prev.sma50 && c.sma20 < c.sma50) return "SELL";
      return "HOLD";
    }
    case "RSI": {
      const oversold = parseFloat(strategy.rsiOversold?.toString() ?? "30");
      const overbought = parseFloat(strategy.rsiOverbought?.toString() ?? "70");
      if (!c.rsi || !prev.rsi) return "HOLD";
      if (prev.rsi <= oversold && c.rsi > oversold) return "BUY";
      if (prev.rsi >= overbought && c.rsi < overbought) return "SELL";
      return "HOLD";
    }
    case "TREND_FOLLOWING": {
      const period = strategy.trendPeriod ?? 20;
      if (i < period) return "HOLD";
      const slice = candles.slice(i - period, i).map((x) => x.close);
      const avgPrice = slice.reduce((a, b) => a + b, 0) / slice.length;
      const trendStrength = (c.close - avgPrice) / avgPrice;
      if (trendStrength > 0.005) return "BUY";
      if (trendStrength < -0.005) return "SELL";
      return "HOLD";
    }
    case "COMBINED": {
      const signals: ("BUY" | "SELL" | "HOLD")[] = [];
      if (c.sma20 && c.sma50 && prev.sma20 && prev.sma50) {
        if (prev.sma20 <= prev.sma50 && c.sma20 > c.sma50) signals.push("BUY");
        else if (prev.sma20 >= prev.sma50 && c.sma20 < c.sma50) signals.push("SELL");
        else signals.push("HOLD");
      }
      if (c.rsi && prev.rsi) {
        const oversold = parseFloat(strategy.rsiOversold?.toString() ?? "30");
        const overbought = parseFloat(strategy.rsiOverbought?.toString() ?? "70");
        if (prev.rsi <= oversold && c.rsi > oversold) signals.push("BUY");
        else if (prev.rsi >= overbought && c.rsi < overbought) signals.push("SELL");
        else signals.push("HOLD");
      }
      const buys = signals.filter((s) => s === "BUY").length;
      const sells = signals.filter((s) => s === "SELL").length;
      if (buys > sells && buys >= 1) return "BUY";
      if (sells > buys && sells >= 1) return "SELL";
      return "HOLD";
    }
    default:
      return "HOLD";
  }
}
