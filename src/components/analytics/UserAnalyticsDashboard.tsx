 import { motion } from "framer-motion";
 import { MetricCard } from "@/components/dashboard/MetricCard";
 import { PeriodSelector, Period } from "@/components/dashboard/PeriodSelector";
 import { Users, UserPlus, UserCheck, Activity, TrendingUp, RefreshCw } from "lucide-react";
 import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, BarChart, Bar } from "recharts";
 import { useUserMetrics, useEngagementMetrics, useDailyData, DailyData } from "@/hooks/useAnalytics";
 import { Skeleton } from "@/components/ui/skeleton";
 
 interface UserAnalyticsDashboardProps {
   botId: string;
   period: Period;
   onPeriodChange: (period: Period) => void;
 }
 
 export function UserAnalyticsDashboard({ botId, period, onPeriodChange }: UserAnalyticsDashboardProps) {
   const { data: userMetrics, isLoading: isLoadingUsers } = useUserMetrics({ botId, period });
   const { data: engagementMetrics, isLoading: isLoadingEngagement } = useEngagementMetrics({ botId, period });
   const { data: dailyData, isLoading: isLoadingDaily } = useDailyData({ botId, period });
 
   const calculateChange = (current: number, previous: number): number => {
     if (previous === 0) return current > 0 ? 100 : 0;
     return Math.round(((current - previous) / previous) * 100);
   };
 
   const activeUsersChange = userMetrics 
     ? calculateChange(userMetrics.activeUsers, userMetrics.previousActiveUsers)
     : 0;
 
   const avgActionsChange = engagementMetrics
     ? calculateChange(engagementMetrics.avgActionsPerUser, engagementMetrics.previousAvgActions)
     : 0;
 
   if (isLoadingUsers || isLoadingEngagement) {
     return (
       <div className="space-y-6">
         <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
           {[...Array(4)].map((_, i) => (
             <Skeleton key={i} className="h-28 rounded-xl" />
           ))}
         </div>
       </div>
     );
   }
 
   return (
     <div className="space-y-6">
       {/* Period Selector */}
       <div className="flex items-center justify-between">
         <h2 className="text-lg font-semibold text-foreground">User Analytics</h2>
         <PeriodSelector value={period} onChange={onPeriodChange} />
       </div>
 
       {/* User Metrics Grid */}
       <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
         <MetricCard
           title="Total Users"
           value={userMetrics?.totalUsers.toLocaleString() || "0"}
           description="All time subscribers"
           icon={Users}
           index={0}
         />
         <MetricCard
           title="New Users"
           value={userMetrics?.newUsers.toLocaleString() || "0"}
           description="Joined this period"
           icon={UserPlus}
           index={1}
         />
         <MetricCard
           title="Active Users"
           value={userMetrics?.activeUsers.toLocaleString() || "0"}
           change={activeUsersChange}
           changeLabel="vs previous period"
           icon={Activity}
           index={2}
         />
         <MetricCard
           title="Returning Users"
           value={userMetrics?.returningUsers.toLocaleString() || "0"}
           description="Came back this period"
           icon={RefreshCw}
           index={3}
         />
       </div>
 
       {/* Retention + Engagement */}
       <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
         {/* Retention Rates */}
         <motion.div
           initial={{ opacity: 0, y: 20 }}
           animate={{ opacity: 1, y: 0 }}
           transition={{ duration: 0.4, delay: 0.2 }}
           className="glass rounded-xl p-6"
         >
           <div className="flex items-center gap-3 mb-6">
             <div className="p-2 rounded-lg bg-primary/10 text-primary">
               <TrendingUp className="h-5 w-5" />
             </div>
             <div>
               <h3 className="font-semibold text-foreground">Retention Rates</h3>
               <p className="text-sm text-muted-foreground">User return rates over time</p>
             </div>
           </div>
 
           <div className="grid grid-cols-3 gap-4">
             <div className="text-center p-4 rounded-lg bg-primary/5 border border-primary/10">
               <p className="text-3xl font-bold text-primary">{userMetrics?.retention.day1 || 0}%</p>
               <p className="text-sm text-muted-foreground mt-1">Day 1</p>
             </div>
             <div className="text-center p-4 rounded-lg bg-primary/5 border border-primary/10">
               <p className="text-3xl font-bold text-primary">{userMetrics?.retention.day7 || 0}%</p>
               <p className="text-sm text-muted-foreground mt-1">Day 7</p>
             </div>
             <div className="text-center p-4 rounded-lg bg-primary/5 border border-primary/10">
               <p className="text-3xl font-bold text-primary">{userMetrics?.retention.day14 || 0}%</p>
               <p className="text-sm text-muted-foreground mt-1">Day 14</p>
             </div>
           </div>
 
           {userMetrics?.totalUsers === 0 && (
             <p className="text-center text-muted-foreground text-sm mt-4">
               No user data available yet
             </p>
           )}
         </motion.div>
 
         {/* Engagement Metrics */}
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
               <h3 className="font-semibold text-foreground">Engagement</h3>
               <p className="text-sm text-muted-foreground">User activity metrics</p>
             </div>
           </div>
 
           <div className="grid grid-cols-2 gap-4">
             <div className="text-center p-4 rounded-lg bg-success/5 border border-success/10">
               <p className="text-3xl font-bold text-success">{engagementMetrics?.totalEvents || 0}</p>
               <p className="text-sm text-muted-foreground mt-1">Total Events</p>
             </div>
             <div className="text-center p-4 rounded-lg bg-success/5 border border-success/10">
               <p className="text-3xl font-bold text-success">{engagementMetrics?.buttonClicks || 0}</p>
               <p className="text-sm text-muted-foreground mt-1">Button Clicks</p>
             </div>
             <div className="col-span-2 text-center p-4 rounded-lg bg-success/5 border border-success/10">
               <div className="flex items-center justify-center gap-2">
                 <p className="text-3xl font-bold text-success">{engagementMetrics?.avgActionsPerUser || 0}</p>
                 {avgActionsChange !== 0 && (
                   <span className={`text-sm ${avgActionsChange > 0 ? "text-success" : "text-destructive"}`}>
                     {avgActionsChange > 0 ? "+" : ""}{avgActionsChange}%
                   </span>
                 )}
               </div>
               <p className="text-sm text-muted-foreground mt-1">Avg Actions per User</p>
             </div>
           </div>
         </motion.div>
       </div>
 
       {/* Activity Chart */}
       {!isLoadingDaily && dailyData && dailyData.length > 0 && (
         <motion.div
           initial={{ opacity: 0, y: 20 }}
           animate={{ opacity: 1, y: 0 }}
           transition={{ duration: 0.4, delay: 0.4 }}
           className="glass rounded-xl p-6"
         >
           <div className="flex items-center gap-3 mb-6">
             <div className="p-2 rounded-lg bg-primary/10 text-primary">
               <Users className="h-5 w-5" />
             </div>
             <div>
               <h3 className="font-semibold text-foreground">Activity Trend</h3>
               <p className="text-sm text-muted-foreground">Users and events over time</p>
             </div>
           </div>
 
           <div className="h-64">
             <ResponsiveContainer width="100%" height="100%">
               <AreaChart data={dailyData}>
                 <defs>
                   <linearGradient id="usersGradientDash" x1="0" y1="0" x2="0" y2="1">
                     <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                     <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                   </linearGradient>
                   <linearGradient id="eventsGradientDash" x1="0" y1="0" x2="0" y2="1">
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
                   dataKey="users"
                   stroke="hsl(var(--primary))"
                   strokeWidth={2}
                   fillOpacity={1}
                   fill="url(#usersGradientDash)"
                   name="Active Users"
                 />
                 <Area
                   type="monotone"
                   dataKey="events"
                   stroke="hsl(var(--success))"
                   strokeWidth={2}
                   fillOpacity={1}
                   fill="url(#eventsGradientDash)"
                   name="Events"
                 />
               </AreaChart>
             </ResponsiveContainer>
           </div>
 
           {/* Legend */}
           <div className="flex items-center justify-center gap-6 mt-4">
             <div className="flex items-center gap-2">
               <span className="w-3 h-3 rounded-full bg-primary" />
               <span className="text-sm text-muted-foreground">Active Users</span>
             </div>
             <div className="flex items-center gap-2">
               <span className="w-3 h-3 rounded-full bg-success" />
               <span className="text-sm text-muted-foreground">Events</span>
             </div>
           </div>
         </motion.div>
       )}
     </div>
   );
 }