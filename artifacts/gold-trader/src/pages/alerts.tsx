import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  useGetAlerts, getGetAlertsQueryKey,
  useCreateAlert, useUpdateAlert, useDeleteAlert,
} from "@workspace/api-client-react";
import { Bell, BellOff, Plus, X, AlertTriangle, CheckCircle, TrendingUp } from "lucide-react";

const ALERT_TYPES = [
  { value: "PRICE_ABOVE", label: "Price Above", needsValue: true },
  { value: "PRICE_BELOW", label: "Price Below", needsValue: true },
  { value: "RSI_OVERBOUGHT", label: "RSI Overbought", needsValue: true },
  { value: "RSI_OVERSOLD", label: "RSI Oversold", needsValue: true },
  { value: "MA_CROSSOVER", label: "MA Crossover", needsValue: false },
  { value: "SIGNAL", label: "Strategy Signal", needsValue: false },
];

function alertIcon(type: string) {
  if (type.includes("PRICE")) return <TrendingUp className="h-4 w-4" />;
  if (type.includes("RSI")) return <AlertTriangle className="h-4 w-4" />;
  return <Bell className="h-4 w-4" />;
}

export default function Alerts() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: alerts = [], isLoading } = useGetAlerts();
  const createAlert = useCreateAlert();
  const updateAlert = useUpdateAlert();
  const deleteAlert = useDeleteAlert();

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", type: "PRICE_ABOVE", value: "" });

  const handleCreate = async () => {
    if (!form.name || !form.type) {
      toast({ title: "Error", description: "Name and type are required", variant: "destructive" });
      return;
    }
    const needsValue = ALERT_TYPES.find((t) => t.value === form.type)?.needsValue;
    if (needsValue && !form.value) {
      toast({ title: "Error", description: "This alert type requires a value", variant: "destructive" });
      return;
    }
    try {
      await createAlert.mutateAsync({
        data: {
          name: form.name,
          type: form.type as "PRICE_ABOVE" | "PRICE_BELOW" | "RSI_OVERBOUGHT" | "RSI_OVERSOLD" | "MA_CROSSOVER" | "SIGNAL",
          value: form.value ? parseFloat(form.value) : null,
        },
      });
      queryClient.invalidateQueries({ queryKey: getGetAlertsQueryKey() });
      setOpen(false);
      setForm({ name: "", type: "PRICE_ABOVE", value: "" });
      toast({ title: "Alert created", description: "You'll be notified when triggered" });
    } catch {
      toast({ title: "Error", description: "Failed to create alert", variant: "destructive" });
    }
  };

  const handleToggle = async (id: number, isActive: boolean) => {
    try {
      await updateAlert.mutateAsync({ id, data: { isActive: !isActive } });
      queryClient.invalidateQueries({ queryKey: getGetAlertsQueryKey() });
    } catch {
      toast({ title: "Error", description: "Failed to update alert", variant: "destructive" });
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteAlert.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: getGetAlertsQueryKey() });
      toast({ title: "Deleted", description: "Alert removed" });
    } catch {
      toast({ title: "Error", description: "Failed to delete alert", variant: "destructive" });
    }
  };

  const selectedTypeInfo = ALERT_TYPES.find((t) => t.value === form.type);
  const activeCount = alerts.filter((a) => a.isActive).length;
  const triggeredCount = alerts.filter((a) => a.triggered).length;

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Alerts</h1>
          <p className="text-muted-foreground mt-1">Price thresholds and signal notifications</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2 bg-primary text-primary-foreground">
              <Plus className="h-4 w-4" />
              New Alert
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md bg-card border-border">
            <DialogHeader>
              <DialogTitle>Create Alert</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div>
                <Label>Alert Name</Label>
                <Input className="mt-1" placeholder="e.g. Gold breaks $2400" value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
              </div>
              <div>
                <Label>Alert Type</Label>
                <Select value={form.type} onValueChange={(v) => setForm((f) => ({ ...f, type: v }))}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ALERT_TYPES.map((t) => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {selectedTypeInfo?.needsValue && (
                <div>
                  <Label>Threshold Value</Label>
                  <Input className="mt-1" type="number" placeholder="e.g. 2400" value={form.value}
                    onChange={(e) => setForm((f) => ({ ...f, value: e.target.value }))} />
                </div>
              )}
              <Button onClick={handleCreate} className="w-full bg-primary text-primary-foreground" disabled={createAlert.isPending}>
                {createAlert.isPending ? "Creating..." : "Create Alert"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Total Alerts", value: alerts.length, icon: <Bell className="h-5 w-5 text-primary" /> },
          { label: "Active", value: activeCount, icon: <CheckCircle className="h-5 w-5 text-green-500" /> },
          { label: "Triggered", value: triggeredCount, icon: <AlertTriangle className="h-5 w-5 text-yellow-500" /> },
        ].map((s) => (
          <Card key={s.label} className="bg-card border-border">
            <CardContent className="pt-4 pb-4 flex items-center gap-4">
              <div className="p-2 rounded-lg bg-primary/10">{s.icon}</div>
              <div>
                <div className="text-xs text-muted-foreground uppercase tracking-wider">{s.label}</div>
                <div className="text-2xl font-mono font-bold">{s.value}</div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Alert List */}
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Configured Alerts</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 bg-muted/20 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : alerts.length === 0 ? (
            <div className="py-10 text-center">
              <BellOff className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-40" />
              <p className="text-muted-foreground">No alerts configured. Create one to get notified.</p>
            </div>
          ) : (
            <div className="space-y-2">
              <AnimatePresence>
                {alerts.map((alert, i) => (
                  <motion.div
                    key={alert.id}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 12 }}
                    transition={{ delay: i * 0.04 }}
                    className={`flex items-center justify-between p-4 rounded-lg border transition-all ${
                      alert.triggered
                        ? "border-yellow-500/40 bg-yellow-500/5"
                        : alert.isActive
                        ? "border-border hover:border-primary/30"
                        : "border-border/40 opacity-50"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${alert.triggered ? "bg-yellow-500/20 text-yellow-500" : "bg-primary/10 text-primary"}`}>
                        {alertIcon(alert.type)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm">{alert.name}</span>
                          {alert.triggered && (
                            <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30 text-xs">
                              TRIGGERED
                            </Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {ALERT_TYPES.find((t) => t.value === alert.type)?.label}
                          {alert.value !== null && ` — $${alert.value.toLocaleString()}`}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Switch
                        checked={alert.isActive}
                        onCheckedChange={() => handleToggle(alert.id, alert.isActive)}
                      />
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 w-8 p-0 text-muted-foreground hover:text-red-400"
                        onClick={() => handleDelete(alert.id)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
