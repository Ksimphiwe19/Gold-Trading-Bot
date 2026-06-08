import { useEffect, useState, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  useGetCurrentPrice,
  getGetCurrentPriceQueryKey,
  useGetPriceHistory,
  getGetPriceHistoryQueryKey,
  useGetPortfolio,
  useGetLatestSignals,
} from "@workspace/api-client-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine,
} from "recharts";
import {
  ArrowUpIcon, ArrowDownIcon, TrendingUp, TrendingDown,
  DollarSign, Activity, Target, Zap,
} from "lucide-react";

const PERIODS = ["1H", "4H", "1D", "1W"] as const;
type Period = typeof PERIODS[number];

const PERIOD_POINTS: Record<Period, number> = { "1H": 60, "4H": 240, "1D": 288, "1W": 336 };

export default function Dashboard() {
  const queryClient = useQueryClient();
  const [period, setPeriod] = useState<Period>("1D");

  const { data: currentPrice, isLoading: isLoadingPrice } = useGetCurrentPrice();
  const { data: portfolio } = useGetPortfolio();
  const { data: signals = [] } = useGetLatestSignals();
  const { data: history = [], isLoading: isLoadingHistory } = useGetPriceHistory(
    { limit: PERIOD_POINTS[period] },
    { query: { queryKey: getGetPriceHistoryQueryKey({ limit: PERIOD_POINTS[period] }) } }
  );

  // Track price stream for sparkle effect
  const prevPrice = useRef<number | null>(null);
  const [priceFlash, setPriceFlash] = useState<"up" | "down" | null>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      queryClient.invalidateQueries({ queryKey: getGetCurrentPriceQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetPriceHistoryQueryKey({ limit: PERIOD_POINTS[period] }) });
    }, 5000);
    return () => clearInterval(interval);
  }, [queryClient, period]);

  useEffect(() => {
    if (currentPrice && prevPrice.current !== null) {
      setPriceFlash(currentPrice.price > prevPrice.current ? "up" : "down");
      const t = setTimeout(() => setPriceFlash(null), 600);
      return () => clearTimeout(t);
    }
    if (currentPrice) prevPrice.current = currentPrice.price;
  }, [currentPrice?.price]);

  const isPositive = currentPrice && currentPrice.change >= 0;

  const chartData = history.map((p) => ({
    time: new Date(p.timestamp).toLocaleTimeString("en-US", {
      hour: "2-digit", minute: "2-digit",
      ...(period === "1W" ? { month: "short", day: "numeric" } : {}),
    }),
    price: p.price,
    high: p.high,
    low: p.low,
  }));

  const chartMin = chartData.length ? Math.min(...chartData.map((d) => d.price)) * 0.9995 : undefined;
  const chartMax = chartData.length ? Math.max(...chartData.map((d) => d.price)) * 1.0005 : undefined;

  const activeSignals = signals.filter((s) => s.action !== "HOLD");

  return (
    <div className="p-8 space-y-6">
      {/* Header with live price */}
      <div className="flex items-start justify-between">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Dashboard</h1>

        <div className="flex flex-col items-end">
          <div className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mb-1">Live XAU/USD</div>
          {isLoadingPrice ? (
            <div className="h-10 w-36 animate-pulse bg-muted rounded" />
          ) : currentPrice ? (
            <div className="flex items-baseline gap-3">
              <span
                className={`text-4xl font-mono font-bold transition-colors duration-300 ${
                  priceFlash === "up" ? "text-green-400" :
                  priceFlash === "down" ? "text-red-400" :
                  isPositive ? "text-green-500" : "text-red-500"
                }`}
              >
                ${currentPrice.price.toFixed(2)}
              </span>
              <span className={`text-base font-mono flex items-center gap-1 ${isPositive ? "text-green-500" : "text-red-500"}`}>
                {isPositive ? <ArrowUpIcon className="h-4 w-4" /> : <ArrowDownIcon className="h-4 w-4" />}
                {Math.abs(currentPrice.change).toFixed(2)} ({Math.abs(currentPrice.changePercent).toFixed(2)}%)
              </span>
            </div>
          ) : (
            <div className="text-xl text-muted-foreground">Unavailable</div>
          )}
        </div>
      </div>

      {/* Portfolio Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Total Balance", icon: <DollarSign className="h-4 w-4 text-primary" />,
            value: `$${portfolio?.balance?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) ?? "0.00"}`,
          },
          {
            label: "Unrealized P&L", icon: <TrendingUp className="h-4 w-4 text-primary" />,
            value: `${(portfolio?.unrealizedPnl ?? 0) >= 0 ? "+" : ""}$${portfolio?.unrealizedPnl?.toFixed(2) ?? "0.00"}`,
            color: (portfolio?.unrealizedPnl ?? 0) >= 0 ? "text-green-500" : "text-red-500",
          },
          {
            label: "Open Positions", icon: <Activity className="h-4 w-4 text-primary" />,
            value: portfolio?.openPositions ?? 0,
          },
          {
            label: "Win Rate", icon: <Target className="h-4 w-4 text-primary" />,
            value: `${portfolio?.winRate?.toFixed(1) ?? "0.0"}%`,
          },
        ].map((m) => (
          <Card key={m.label} className="bg-card border-border">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-2 mb-2">
                <div className="p-1.5 rounded-md bg-primary/10">{m.icon}</div>
                <span className="text-xs text-muted-foreground uppercase tracking-wider">{m.label}</span>
              </div>
              <div className={`text-2xl font-mono font-bold ${m.color ?? "text-foreground"}`}>{m.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Price Chart */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold">XAU/USD Price</CardTitle>
            <div className="flex gap-1">
              {PERIODS.map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`px-2.5 py-1 text-xs rounded font-medium transition-colors ${
                    period === p
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/30"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoadingHistory ? (
            <div className="h-56 flex items-center justify-center">
              <div className="h-4 w-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="priceGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={isPositive ? "#22c55e" : "#ef4444"} stopOpacity={0.25} />
                      <stop offset="95%" stopColor={isPositive ? "#22c55e" : "#ef4444"} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis
                    dataKey="time"
                    tick={{ fill: "#6b7280", fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    domain={[chartMin, chartMax]}
                    tick={{ fill: "#6b7280", fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `$${v.toFixed(0)}`}
                    width={60}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#1a1d27",
                      border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                    labelStyle={{ color: "#9ca3af" }}
                    formatter={(v: number) => [`$${v.toFixed(2)}`, "Price"]}
                  />
                  {currentPrice && (
                    <ReferenceLine
                      y={currentPrice.price}
                      stroke={isPositive ? "#22c55e" : "#ef4444"}
                      strokeDasharray="4 4"
                      strokeOpacity={0.6}
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey="price"
                    stroke={isPositive ? "#22c55e" : "#ef4444"}
                    strokeWidth={2}
                    fill="url(#priceGrad)"
                    dot={false}
                    activeDot={{ r: 3 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Signals */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Zap className="h-4 w-4 text-primary" />
              Latest Strategy Signals
            </CardTitle>
          </CardHeader>
          <CardContent>
            {signals.length === 0 ? (
              <p className="text-muted-foreground text-sm text-center py-4">No signals yet. Activate a strategy to generate signals.</p>
            ) : (
              <div className="space-y-2">
                {signals.slice(0, 6).map((s, i) => (
                  <div key={i} className={`flex items-center justify-between p-3 rounded-lg border ${
                    s.action === "BUY" ? "border-green-500/30 bg-green-500/5" :
                    s.action === "SELL" ? "border-red-500/30 bg-red-500/5" :
                    "border-border/40 bg-muted/5"
                  }`}>
                    <div className="flex items-center gap-3">
                      {s.action === "BUY"
                        ? <TrendingUp className="h-4 w-4 text-green-500" />
                        : s.action === "SELL"
                        ? <TrendingDown className="h-4 w-4 text-red-500" />
                        : <Activity className="h-4 w-4 text-muted-foreground" />}
                      <div>
                        <p className="text-sm font-medium">{s.strategyName}</p>
                        <p className="text-xs text-muted-foreground">{s.reason}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm">${s.price?.toFixed(2)}</span>
                      <Badge className={`text-xs font-bold ${
                        s.action === "BUY" ? "bg-green-500/20 text-green-400 border-green-500/30" :
                        s.action === "SELL" ? "bg-red-500/20 text-red-400 border-red-500/30" :
                        "bg-muted text-muted-foreground"
                      }`}>
                        {s.action}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Market Info */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />
              Market Overview
            </CardTitle>
          </CardHeader>
          <CardContent>
            {currentPrice ? (
              <div className="space-y-3">
                {[
                  { label: "Current Price", value: `$${currentPrice.price.toFixed(2)}`, color: isPositive ? "text-green-500" : "text-red-500" },
                  { label: "24h Change", value: `${isPositive ? "+" : ""}${currentPrice.change.toFixed(2)} (${currentPrice.changePercent.toFixed(2)}%)`, color: isPositive ? "text-green-500" : "text-red-500" },
                  { label: "24h High", value: `$${currentPrice.high24h?.toFixed(2) ?? "—"}`, color: "text-green-400" },
                  { label: "24h Low", value: `$${currentPrice.low24h?.toFixed(2) ?? "—"}`, color: "text-red-400" },
                  { label: "Bid/Ask Spread", value: currentPrice.high24h && currentPrice.low24h ? `$${(currentPrice.high24h - currentPrice.low24h).toFixed(2)}` : "—" },
                  { label: "Active Signals", value: activeSignals.length > 0 ? `${activeSignals.length} signal${activeSignals.length > 1 ? "s" : ""}` : "No signals", color: activeSignals.length > 0 ? "text-primary" : undefined },
                ].map((row) => (
                  <div key={row.label} className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">{row.label}</span>
                    <span className={`font-mono font-semibold ${row.color ?? "text-foreground"}`}>{row.value}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-4 text-center text-muted-foreground">Loading market data...</div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
