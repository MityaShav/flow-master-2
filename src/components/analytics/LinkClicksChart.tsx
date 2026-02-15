import { motion } from "framer-motion";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Link2 } from "lucide-react";

interface LinkClickData {
  date: string;
  total: number;
  unique: number;
}

interface LinkClicksChartProps {
  data: LinkClickData[];
  totalClicks: number;
  uniqueClicks: number;
}

export function LinkClicksChart({ data, totalClicks, uniqueClicks }: LinkClicksChartProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.5 }}
      className="glass rounded-xl p-6"
    >
      <div className="flex items-start justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10 text-primary">
            <Link2 className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-semibold text-foreground">Link Clicks</h3>
            <p className="text-sm text-muted-foreground">URL tracking over time</p>
          </div>
        </div>
        <div className="flex gap-4 text-right">
          <div>
            <p className="text-lg font-bold text-foreground">{totalClicks.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">total clicks</p>
          </div>
          <div>
            <p className="text-lg font-bold text-primary">{uniqueClicks.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">unique clicks</p>
          </div>
        </div>
      </div>

      <div className="h-48">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
            <XAxis
              dataKey="date"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "hsl(var(--popover))",
                border: "1px solid hsl(var(--border))",
                borderRadius: "8px",
              }}
            />
            <Bar
              dataKey="total"
              fill="hsl(var(--primary) / 0.3)"
              radius={[4, 4, 0, 0]}
              name="Total"
            />
            <Bar
              dataKey="unique"
              fill="hsl(var(--primary))"
              radius={[4, 4, 0, 0]}
              name="Unique"
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-6 mt-4">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-primary/30" />
          <span className="text-sm text-muted-foreground">Total clicks</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-primary" />
          <span className="text-sm text-muted-foreground">Unique clicks</span>
        </div>
      </div>
    </motion.div>
  );
}
