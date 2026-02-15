import { motion } from "framer-motion";
import { TrendingDown, Filter } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface FunnelStep {
  name: string;
  users: number;
  percentage: number;
}

interface ConversionFunnelProps {
  steps: FunnelStep[];
  scenarios: Array<{ id: string; name: string }>;
  selectedScenario: string;
  onScenarioChange: (id: string) => void;
}

export function ConversionFunnel({
  steps,
  scenarios,
  selectedScenario,
  onScenarioChange,
}: ConversionFunnelProps) {
  const maxUsers = steps[0]?.users || 1;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.1 }}
      className="glass rounded-xl p-6"
    >
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10 text-primary">
            <Filter className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-semibold text-foreground">Conversion Funnel</h3>
            <p className="text-sm text-muted-foreground">User journey through scenario</p>
          </div>
        </div>
        <Select value={selectedScenario} onValueChange={onScenarioChange}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Select scenario" />
          </SelectTrigger>
          <SelectContent>
            {scenarios.map((scenario) => (
              <SelectItem key={scenario.id} value={scenario.id}>
                {scenario.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-3">
        {steps.map((step, index) => {
          const widthPercent = (step.users / maxUsers) * 100;
          const dropoff = index > 0 ? steps[index - 1].users - step.users : 0;
          const dropoffPercent = index > 0 ? ((dropoff / steps[index - 1].users) * 100).toFixed(1) : 0;

          return (
            <div key={step.name} className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-foreground font-medium">{step.name}</span>
                <div className="flex items-center gap-3">
                  {index > 0 && dropoff > 0 && (
                    <span className="flex items-center gap-1 text-xs text-destructive">
                      <TrendingDown className="h-3 w-3" />
                      -{dropoffPercent}%
                    </span>
                  )}
                  <span className="text-muted-foreground">
                    {step.users.toLocaleString()} users
                  </span>
                </div>
              </div>
              <div className="h-8 bg-secondary/50 rounded-lg overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${widthPercent}%` }}
                  transition={{ duration: 0.5, delay: 0.2 + index * 0.1 }}
                  className={cn(
                    "h-full rounded-lg flex items-center justify-end px-3",
                    index === 0 ? "bg-primary" : 
                    index === steps.length - 1 ? "bg-success" : "bg-primary/70"
                  )}
                >
                  <span className="text-xs font-medium text-primary-foreground">
                    {step.percentage}%
                  </span>
                </motion.div>
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
