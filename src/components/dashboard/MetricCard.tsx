import { motion } from "framer-motion";
import { LucideIcon, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

interface MetricCardProps {
  title: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
  icon: LucideIcon;
  description?: string;
  index?: number;
  size?: "default" | "large";
}

export function MetricCard({
  title,
  value,
  change,
  changeLabel,
  icon: Icon,
  description,
  index = 0,
  size = "default",
}: MetricCardProps) {
  const getTrendIcon = () => {
    if (change === undefined || change === 0) return Minus;
    return change > 0 ? TrendingUp : TrendingDown;
  };

  const getTrendColor = () => {
    if (change === undefined || change === 0) return "text-muted-foreground";
    return change > 0 ? "text-success" : "text-destructive";
  };

  const TrendIcon = getTrendIcon();

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.1 }}
      className={cn(
        "glass rounded-xl p-5 hover:border-primary/30 transition-all duration-300 group",
        size === "large" && "p-6"
      )}
    >
      <div className="flex items-start justify-between mb-3">
        <div className={cn(
          "p-2.5 rounded-lg bg-primary/10 text-primary group-hover:bg-primary/20 transition-colors",
          size === "large" && "p-3"
        )}>
          <Icon className={cn("h-5 w-5", size === "large" && "h-6 w-6")} />
        </div>
        {change !== undefined && (
          <div className={cn("flex items-center gap-1 text-xs font-medium", getTrendColor())}>
            <TrendIcon className="h-3.5 w-3.5" />
            <span>{Math.abs(change)}%</span>
          </div>
        )}
      </div>

      <div className="space-y-1">
        <p className="text-sm text-muted-foreground">{title}</p>
        <p className={cn(
          "text-2xl font-bold text-foreground tracking-tight",
          size === "large" && "text-3xl"
        )}>
          {value}
        </p>
        {(changeLabel || description) && (
          <p className="text-xs text-muted-foreground">
            {changeLabel || description}
          </p>
        )}
      </div>
    </motion.div>
  );
}
