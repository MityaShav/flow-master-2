import { useState, useEffect } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BotCard } from "@/components/dashboard/BotCard";
import { CreateBotDialog } from "@/components/bots/CreateBotDialog";
import { Plus, Search, Filter } from "lucide-react";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import type { Tables } from "@/integrations/supabase/types";

type Bot = Tables<"bots">;

export default function Bots() {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [bots, setBots] = useState<Bot[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchBots = async () => {
    if (!user) return;
    
    setIsLoading(true);
    const { data, error } = await supabase
      .from("bots")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching bots:", error);
    } else {
      setBots(data || []);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    fetchBots();
  }, [user]);

  const filteredBots = bots.filter((bot) =>
    bot.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <MainLayout title="Bots" subtitle="Manage your Telegram bots">
      <div className="space-y-6">
        {/* Header actions */}
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search bots..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="gap-2">
              <Filter className="w-4 h-4" />
              Filter
            </Button>
            <Button size="sm" className="gap-2" onClick={() => setIsCreateOpen(true)}>
              <Plus className="w-4 h-4" />
              Create Bot
            </Button>
          </div>
        </div>

        {/* Bots grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-40 rounded-xl" />
            ))}
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            {filteredBots.map((bot, index) => (
              <BotCard
                key={bot.id}
                id={bot.id}
                name={bot.name}
                status={bot.status}
                users={0}
                messages={0}
                index={index}
              />
            ))}
          </motion.div>
        )}

        {!isLoading && filteredBots.length === 0 && (
          <div className="text-center py-12">
            <p className="text-muted-foreground">
              {bots.length === 0
                ? "No bots yet. Create your first bot to get started!"
                : "No bots found matching your search."}
            </p>
          </div>
        )}
      </div>

      <CreateBotDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        onBotCreated={fetchBots}
      />
    </MainLayout>
  );
}
