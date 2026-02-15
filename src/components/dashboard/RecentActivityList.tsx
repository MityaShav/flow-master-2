import { motion } from "framer-motion";
import { Activity, CheckCircle2, AlertTriangle, MessageSquare, MousePointer } from "lucide-react";
import { cn } from "@/lib/utils";

interface ActivityItem {
  id: string;
  type: "completion" | "fallback" | "message" | "action";
  description: string;
  time: string;
  user?: string;
}

interface RecentActivityListProps {
  activities: ActivityItem[];
}

const activityConfig = {
  completion: {
    icon: CheckCircle2,
    color: "text-success",
    bg: "bg-success/10",
  },
  fallback: {
    icon: AlertTriangle,
    color: "text-warning",
    bg: "bg-warning/10",
  },
  message: {
    icon: MessageSquare,
    color: "text-primary",
    bg: "bg-primary/10",
  },
  action: {
    icon: MousePointer,
    color: "text-accent-foreground",
    bg: "bg-accent",
  },
};

export function RecentActivityList({ activities }: RecentActivityListProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.4 }}
      className="glass rounded-xl p-6"
    >
      <div className="flex items-center gap-3 mb-5">
        <div className="p-2 rounded-lg bg-primary/10 text-primary">
          <Activity className="h-5 w-5" />
        </div>
        <div>
          <h3 className="font-semibold text-foreground">Recent Activity</h3>
          <p className="text-sm text-muted-foreground">Latest user interactions</p>
        </div>
      </div>

      <div className="space-y-3">
        {activities.map((activity, index) => {
          const config = activityConfig[activity.type];
          const Icon = config.icon;

          return (
            <motion.div
              key={activity.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.5 + index * 0.05 }}
              className="flex items-center gap-3 py-2.5 border-b border-border/50 last:border-0"
            >
              <div className={cn("p-1.5 rounded-md", config.bg)}>
                <Icon className={cn("h-3.5 w-3.5", config.color)} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-foreground truncate">{activity.description}</p>
                {activity.user && (
                  <p className="text-xs text-muted-foreground">@{activity.user}</p>
                )}
              </div>
              <span className="text-xs text-muted-foreground whitespace-nowrap">{activity.time}</span>
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
}
