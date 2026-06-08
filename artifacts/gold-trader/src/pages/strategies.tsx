import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Plus, Power, Activity } from "lucide-react";
import { useGetStrategies, useToggleStrategy } from "@workspace/api-client-react";

export default function Strategies() {
  const queryClient = useQueryClient();
  const { data: strategies, isLoading } = useGetStrategies();
  const toggleStrategy = useToggleStrategy();

  const handleToggle = (id: number) => {
    toggleStrategy.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/strategies"] });
      }
    });
  };

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Strategies</h1>
          <p className="text-muted-foreground mt-2">Manage your automated trading strategies.</p>
        </div>
        <Button className="bg-primary text-primary-foreground hover:bg-primary/90">
          <Plus className="mr-2 h-4 w-4" /> New Strategy
        </Button>
      </div>

      <div className="bg-destructive/10 border border-destructive/20 rounded-md p-4 flex items-start gap-4">
        <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
        <div className="text-sm text-destructive-foreground">
          <span className="font-semibold block mb-1">RISK WARNING</span>
          Automated trading involves significant risk. Paper trading mode is on by default. Never trade with money you cannot afford to lose.
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader className="h-24 bg-muted/50 rounded-t-lg" />
              <CardContent className="h-32 bg-muted/20" />
            </Card>
          ))}
        </div>
      ) : strategies?.length ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {strategies.map((strategy) => (
            <Card key={strategy.id} className="border-border/50 bg-card/50 overflow-hidden relative">
              {strategy.paperTrading ? (
                <div className="absolute top-0 right-0 bg-green-500/20 text-green-500 text-[10px] font-bold px-2 py-1 rounded-bl border-b border-l border-green-500/30 tracking-wider">PAPER</div>
              ) : (
                <div className="absolute top-0 right-0 bg-red-500/20 text-red-500 text-[10px] font-bold px-2 py-1 rounded-bl border-b border-l border-red-500/30 tracking-wider">LIVE</div>
              )}
              
              <CardHeader className="pb-3 border-b border-border/50">
                <div className="flex justify-between items-start">
                  <div>
                    <CardTitle className="text-xl flex items-center gap-2">
                      {strategy.name}
                    </CardTitle>
                    <CardDescription className="font-mono text-xs mt-1 text-primary">{strategy.type}</CardDescription>
                  </div>
                  <Button 
                    variant="outline" 
                    size="icon"
                    className={`rounded-full h-8 w-8 ${strategy.isActive ? 'text-primary border-primary hover:bg-primary/10' : 'text-muted-foreground border-border hover:bg-accent'}`}
                    onClick={() => handleToggle(strategy.id)}
                    disabled={toggleStrategy.isPending}
                  >
                    <Power className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="pt-4 grid grid-cols-2 gap-y-4 gap-x-2 text-sm">
                <div>
                  <div className="text-muted-foreground text-xs uppercase tracking-wider mb-1">Risk / Trade</div>
                  <div className="font-mono">{strategy.riskPerTrade}%</div>
                </div>
                <div>
                  <div className="text-muted-foreground text-xs uppercase tracking-wider mb-1">Status</div>
                  <Badge variant="outline" className={strategy.isActive ? "border-primary text-primary" : "border-muted text-muted-foreground"}>
                    {strategy.isActive ? "ACTIVE" : "INACTIVE"}
                  </Badge>
                </div>
                <div>
                  <div className="text-muted-foreground text-xs uppercase tracking-wider mb-1">Take Profit</div>
                  <div className="font-mono text-green-500">{strategy.takeProfitPercent}%</div>
                </div>
                <div>
                  <div className="text-muted-foreground text-xs uppercase tracking-wider mb-1">Stop Loss</div>
                  <div className="font-mono text-red-500">{strategy.stopLossPercent}%</div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="flex flex-col items-center justify-center p-12 text-center border-dashed">
          <Activity className="h-12 w-12 text-muted-foreground/50 mb-4" />
          <h3 className="text-lg font-semibold mb-2">No strategies configured</h3>
          <p className="text-muted-foreground mb-6 max-w-sm">Create your first automated trading strategy to start receiving signals or executing trades.</p>
          <Button className="bg-primary text-primary-foreground hover:bg-primary/90">
            <Plus className="mr-2 h-4 w-4" /> Create Strategy
          </Button>
        </Card>
      )}
    </div>
  );
}
