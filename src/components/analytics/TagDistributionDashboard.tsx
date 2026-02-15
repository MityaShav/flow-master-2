import { useState } from "react";
import { motion } from "framer-motion";
import { Tag, Plus, Trash2 } from "lucide-react";
import { useTagDistribution } from "@/hooks/useAnalytics";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";

interface TagDistributionDashboardProps {
  botId: string;
}

interface TagWidget {
  id: string;
  name: string;
  tags: string[];
}

export function TagDistributionDashboard({ botId }: TagDistributionDashboardProps) {
  const queryClient = useQueryClient();
  const { data: tagData, isLoading } = useTagDistribution(botId);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newWidgetName, setNewWidgetName] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  const tagDistribution = tagData?.tags || [];
  const totalUsers = tagData?.totalUsers || 0;

  // Fetch custom widgets
  const { data: widgets } = useQuery({
    queryKey: ["tag-widgets", botId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tag_analytics_widgets")
        .select("*")
        .eq("bot_id", botId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as TagWidget[];
    },
  });

  const createWidget = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("tag_analytics_widgets")
        .insert({
          bot_id: botId,
          name: newWidgetName,
          tags: selectedTags,
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tag-widgets", botId] });
      setIsCreateOpen(false);
      setNewWidgetName("");
      setSelectedTags([]);
      toast.success("Widget created");
    },
    onError: () => {
      toast.error("Failed to create widget");
    },
  });

  const deleteWidget = useMutation({
    mutationFn: async (widgetId: string) => {
      const { error } = await supabase
        .from("tag_analytics_widgets")
        .delete()
        .eq("id", widgetId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tag-widgets", botId] });
      toast.success("Widget deleted");
    },
  });

  const toggleTag = (tag: string) => {
    setSelectedTags(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  const getTagCount = (tag: string): number => {
    const tagInfo = tagDistribution.find(t => t.tag === tag);
    return tagInfo?.count || 0;
  };

  const getTagPercentage = (tag: string): number => {
    if (totalUsers === 0) return 0;
    const count = getTagCount(tag);
    return Math.round((count / totalUsers) * 100);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10 text-primary">
            <Tag className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-foreground">Tag Analytics</h2>
            <p className="text-sm text-muted-foreground">
              {totalUsers} total users • Create widgets to analyze audience segments
            </p>
          </div>
        </div>

        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-2">
              <Plus className="w-4 h-4" />
              Create Widget
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Tag Widget</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div>
                <label className="text-sm font-medium text-foreground">Widget Name</label>
                <Input
                  value={newWidgetName}
                  onChange={(e) => setNewWidgetName(e.target.value)}
                  placeholder="e.g., Students, Science Interests"
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground mb-2 block">Select Tags</label>
                <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto">
                  {tagDistribution.map(tag => (
                    <Badge
                      key={tag.tag}
                      variant={selectedTags.includes(tag.tag) ? "default" : "outline"}
                      className="cursor-pointer"
                      onClick={() => toggleTag(tag.tag)}
                    >
                      {tag.tag} ({tag.count})
                    </Badge>
                  ))}
                  {tagDistribution.length === 0 && (
                    <p className="text-sm text-muted-foreground">No tags available</p>
                  )}
                </div>
              </div>
              <Button
                onClick={() => createWidget.mutate()}
                disabled={!newWidgetName.trim() || selectedTags.length === 0}
                className="w-full"
              >
                Create Widget
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Widgets — only shown when widgets exist */}
      {widgets && widgets.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {widgets.map((widget, index) => (
            <motion.div
              key={widget.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: index * 0.05 }}
              className="glass rounded-xl p-5 relative group"
            >
              <Button
                variant="ghost"
                size="icon"
                className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity h-6 w-6"
                onClick={() => deleteWidget.mutate(widget.id)}
              >
                <Trash2 className="w-3 h-3 text-destructive" />
              </Button>

              <div className="mb-3">
                <span className="font-semibold text-foreground text-base">{widget.name}</span>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {totalUsers} total users in bot
                </p>
              </div>

              <div className="space-y-2">
                {widget.tags.map(tag => {
                  const count = getTagCount(tag);
                  const percentage = getTagPercentage(tag);
                  return (
                    <div key={tag} className="space-y-1">
                      <div className="flex items-center justify-between">
                        <Badge variant="secondary" className="text-xs">
                          {tag}
                        </Badge>
                        <span className="text-sm font-medium text-foreground">
                          {count} <span className="text-muted-foreground">({percentage}%)</span>
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${percentage}%` }}
                          transition={{ duration: 0.5, delay: index * 0.03 }}
                          className="h-full bg-primary rounded-full"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="glass rounded-xl p-12 text-center">
          <Tag className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
          <h3 className="text-lg font-medium text-foreground mb-2">No widgets created</h3>
          <p className="text-muted-foreground mb-4">
            Create widgets to group and analyze tags like students, interests, or roles.
          </p>
          <Button onClick={() => setIsCreateOpen(true)} className="gap-2">
            <Plus className="w-4 h-4" />
            Create Your First Widget
          </Button>
        </div>
      )}
    </div>
  );
}
