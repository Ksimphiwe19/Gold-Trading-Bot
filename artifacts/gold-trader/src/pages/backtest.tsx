import { useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  useGetStrategies,
  useRunBacktest,
  useGetBacktestResults, getGetBacktestResultsQueryKey,
  useGetBacktestResult,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { PlayCircle, TrendingUp, TrendingDown, BarChart2, AlertTriangle } from "lucide-react";

export default function Backtest() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: strategies = [] } = useGetStrategies();
  const { data: results = [] } = useGetBacktestResults();
  const runBacktest = useRunBacktest();

  const [selectedResultId, setSelectedResultId] = useState<number | null>(null);
  const { data: selectedResult } = useGetBacktestResult(selectedResultId ?? 0, {
    query: { enabled: !!selectedResultId },
  });

  const [form, setForm] = useState({
    strategyId: "",
    startDate: "2024-01-01",
    endDate: "2024-06-30",
    initialCapital: "100000",
  });

  const [running, setRunning] = useState(false);

  const handleRun = async () => {
    if (!form.strategyId) {
      toast({ title: "Error", description: "Please select a strategy", variant: "destructive" });
      return;
    }
    setRunning(true);
    try {
      const result = await runBacktest.mutateAsync({
        data: {
          strategyId: parseInt(form.strategyId),
          startDate: form.startDate,
          endDate: form.endDate,
          initialCapital: parseFloat(form.initialCapital),
        },
      });
      queryClient.invalidateQueries({ queryKey: getGetBacktestResultsQueryKey() });
      setSelectedResultId(result.id);
      toast({ title: "Backtest complete", description: `${result.totalTrades} trades simulated` });
    } catch {
      toast({ title: "Error", description: "Failed to run backtest", variant: "destructive" });
    } finally {
      setRunning(false);
    }
  };

  const displayResult = selectedResult ?? (results.length > 0 ? results[results.length - 1] : null);

  const chartData = displayResult?.equityCurve
    ? (displayResult.equityCurve as Array<{ timestamp: string; equity: number; drawdown: number }>)
      .filter((_, i) => i % 4 === 0)
      .map((p) => ({
        time: new Date(p.timestamp).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        equity: p.equity,
        drawdown: p.drawdown,
      }))
    : [];

  return (
    <div className="p-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Backtesting</h1>
        <p className="text-muted-foreground mt-1">Simulate your strategy against historical gold price data</p>
      </div>

      {/* Risk Warning */}
      <div className="flex items-start gap-3 p-4 rounded-lg bg-yellow-500/10 border border-yellow-500/30">
        <AlertTriangle className="h-5 w-5 text-yellow-500 mt-0.5 shrink-0" />
        <p className="text-sm text-yellow-200/90">
          Backtesting uses simulated historical data. Past performance does not guarantee future results.
          Backtest results may overfit to historical data and are not predictive of live trading performance.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Config Panel */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <PlayCircle className="h-5 w-5 text-primary" />
              Run Backtest
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Strategy</Label>
              <Select value={form.strategyId} onValueChange={(v) => setForm((f) => ({ ...f, strategyId: v }))}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select strategy" />
                </SelectTrigger>
                <SelectContent>
                  {strategies.map((s) => (
                    <SelectItem key={s.id} value={s.id.toString()}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Start Date</Label>
              <Input type="date" className="mt-1" value={form.startDate}
                onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} />
            </div>
            <div>
              <Label>End Date</Label>
              <Input type="date" className="mt-1" value={form.endDate}
                onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} />
            </div>
            <div>
              <Label>Initial Capital (USD)</Label>
              <Input type="number" className="mt-1" value={form.initialCapital}
                onChange={(e) => setForm((f) => ({ ...f, initialCapital: e.target.value }))} />
            </div>
            <Button onClick={handleRun} disabled={running} className="w-full bg-primary text-primary-foreground">
              {running ? "Running..." : "Run Backtest"}
            </Button>
          </CardContent>
        </Card>

        {/* Results History */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <BarChart2 className="h-5 w-5 text-primary" />
              Past Results
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 max-h-80 overflow-y-auto">
            {results.length === 0 ? (
              <p className="text-muted-foreground text-sm text-center py-4">No backtest results yet</p>
            ) : (
              results.slice().reverse().map((r) => (
                <div
                  key={r.id}
                  onClick={() => setSelectedResultId(r.id)}
                  className={`p-3 rounded-lg cursor-pointer border transition-all ${selectedResultId === r.id || (!selectedResultId && r.id === results[results.length - 1]?.id)
                    ? "border-primary/50 bg-primary/10"
                    : "border-border hover:border-border/80 hover:bg-muted/10"
                    }`}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-sm font-medium">{r.strategyName}</p>
                      <p className="text-xs text-muted-foreground">{r.startDate} – {r.endDate}</p>
                    </div>
                    <span className={`text-sm font-mono font-bold ${r.totalReturnPercent >= 0 ? "text-green-500" : "text-red-500"}`}>
                      {r.totalReturnPercent >= 0 ? "+" : ""}{r.totalReturnPercent.toFixed(1)}%
                    </span>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Key Stats */}
        {displayResult && (
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="text-base font-semibold">Performance Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {[
                  { label: "Total Return", value: `${displayResult.totalReturnPercent >= 0 ? "+" : ""}${displayResult.totalReturnPercent.toFixed(2)}%`, color: displayResult.totalReturnPercent >= 0 ? "text-green-500" : "text-red-500" },
                  { label: "Final Capital", value: `$${displayResult.finalCapital.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
                  { label: "Win Rate", value: `${displayResult.winRate.toFixed(1)}%` },
                  { label: "Total Trades", value: displayResult.totalTrades },
                  { label: "Winning / Losing", value: `${displayResult.winningTrades} / ${displayResult.losingTrades}` },
                  { label: "Avg Win", value: `$${displayResult.avgWin.toFixed(2)}`, color: "text-green-500" },
                  { label: "Avg Loss", value: `$${displayResult.avgLoss.toFixed(2)}`, color: "text-red-500" },
                  { label: "Max Drawdown", value: `${displayResult.maxDrawdown.toFixed(2)}%`, color: "text-red-400" },
                  { label: "Sharpe Ratio", value: displayResult.sharpeRatio.toFixed(3) },
                ].map((s) => (
                  <div key={s.label} className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">{s.label}</span>
                    <span className={`font-mono font-semibold ${s.color ?? "text-foreground"}`}>{s.value}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Equity Curve */}
      {chartData.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="text-base font-semibold">Equity Curve</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="equityGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#D4AF37" stopOpacity={0.3} />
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
                    <Area type="monotone" dataKey="equity" stroke="#D4AF37" strokeWidth={2} fill="url(#equityGrad)" dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}
    </div>
  );
}
