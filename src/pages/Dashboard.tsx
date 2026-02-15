 import { useState, useEffect } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { PeriodSelector, Period } from "@/components/dashboard/PeriodSelector";
import { SessionDurationChart } from "@/components/dashboard/SessionDurationChart";
import { RecentActivityList } from "@/components/dashboard/RecentActivityList";
 import { Users, Activity, CheckCircle2, AlertTriangle, Clock, Bot } from "lucide-react";
import { motion } from "framer-motion";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
 import { useAuth } from "@/contexts/AuthContext";
 import { supabase } from "@/integrations/supabase/client";
 import { useQuery } from "@tanstack/react-query";
 import { useUserMetrics, useEngagementMetrics, useDailyData } from "@/hooks/useAnalytics";
 import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
 import { Skeleton } from "@/components/ui/skeleton";

export default function Dashboard() {
   const { user } = useAuth();
  const [period, setPeriod] = useState<Period>("7days");
   const [selectedBotId, setSelectedBotId] = useState<string | null>(null);
 
   // Fetch user's bots
   const { data: bots } = useQuery({
     queryKey: ["bots-for-dashboard", user?.id],
     queryFn: async () => {
       const { data, error } = await supabase
         .from("bots")
         .select("id, name")
         .order("created_at", { ascending: false });
 
       if (error) throw error;
       return data;
     },
     enabled: !!user,
   });
 
   // Auto-select first bot
   useEffect(() => {
     if (bots && bots.length > 0 && !selectedBotId) {
       setSelectedBotId(bots[0].id);
     }
   }, [bots, selectedBotId]);
 
   // Fetch real metrics
   const { data: userMetrics, isLoading: isLoadingUsers } = useUserMetrics({ 
     botId: selectedBotId || undefined, 
     period 
   });
   const { data: engagementMetrics, isLoading: isLoadingEngagement } = useEngagementMetrics({ 
     botId: selectedBotId || undefined, 
     period 
   });
   const { data: dailyData, isLoading: isLoadingDaily } = useDailyData({ 
     botId: selectedBotId || undefined, 
     period 
   });
 
   // Fetch recent activities from events
   const { data: recentActivities } = useQuery({
     queryKey: ["recent-activities", selectedBotId],
     queryFn: async () => {
       const { data, error } = await supabase
         .from("events")
         .select("id, type, payload, created_at")
         .eq("bot_id", selectedBotId!)
         .order("created_at", { ascending: false })
         .limit(10);
 
       if (error) throw error;
       
       return data.map(event => {
         const payload = event.payload as { button_label?: string; telegram_user_id?: number } | null;
         const type = event.type === "button_click" ? "action" as const 
           : event.type === "bot_start" ? "completion" as const 
           : "message" as const;
         
         const timeDiff = Date.now() - new Date(event.created_at).getTime();
         const minutes = Math.floor(timeDiff / 60000);
         const hours = Math.floor(timeDiff / 3600000);
         const days = Math.floor(timeDiff / 86400000);
         const timeAgo = days > 0 ? `${days}d ago` : hours > 0 ? `${hours}h ago` : `${minutes}m ago`;
 
         return {
           id: event.id,
           type,
           description: event.type === "button_click" 
             ? `Clicked "${payload?.button_label || 'button'}"` 
             : event.type === "bot_start" 
             ? "Started the bot" 
             : "Sent a message",
           user: payload?.telegram_user_id ? `user_${String(payload.telegram_user_id).slice(-4)}` : "unknown",
           time: timeAgo,
         };
       });
     },
     enabled: !!selectedBotId,
   });
 
   const calculateChange = (current: number, previous: number): number => {
     if (previous === 0) return current > 0 ? 100 : 0;
     return Math.round(((current - previous) / previous) * 100);
   };
 
   const activeUsersChange = userMetrics 
     ? calculateChange(userMetrics.activeUsers, userMetrics.previousActiveUsers)
     : 0;
 
   const isLoading = isLoadingUsers || isLoadingEngagement;

  return (
    <MainLayout title="Dashboard" subtitle="Operational overview of your bot">
      <div className="space-y-6">
         {/* Bot Selector + Period Selector */}
         <div className="flex items-center justify-between flex-wrap gap-4">
           <div className="flex items-center gap-4">
             <div className="flex items-center gap-2">
               <Bot className="w-5 h-5 text-muted-foreground" />
               <span className="text-sm font-medium text-foreground">Bot:</span>
             </div>
             <Select value={selectedBotId || ""} onValueChange={setSelectedBotId}>
               <SelectTrigger className="w-48">
                 <SelectValue placeholder="Select a bot" />
               </SelectTrigger>
               <SelectContent>
                 {bots?.map((bot) => (
                   <SelectItem key={bot.id} value={bot.id}>
                     {bot.name}
                   </SelectItem>
                 ))}
               </SelectContent>
             </Select>
           </div>
           <PeriodSelector value={period} onChange={setPeriod} />
        </div>

         {!selectedBotId ? (
           <div className="glass rounded-xl p-12 text-center">
             <Bot className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
             <h3 className="text-lg font-medium text-foreground mb-2">No bot selected</h3>
             <p className="text-muted-foreground">
               Select a bot above to view its dashboard
             </p>
           </div>
         ) : isLoading ? (
           <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
             {[...Array(5)].map((_, i) => (
               <Skeleton key={i} className="h-28 rounded-xl" />
             ))}
           </div>
         ) : (
           <>
        {/* Primary Metrics Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <MetricCard
            title="Active Users"
             value={userMetrics?.activeUsers.toLocaleString() || "0"}
             change={activeUsersChange}
             changeLabel="vs previous period"
            icon={Users}
            index={0}
          />
          <MetricCard
             title="Total Users"
             value={userMetrics?.totalUsers.toLocaleString() || "0"}
             description="All time subscribers"
            icon={Activity}
            index={1}
          />
          <MetricCard
             title="New Users"
             value={userMetrics?.newUsers.toLocaleString() || "0"}
             description="This period"
            icon={Clock}
            index={2}
          />
          <MetricCard
             title="Button Clicks"
             value={engagementMetrics?.buttonClicks.toLocaleString() || "0"}
             description="User interactions"
            icon={CheckCircle2}
            index={3}
          />
          <MetricCard
             title="Avg Actions"
             value={engagementMetrics?.avgActionsPerUser.toString() || "0"}
             description="Per user"
            icon={AlertTriangle}
            index={4}
          />
        </div>

        {/* Charts Grid */}
         {dailyData && dailyData.length > 0 && (
           <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Active Users Trend */}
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
                <h3 className="font-semibold text-foreground">Active Users Trend</h3>
                <p className="text-sm text-muted-foreground">Unique users over time</p>
              </div>
            </div>

            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                 <AreaChart data={dailyData}>
                  <defs>
                    <linearGradient id="usersGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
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
                  <Area
                    type="monotone"
                    dataKey="users"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#usersGradient)"
                     name="Active Users"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </motion.div>

          {/* Session Duration Chart */}
           <motion.div
             initial={{ opacity: 0, y: 20 }}
             animate={{ opacity: 1, y: 0 }}
             transition={{ duration: 0.4, delay: 0.3 }}
             className="glass rounded-xl p-6"
           >
             <div className="flex items-center gap-3 mb-6">
               <div className="p-2 rounded-lg bg-success/10 text-success">
                 <Activity className="h-5 w-5" />
               </div>
               <div>
                 <h3 className="font-semibold text-foreground">Events Trend</h3>
                 <p className="text-sm text-muted-foreground">Total events over time</p>
               </div>
             </div>
 
             <div className="h-48">
               <ResponsiveContainer width="100%" height="100%">
                 <AreaChart data={dailyData}>
                   <defs>
                     <linearGradient id="eventsGradient" x1="0" y1="0" x2="0" y2="1">
                       <stop offset="5%" stopColor="hsl(var(--success))" stopOpacity={0.3} />
                       <stop offset="95%" stopColor="hsl(var(--success))" stopOpacity={0} />
                     </linearGradient>
                   </defs>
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
                   <Area
                     type="monotone"
                     dataKey="events"
                     stroke="hsl(var(--success))"
                     strokeWidth={2}
                     fillOpacity={1}
                     fill="url(#eventsGradient)"
                     name="Events"
                   />
                 </AreaChart>
               </ResponsiveContainer>
             </div>
           </motion.div>
           </div>
         )}

        {/* Recent Activity */}
         <RecentActivityList activities={recentActivities || []} />
           </>
         )}
      </div>
    </MainLayout>
  );
}
