let currentPrice = 2374.50;
let lastUpdated = Date.now();

function simulatePriceMove(): void {
  const elapsed = (Date.now() - lastUpdated) / 1000;
  const volatility = 0.0002;
  const drift = 0.000005;
  const steps = Math.min(Math.floor(elapsed / 5), 20);
  for (let i = 0; i < steps; i++) {
    const change = currentPrice * (drift + volatility * (Math.random() * 2 - 1));
    currentPrice = Math.max(1800, Math.min(3200, currentPrice + change));
  }
  if (steps > 0) lastUpdated = Date.now();
}

export function getCurrentGoldPrice(): number {
  simulatePriceMove();
  return parseFloat(currentPrice.toFixed(2));
}

export function generateHistoricalPrices(
  periodDays: number,
  intervalMinutes: number,
): Array<{
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}> {
  const candles: Array<{
    timestamp: string;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
  }> = [];

  const now = Date.now();
  const totalMinutes = periodDays * 24 * 60;
  const steps = Math.floor(totalMinutes / intervalMinutes);

  let price = currentPrice - (steps * 0.01 * (Math.random() * 2 - 1));
  price = Math.max(2100, Math.min(2800, price));

  for (let i = steps; i >= 0; i--) {
    const ts = now - i * intervalMinutes * 60 * 1000;
    const open = price;
    const volatility = 0.0003 * intervalMinutes;
    const change = price * volatility * (Math.random() * 2 - 1);
    const close = Math.max(1800, Math.min(3200, price + change));
    const rangeSize = Math.abs(close - open) + price * 0.0001 * intervalMinutes;
    const high = Math.max(open, close) + rangeSize * Math.random() * 0.5;
    const low = Math.min(open, close) - rangeSize * Math.random() * 0.5;
    const volume = Math.floor(50000 + Math.random() * 200000);

    candles.push({
      timestamp: new Date(ts).toISOString(),
      open: parseFloat(open.toFixed(2)),
      high: parseFloat(high.toFixed(2)),
      low: parseFloat(Math.max(1800, low).toFixed(2)),
      close: parseFloat(close.toFixed(2)),
      volume,
    });
    price = close;
  }

  return candles;
}

export function addTechnicalIndicators(
  candles: Array<{
    timestamp: string;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
  }>,
): Array<{
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  sma20: number | null;
  sma50: number | null;
  ema9: number | null;
  rsi: number | null;
}> {
  const closes = candles.map((c) => c.close);

  const sma = (arr: number[], period: number, i: number): number | null => {
    if (i < period - 1) return null;
    const slice = arr.slice(i - period + 1, i + 1);
    return parseFloat((slice.reduce((a, b) => a + b, 0) / period).toFixed(2));
  };

  const emaArr: (number | null)[] = [];
  const emaPeriod = 9;
  const k = 2 / (emaPeriod + 1);
  for (let i = 0; i < closes.length; i++) {
    if (i < emaPeriod - 1) {
      emaArr.push(null);
    } else if (i === emaPeriod - 1) {
      const avg = closes.slice(0, emaPeriod).reduce((a, b) => a + b, 0) / emaPeriod;
      emaArr.push(parseFloat(avg.toFixed(2)));
    } else {
      const prev = emaArr[i - 1]!;
      emaArr.push(parseFloat(((closes[i] - prev) * k + prev).toFixed(2)));
    }
  }

  const rsiArr: (number | null)[] = [];
  const rsiPeriod = 14;
  for (let i = 0; i < closes.length; i++) {
    if (i < rsiPeriod) {
      rsiArr.push(null);
      continue;
    }
    let gains = 0, losses = 0;
    for (let j = i - rsiPeriod + 1; j <= i; j++) {
      const diff = closes[j] - closes[j - 1];
      if (diff > 0) gains += diff;
      else losses += Math.abs(diff);
    }
    const avgGain = gains / rsiPeriod;
    const avgLoss = losses / rsiPeriod;
    if (avgLoss === 0) { rsiArr.push(100); continue; }
    const rs = avgGain / avgLoss;
    rsiArr.push(parseFloat((100 - 100 / (1 + rs)).toFixed(2)));
  }

  return candles.map((c, i) => ({
    ...c,
    sma20: sma(closes, 20, i),
    sma50: sma(closes, 50, i),
    ema9: emaArr[i] ?? null,
    rsi: rsiArr[i] ?? null,
  }));
}
