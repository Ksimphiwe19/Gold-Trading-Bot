import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  useGetTrades, getGetTradesQueryKey,
  useCreateTrade, useCloseTrade, useDeleteTrade,
  useGetCurrentPrice,
} from "@workspace/api-client-react";
import { TrendingUp, TrendingDown, Plus, X, DollarSign, CheckCircle } from "lucide-react";

export default function Trades() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "closed">("all");
  const [openTradeOpen, setOpenTradeOpen] = useState(false);
  const [closeTradeId, setCloseTradeId] = useState<number | null>(null);
  const [exitPrice, setExitPrice] = useState("");

  const { data: trades = [], isLoading } = useGetTrades({ status: statusFilter });
  const { data: currentPrice } = useGetCurrentPrice();
  const createTrade = useCreateTrade();
  const closeTrade = useCloseTrade();
  const deleteTrade = useDeleteTrade();

  const [form, setForm] = useState({
    direction: "LONG" as "LONG" | "SHORT",
    entryPrice: "",
    quantity: "",
    stopLoss: "",
    takeProfit: "",
    notes: "",
  });

  const handleCreate = async () => {
    if (!form.entryPrice || !form.quantity) {
      toast({ title: "Error", description: "Entry price and quantity are required", variant: "destructive" });
      return;
    }
    try {
      await createTrade.mutateAsync({
        data: {
          direction: form.direction,
          entryPrice: parseFloat(form.entryPrice),
          quantity: parseFloat(form.quantity),
          stopLoss: form.stopLoss ? parseFloat(form.stopLoss) : null,
          takeProfit: form.takeProfit ? parseFloat(form.takeProfit) : null,
          notes: form.notes || null,
        },
      });
      queryClient.invalidateQueries({ queryKey: getGetTradesQueryKey() });
      setOpenTradeOpen(false);
      setForm({ direction: "LONG", entryPrice: "", quantity: "", stopLoss: "", takeProfit: "", notes: "" });
      toast({ title: "Trade opened", description: "Paper trade created successfully" });
    } catch {
      toast({ title: "Error", description: "Failed to create trade", variant: "destructive" });
    }
  };

  const handleClose = async (id: number) => {
    if (!exitPrice) return;
    try {
      await closeTrade.mutateAsync({ id, data: { exitPrice: parseFloat(exitPrice) } });
      queryClient.invalidateQueries({ queryKey: getGetTradesQueryKey() });
      setCloseTradeId(null);
      setExitPrice("");
      toast({ title: "Trade closed", description: "Position closed successfully" });
    } catch {
      toast({ title: "Error", description: "Failed to close trade", variant: "destructive" });
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteTrade.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: getGetTradesQueryKey() });
      toast({ title: "Deleted", description: "Trade record removed" });
    } catch {
      toast({ title: "Error", description: "Failed to delete trade", variant: "destructive" });
    }
  };

  const openCount = trades.filter((t) => t.status === "open").length;
  const closedPnl = trades.filter((t) => t.status === "closed").reduce((s, t) => s + (t.pnl ?? 0), 0);

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Trade History</h1>
          <p className="text-muted-foreground mt-1">Paper trading — no real capital at risk</p>
        </div>
        <Dialog open={openTradeOpen} onOpenChange={setOpenTradeOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90">
              <Plus className="h-4 w-4" />
              Open Trade
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md bg-card border-border">
            <DialogHeader>
              <DialogTitle>Open Paper Trade</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Direction</Label>
                  <Select value={form.direction} onValueChange={(v) => setForm((f) => ({ ...f, direction: v as "LONG" | "SHORT" }))}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="LONG">LONG (Buy)</SelectItem>
                      <SelectItem value="SHORT">SHORT (Sell)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Entry Price (USD)</Label>
                  <Input
                    className="mt-1"
                    type="number"
                    placeholder={currentPrice ? currentPrice.price.toFixed(2) : "2374.50"}
                    value={form.entryPrice}
                    onChange={(e) => setForm((f) => ({ ...f, entryPrice: e.target.value }))}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Quantity (oz)</Label>
                  <Input
                    className="mt-1"
                    type="number"
                    placeholder="0.1"
                    value={form.quantity}
                    onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))}
                  />
                </div>
                <div>
                  <Label>Stop Loss</Label>
                  <Input
                    className="mt-1"
                    type="number"
                    placeholder="Optional"
                    value={form.stopLoss}
                    onChange={(e) => setForm((f) => ({ ...f, stopLoss: e.target.value }))}
                  />
                </div>
              </div>
              <div>
                <Label>Take Profit</Label>
                <Input
                  className="mt-1"
                  type="number"
                  placeholder="Optional"
                  value={form.takeProfit}
                  onChange={(e) => setForm((f) => ({ ...f, takeProfit: e.target.value }))}
                />
              </div>
              <div>
                <Label>Notes</Label>
                <Input
                  className="mt-1"
                  placeholder="Optional notes"
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                />
              </div>
              <Button onClick={handleCreate} className="w-full bg-primary text-primary-foreground" disabled={createTrade.isPending}>
                {createTrade.isPending ? "Opening..." : "Open Trade"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Open Positions", value: openCount, icon: <TrendingUp className="h-5 w-5 text-primary" /> },
          { label: "Realized P&L", value: `${closedPnl >= 0 ? "+" : ""}$${closedPnl.toFixed(2)}`, icon: <DollarSign className="h-5 w-5 text-primary" />, color: closedPnl >= 0 ? "text-green-500" : "text-red-500" },
          { label: "Total Trades", value: trades.length, icon: <CheckCircle className="h-5 w-5 text-primary" /> },
        ].map((stat) => (
          <Card key={stat.label} className="bg-card border-border">
            <CardContent className="pt-4 pb-4 flex items-center gap-4">
              <div className="p-2 rounded-lg bg-primary/10">{stat.icon}</div>
              <div>
                <div className="text-xs text-muted-foreground uppercase tracking-wider">{stat.label}</div>
                <div className={`text-2xl font-mono font-bold ${stat.color ?? "text-foreground"}`}>{stat.value}</div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2">
        {(["all", "open", "closed"] as const).map((s) => (
          <Button
            key={s}
            size="sm"
            variant={statusFilter === s ? "default" : "outline"}
            onClick={() => setStatusFilter(s)}
            className={statusFilter === s ? "bg-primary text-primary-foreground" : ""}
          >
            {s.charAt(0).toUpperCase() + s.slice(1)}
          </Button>
        ))}
      </div>

      {/* Trades Table */}
      <Card className="bg-card border-border">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Loading trades...</div>
          ) : trades.length === 0 ? (
            <div className="p-12 text-center">
              <TrendingUp className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
              <p className="text-muted-foreground">No trades found. Open a paper trade to get started.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/20">
                    {["Direction", "Entry", "Exit", "Qty (oz)", "Stop Loss", "Take Profit", "P&L", "Status", "Opened", "Actions"].map((h) => (
                      <th key={h} className="px-4 py-3 text-left text-xs uppercase tracking-wider text-muted-foreground font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <AnimatePresence>
                    {trades.map((t, i) => (
                      <motion.tr
                        key={t.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ delay: i * 0.03 }}
                        className="border-b border-border/50 hover:bg-muted/10 transition-colors"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            {t.direction === "LONG"
                              ? <TrendingUp className="h-4 w-4 text-green-500" />
                              : <TrendingDown className="h-4 w-4 text-red-500" />}
                            <span className={t.direction === "LONG" ? "text-green-500 font-semibold" : "text-red-500 font-semibold"}>
                              {t.direction}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono">${t.entryPrice.toFixed(2)}</td>
                        <td className="px-4 py-3 font-mono">{t.exitPrice ? `$${t.exitPrice.toFixed(2)}` : "—"}</td>
                        <td className="px-4 py-3 font-mono">{t.quantity.toFixed(4)}</td>
                        <td className="px-4 py-3 font-mono text-red-400">{t.stopLoss ? `$${t.stopLoss.toFixed(2)}` : "—"}</td>
                        <td className="px-4 py-3 font-mono text-green-400">{t.takeProfit ? `$${t.takeProfit.toFixed(2)}` : "—"}</td>
                        <td className="px-4 py-3 font-mono">
                          {t.pnl !== null ? (
                            <span className={t.pnl >= 0 ? "text-green-500 font-semibold" : "text-red-500 font-semibold"}>
                              {t.pnl >= 0 ? "+" : ""}${t.pnl.toFixed(2)}
                            </span>
                          ) : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={t.status === "open" ? "default" : "secondary"}
                            className={t.status === "open" ? "bg-blue-500/20 text-blue-400 border-blue-500/30" : "bg-muted text-muted-foreground"}>
                            {t.status.toUpperCase()}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground text-xs">
                          {new Date(t.openedAt).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex gap-1">
                            {t.status === "open" && (
                              <Dialog open={closeTradeId === t.id} onOpenChange={(o) => { setCloseTradeId(o ? t.id : null); setExitPrice(""); }}>
                                <DialogTrigger asChild>
                                  <Button size="sm" variant="outline" className="h-7 text-xs border-green-500/40 text-green-400 hover:bg-green-500/10">
                                    Close
                                  </Button>
                                </DialogTrigger>
                                <DialogContent className="sm:max-w-sm bg-card border-border">
                                  <DialogHeader>
                                    <DialogTitle>Close Trade #{t.id}</DialogTitle>
                                  </DialogHeader>
                                  <div className="space-y-4 pt-2">
                                    <div>
                                      <Label>Exit Price</Label>
                                      <Input
                                        className="mt-1"
                                        type="number"
                                        placeholder={currentPrice ? currentPrice.price.toFixed(2) : ""}
                                        value={exitPrice}
                                        onChange={(e) => setExitPrice(e.target.value)}
                                      />
                                    </div>
                                    <Button onClick={() => handleClose(t.id)} className="w-full bg-primary text-primary-foreground" disabled={closeTrade.isPending}>
                                      Confirm Close
                                    </Button>
                                  </div>
                                </DialogContent>
                              </Dialog>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 w-7 p-0 text-muted-foreground hover:text-red-400"
                              onClick={() => handleDelete(t.id)}
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
