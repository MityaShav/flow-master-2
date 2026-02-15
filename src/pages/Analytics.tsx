 import { useState, useEffect } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
 import { Period } from "@/components/dashboard/PeriodSelector";
 import { UserAnalyticsDashboard } from "@/components/analytics/UserAnalyticsDashboard";
 import { TagDistributionDashboard } from "@/components/analytics/TagDistributionDashboard";
 import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
 import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
 import { useAuth } from "@/contexts/AuthContext";
 import { supabase } from "@/integrations/supabase/client";
 import { useQuery } from "@tanstack/react-query";
 import { Users, Tag, Bot } from "lucide-react";

export default function Analytics() {
   const { user } = useAuth();
  const [period, setPeriod] = useState<Period>("7days");
   const [selectedBotId, setSelectedBotId] = useState<string | null>(null);
   const [activeTab, setActiveTab] = useState("users");

   // Fetch user's bots
   const { data: bots } = useQuery({
     queryKey: ["bots-for-analytics", user?.id],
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

  return (
     <MainLayout title="Analytics" subtitle="Real data about your bot's performance">
      <div className="space-y-6">
         {/* Bot Selector */}
         <div className="flex items-center gap-4">
           <div className="flex items-center gap-2">
             <Bot className="w-5 h-5 text-muted-foreground" />
             <span className="text-sm font-medium text-foreground">Select Bot:</span>
           </div>
           <Select value={selectedBotId || ""} onValueChange={setSelectedBotId}>
             <SelectTrigger className="w-64">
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
 
         {!selectedBotId ? (
           <div className="glass rounded-xl p-12 text-center">
             <Bot className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
             <h3 className="text-lg font-medium text-foreground mb-2">No bot selected</h3>
             <p className="text-muted-foreground">
               Select a bot above to view its analytics
             </p>
           </div>
         ) : (
           <Tabs value={activeTab} onValueChange={setActiveTab}>
             <TabsList className="mb-6">
               <TabsTrigger value="users" className="gap-2">
                 <Users className="w-4 h-4" />
                 Users
               </TabsTrigger>
               <TabsTrigger value="tags" className="gap-2">
                 <Tag className="w-4 h-4" />
                 Tags
               </TabsTrigger>
             </TabsList>
 
             <TabsContent value="users">
               <UserAnalyticsDashboard
                 botId={selectedBotId}
                 period={period}
                 onPeriodChange={setPeriod}
               />
             </TabsContent>
 
             <TabsContent value="tags">
               <TagDistributionDashboard botId={selectedBotId} />
             </TabsContent>
           </Tabs>
         )}
      </div>
    </MainLayout>
  );
}
