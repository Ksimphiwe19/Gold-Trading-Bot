import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  useGetBrokerConfig, getGetBrokerConfigQueryKey,
  useUpsertBrokerConfig,
} from "@workspace/api-client-react";
import { AlertTriangle, CheckCircle, Settings as SettingsIcon, Shield, Zap, Eye, EyeOff } from "lucide-react";

export default function Settings() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: brokerConfig, isLoading } = useGetBrokerConfig();
  const upsertBroker = useUpsertBrokerConfig();

  const [form, setForm] = useState({ brokerName: "", apiKey: "", apiSecret: "" });
  const [showSecret, setShowSecret] = useState(false);

  useEffect(() => {
    if (brokerConfig?.brokerName) {
      setForm((f) => ({ ...f, brokerName: brokerConfig.brokerName ?? "" }));
    }
  }, [brokerConfig]);

  const handleSave = async () => {
    if (!form.brokerName || !form.apiKey || !form.apiSecret) {
      toast({ title: "Error", description: "All fields are required", variant: "destructive" });
      return;
    }
    try {
      await upsertBroker.mutateAsync({
        data: { brokerName: form.brokerName, apiKey: form.apiKey, apiSecret: form.apiSecret },
      });
      queryClient.invalidateQueries({ queryKey: getGetBrokerConfigQueryKey() });
      setForm((f) => ({ ...f, apiKey: "", apiSecret: "" }));
      toast({ title: "Saved", description: "Broker configuration updated" });
    } catch {
      toast({ title: "Error", description: "Failed to save broker config", variant: "destructive" });
    }
  };

  return (
    <div className="p-8 space-y-6 max-w-2xl">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground mt-1">Configure broker integration and trading preferences</p>
      </div>

      {/* Critical Risk Warning */}
      <div className="p-5 rounded-xl border border-red-500/40 bg-red-500/5 space-y-3">
        <div className="flex items-center gap-3">
          <AlertTriangle className="h-6 w-6 text-red-500 shrink-0" />
          <h3 className="font-bold text-red-400 text-base">IMPORTANT RISK WARNING</h3>
        </div>
        <div className="space-y-2 text-sm text-red-200/80 pl-9">
          <p>Automated trading involves significant financial risk. You may lose some or all of your invested capital.</p>
          <p>This application defaults to <strong className="text-red-300">paper trading mode</strong> — no real capital is used unless you connect a live broker API and explicitly enable live trading on a strategy.</p>
          <p>Never trade with money you cannot afford to lose. Past performance does not guarantee future results.</p>
          <p>Ensure you understand the risks before connecting a live broker account. The authors of this software accept no liability for trading losses.</p>
        </div>
      </div>

      {/* Paper Trading Status */}
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Shield className="h-5 w-5 text-green-500" />
            Trading Mode
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between p-4 rounded-lg bg-green-500/10 border border-green-500/30">
            <div className="flex items-center gap-3">
              <CheckCircle className="h-5 w-5 text-green-500" />
              <div>
                <p className="font-medium text-sm">Paper Trading Active</p>
                <p className="text-xs text-muted-foreground">All trades are simulated with virtual capital ($100,000 starting balance)</p>
              </div>
            </div>
            <Badge className="bg-green-500/20 text-green-400 border-green-500/30 text-xs font-bold">PAPER</Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            To enable live trading on a strategy, connect a broker API below and set the strategy's trading mode to "Live" in the Strategies page.
            Live trading will execute real orders using real capital.
          </p>
        </CardContent>
      </Card>

      {/* Broker API Config */}
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Zap className="h-5 w-5 text-primary" />
            Broker API Integration (Optional)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => <div key={i} className="h-10 bg-muted/20 rounded animate-pulse" />)}
            </div>
          ) : (
            <>
              {brokerConfig?.isConnected && (
                <div className="flex items-center gap-3 p-3 rounded-lg bg-blue-500/10 border border-blue-500/30">
                  <CheckCircle className="h-4 w-4 text-blue-400" />
                  <div>
                    <p className="text-sm font-medium">Connected to {brokerConfig.brokerName}</p>
                    <p className="text-xs text-muted-foreground">API Key: {brokerConfig.apiKeyMasked}</p>
                  </div>
                  <Badge className="ml-auto bg-blue-500/20 text-blue-400 border-blue-500/30 text-xs">CONNECTED</Badge>
                </div>
              )}

              <div>
                <Label>Broker Name</Label>
                <Input
                  className="mt-1"
                  placeholder="e.g. Interactive Brokers, OANDA, TD Ameritrade"
                  value={form.brokerName}
                  onChange={(e) => setForm((f) => ({ ...f, brokerName: e.target.value }))}
                />
              </div>
              <div>
                <Label>API Key</Label>
                <Input
                  className="mt-1"
                  type="text"
                  placeholder={brokerConfig?.apiKeyMasked ?? "Enter your API key"}
                  value={form.apiKey}
                  onChange={(e) => setForm((f) => ({ ...f, apiKey: e.target.value }))}
                />
              </div>
              <div>
                <Label>API Secret</Label>
                <div className="relative mt-1">
                  <Input
                    type={showSecret ? "text" : "password"}
                    placeholder="Enter your API secret"
                    value={form.apiSecret}
                    onChange={(e) => setForm((f) => ({ ...f, apiSecret: e.target.value }))}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSecret((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <Button
                onClick={handleSave}
                className="w-full bg-primary text-primary-foreground"
                disabled={upsertBroker.isPending}
              >
                {upsertBroker.isPending ? "Saving..." : "Save Broker Configuration"}
              </Button>
              <p className="text-xs text-muted-foreground text-center">
                API credentials are stored securely. Never share your API keys with anyone.
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
