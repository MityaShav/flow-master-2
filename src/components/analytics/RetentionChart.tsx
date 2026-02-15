import { motion } from "framer-motion";
import { Users, TrendingUp, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface RetentionData {
  day: string;
  label: string;
  percentage: number;
  change?: number;
}

interface RetentionChartProps {
  data: RetentionData[];
}

export function RetentionChart({ data }: RetentionChartProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.2 }}
      className="glass rounded-xl p-6"
    >
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2 rounded-lg bg-primary/10 text-primary">
          <Users className="h-5 w-5" />
        </div>
        <div>
          <h3 className="font-semibold text-foreground">User Retention</h3>
          <p className="text-sm text-muted-foreground">Users returning after first interaction</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {data.map((item, index) => (
          <motion.div
            key={item.day}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3, delay: 0.3 + index * 0.1 }}
            className="relative p-4 rounded-xl bg-secondary/30 border border-border/50 text-center"
          >
            <p className="text-xs text-muted-foreground mb-1">{item.label}</p>
            <p className="text-2xl font-bold text-foreground">{item.percentage}%</p>
            {item.change !== undefined && (
              <div className={cn(
                "flex items-center justify-center gap-1 mt-1 text-xs",
                item.change >= 0 ? "text-success" : "text-destructive"
              )}>
                {item.change >= 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                <span>{Math.abs(item.change)}%</span>
              </div>
            )}
            
            {/* Visual indicator */}
            <div className="mt-3 h-1.5 bg-secondary rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${item.percentage}%` }}
                transition={{ duration: 0.5, delay: 0.4 + index * 0.1 }}
                className="h-full bg-primary rounded-full"
              />
            </div>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}
