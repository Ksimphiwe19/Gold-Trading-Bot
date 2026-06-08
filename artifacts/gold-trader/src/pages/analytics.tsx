import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import {
  useGetAnalyticsSummary,
  useGetPortfolioPerformance,
  getGetPortfolioPerformanceQueryKey,
} from "@workspace/api-client-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell,
} from "recharts";
import { TrendingUp, TrendingDown, Award, AlertTriangle, Target, BarChart2 } from "lucide-react";

const metrics = [
  { key: "winRate", label: "Win Rate", format: (v: number) => `${v.toFixed(1)}%`, icon: Target, color: "text-primary" },
  { key: "profitFactor", label: "Profit Factor", format: (v: number) => v.toFixed(2), icon: TrendingUp, color: "text-green-500" },
  { key: "sharpeRatio", label: "Sharpe Ratio", format: (v: number) => v.toFixed(3), icon: Award, color: "text-blue-400" },
  { key: "maxDrawdown", label: "Max Drawdown", format: (v: number) => `${v.toFixed(2)}%`, icon: TrendingDown, color: "text-red-500" },
  { key: "totalPnl", label: "Total P&L", format: (v: number) => `${v >= 0 ? "+" : ""}$${v.toFixed(2)}`, icon: BarChart2, color: v => v >= 0 ? "text-green-500" : "text-red-500" },
  { key: "totalPnlPercent", label: "Total Return", format: (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`, icon: TrendingUp, color: v => v >= 0 ? "text-green-500" : "text-red-500" },
];

export default function Analytics() {
  const [period, setPeriod] = useState<"1d" | "1w" | "1m" | "3m" | "all">("1m");
  const { data: summary, isLoading } = useGetAnalyticsSummary();
  const { data: performance = [] } = useGetPortfolioPerformance({ period }, {
    query: { queryKey: getGetPortfolioPerformanceQueryKey({ period }) },
  });

  const chartData = performance
    .filter((_, i) => i % Math.max(1, Math.floor(performance.length / 60)) === 0)
    .map((p) => ({
      time: new Date(p.timestamp).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      equity: p.equity,
      drawdown: -p.drawdown,
    }));

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Performance Analytics</h1>
          <p className="text-muted-foreground mt-1">Paper trading performance overview</p>
        </div>
        <Select value={period} onValueChange={(v) => setPeriod(v as typeof period)}>
          <SelectTrigger className="w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {[{ v: "1d", l: "1 Day" }, { v: "1w", l: "1 Week" }, { v: "1m", l: "1 Month" }, { v: "3m", l: "3 Months" }, { v: "all", l: "All Time" }].map((o) => (
              <SelectItem key={o.v} value={o.v}>{o.l}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Metrics Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="bg-card border-border">
              <CardContent className="pt-5 pb-5">
                <div className="h-4 w-24 bg-muted/30 rounded animate-pulse mb-2" />
                <div className="h-8 w-20 bg-muted/30 rounded animate-pulse" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : summary ? (
        <motion.div className="grid grid-cols-2 md:grid-cols-3 gap-4" initial="hidden" animate="visible" variants={{ visible: { transition: { staggerChildren: 0.07 } } }}>
          {metrics.map((m) => {
            const val = summary[m.key as keyof typeof summary] as number ?? 0;
            const colorClass = typeof m.color === "function" ? m.color(val) : m.color;
            return (
              <motion.div key={m.key} variants={{ hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0 } }}>
                <Card className="bg-card border-border hover:border-primary/30 transition-colors">
                  <CardContent className="pt-5 pb-5">
                    <div className="flex items-center gap-2 mb-2">
                      <m.icon className={`h-4 w-4 ${colorClass}`} />
                      <span className="text-xs text-muted-foreground uppercase tracking-wider">{m.label}</span>
                    </div>
                    <div className={`text-2xl font-mono font-bold ${colorClass}`}>{m.format(val)}</div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </motion.div>
      ) : null}

      {/* Secondary stats */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Total Trades", value: summary.totalTrades },
            { label: "Open Trades", value: summary.openTrades },
            { label: "Avg Win", value: `$${summary.avgWin.toFixed(2)}`, color: "text-green-500" },
            { label: "Avg Loss", value: `$${summary.avgLoss.toFixed(2)}`, color: "text-red-500" },
            { label: "Best Trade", value: summary.bestTrade !== null ? `$${summary.bestTrade.toFixed(2)}` : "—", color: "text-green-500" },
            { label: "Worst Trade", value: summary.worstTrade !== null ? `$${summary.worstTrade.toFixed(2)}` : "—", color: "text-red-500" },
            { label: "Avg Hold Time", value: summary.avgHoldingTime !== null ? `${summary.avgHoldingTime.toFixed(1)}h` : "—" },
            { label: "Win / Loss", value: summary.totalTrades > 0 ? `${Math.round(summary.winRate / 100 * summary.totalTrades)} / ${summary.totalTrades - Math.round(summary.winRate / 100 * summary.totalTrades)}` : "—" },
          ].map((s) => (
            <Card key={s.label} className="bg-card border-border">
              <CardContent className="pt-4 pb-4">
                <div className="text-xs text-muted-foreground uppercase tracking-wider mb-1">{s.label}</div>
                <div className={`text-xl font-mono font-semibold ${s.color ?? "text-foreground"}`}>{s.value}</div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Equity Curve */}
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Equity Curve</CardTitle>
        </CardHeader>
        <CardContent>
          {chartData.length < 2 ? (
            <div className="h-48 flex items-center justify-center text-muted-foreground">
              <p>No performance data for this period. Close some trades to see the equity curve.</p>
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="equityFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#D4AF37" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#D4AF37" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="time" tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#1a1d27", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "8px" }}
                    labelStyle={{ color: "#9ca3af" }}
                    formatter={(v: number) => [`$${v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, "Equity"]}
                  />
                  <Area type="monotone" dataKey="equity" stroke="#D4AF37" strokeWidth={2} fill="url(#equityFill)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Drawdown Chart */}
      {chartData.length >= 2 && (
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-red-400" />
              Drawdown (%)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-40">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="ddFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ef4444" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="time" tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v.toFixed(1)}%`} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#1a1d27", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "8px" }}
                    formatter={(v: number) => [`${Math.abs(v).toFixed(2)}%`, "Drawdown"]}
                  />
                  <Area type="monotone" dataKey="drawdown" stroke="#ef4444" strokeWidth={1.5} fill="url(#ddFill)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
