import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { 
  ArrowLeft, 
  Bot, 
  MessageSquare, 
  Users, 
  Activity, 
   
  GitBranch,
  Plus,
  Play,
  Pause,
  Trash2,
  Copy,
  Pencil,
  Star,
  StarOff,
  Check,
  X
} from "lucide-react";
 
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";

type BotType = Tables<"bots">;
type FlowType = Tables<"flows">;

export default function BotDetail() {
  const { botId } = useParams<{ botId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [bot, setBot] = useState<BotType | null>(null);
  const [flows, setFlows] = useState<FlowType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [flowToDelete, setFlowToDelete] = useState<string | null>(null);
  const [userCount, setUserCount] = useState(0);
  const [editingFlowId, setEditingFlowId] = useState<string | null>(null);
  const [editingFlowName, setEditingFlowName] = useState("");
   

  useEffect(() => {
    if (!user || !botId) return;

    const fetchBotData = async () => {
      setIsLoading(true);
      
      const [botResult, flowsResult, usersCountResult] = await Promise.all([
        supabase.from("bots").select("*").eq("id", botId).single(),
        supabase.from("flows").select("*").eq("bot_id", botId).order("created_at", { ascending: false }),
        supabase.from("telegram_users").select("id", { count: "exact", head: true }).eq("bot_id", botId)
      ]);

      if (botResult.error) {
        console.error("Error fetching bot:", botResult.error);
        toast.error("Bot not found");
        navigate("/bots");
        return;
      }

      setBot(botResult.data);
      setFlows(flowsResult.data || []);
      setUserCount(usersCountResult.count || 0);
      setIsLoading(false);
    };

    fetchBotData();
  }, [user, botId, navigate]);

  const handleToggleBotStatus = async () => {
    if (!bot) return;
    
    const newStatus = bot.status === "active" ? "inactive" : "active";

    if (newStatus === "active") {
      toast.loading("Setting up Telegram webhook...", { id: "webhook-setup" });
      
      try {
        const { data, error } = await supabase.functions.invoke("setup-telegram-webhook", {
          body: { botId: bot.id }
        });

        if (error) {
          console.error("Webhook setup error:", error);
          toast.error("Failed to setup Telegram webhook", { id: "webhook-setup" });
          return;
        }

        if (!data.success) {
          toast.error(data.error || "Failed to setup webhook", { id: "webhook-setup" });
          return;
        }

        toast.success("Bot activated and webhook configured!", { id: "webhook-setup" });
        setBot({ ...bot, status: newStatus, webhook_url: data.webhook_url });
      } catch (err) {
        console.error("Webhook setup exception:", err);
        toast.error("Failed to setup webhook", { id: "webhook-setup" });
        return;
      }
    } else {
      const { error } = await supabase
        .from("bots")
        .update({ status: newStatus })
        .eq("id", bot.id);

      if (error) {
        toast.error("Failed to update bot status");
        return;
      }

      setBot({ ...bot, status: newStatus });
      toast.success("Bot deactivated");
    }
  };

  const handleCreateFlow = async () => {
    if (!bot) return;

    const { data, error } = await supabase
      .from("flows")
      .insert({
        bot_id: bot.id,
        name: `Flow ${flows.length + 1}`,
        content: { nodes: [], edges: [] }
      })
      .select()
      .single();

    if (error) {
      toast.error("Failed to create flow");
      return;
    }

    toast.success("Flow created");
    navigate(`/flows/${data.id}`);
  };

  const handleDeleteFlow = async (flowId: string) => {
    const { error } = await supabase
      .from("flows")
      .delete()
      .eq("id", flowId);

    if (error) {
      toast.error("Failed to delete flow");
      return;
    }

    setFlows(flows.filter(f => f.id !== flowId));
    toast.success("Flow deleted");
    setFlowToDelete(null);
  };

  const handleDuplicateFlow = async (e: React.MouseEvent, flow: FlowType) => {
    e.stopPropagation();
    
    const { data, error } = await supabase
      .from("flows")
      .insert({
        bot_id: flow.bot_id,
        name: `${flow.name} (copy)`,
        content: flow.content,
        is_active: false
      })
      .select()
      .single();

    if (error) {
      toast.error("Failed to duplicate flow");
      return;
    }

    setFlows([data, ...flows]);
    toast.success("Flow duplicated");
  };

  const handleRenameFlow = async (flowId: string) => {
    if (!editingFlowName.trim()) {
      setEditingFlowId(null);
      return;
    }

    const { error } = await supabase
      .from("flows")
      .update({ name: editingFlowName.trim() })
      .eq("id", flowId);

    if (error) {
      toast.error("Failed to rename flow");
      return;
    }

    setFlows(flows.map(f => f.id === flowId ? { ...f, name: editingFlowName.trim() } : f));
    setEditingFlowId(null);
    toast.success("Flow renamed");
  };

  const handleSetMainFlow = async (e: React.MouseEvent, flowId: string) => {
    e.stopPropagation();
    
    // First, deactivate all flows for this bot
    const { error: deactivateError } = await supabase
      .from("flows")
      .update({ is_active: false })
      .eq("bot_id", botId);

    if (deactivateError) {
      toast.error("Failed to set main flow");
      return;
    }

    // Then activate the selected flow
    const { error: activateError } = await supabase
      .from("flows")
      .update({ is_active: true })
      .eq("id", flowId);

    if (activateError) {
      toast.error("Failed to set main flow");
      return;
    }

    setFlows(flows.map(f => ({ ...f, is_active: f.id === flowId })));
    toast.success("Main flow updated");
  };

  const startRenaming = (e: React.MouseEvent, flow: FlowType) => {
    e.stopPropagation();
    setEditingFlowId(flow.id);
    setEditingFlowName(flow.name);
  };

  if (isLoading) {
    return (
      <MainLayout title="Loading..." subtitle="">
        <div className="space-y-6">
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      </MainLayout>
    );
  }

  if (!bot) {
    return null;
  }

  return (
    <MainLayout 
      title={bot.name} 
      subtitle="Configure your bot's behavior and flows"
    >
      <div className="space-y-6">
        {/* Back button and status */}
        <div className="flex items-center justify-between">
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => navigate("/bots")}
            className="gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Bots
          </Button>
          <div className="flex items-center gap-3">
            <Badge 
              variant={bot.status === "active" ? "default" : "secondary"}
              className={cn(
                bot.status === "active" && "bg-success text-success-foreground"
              )}
            >
              {bot.status}
            </Badge>
            <Button 
              variant={bot.status === "active" ? "outline" : "default"}
              size="sm"
              onClick={handleToggleBotStatus}
              className="gap-2"
            >
              {bot.status === "active" ? (
                <>
                  <Pause className="w-4 h-4" />
                  Deactivate
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  Activate
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Bot overview card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Card className="glass">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-xl bg-gradient-primary flex items-center justify-center shadow-glow-sm">
                  <Bot className="w-8 h-8 text-primary-foreground" />
                </div>
                <div className="flex-1">
                  <h2 className="text-xl font-semibold text-foreground">{bot.name}</h2>
                  <p className="text-sm text-muted-foreground">
                    Created {new Date(bot.created_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-8">
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-2 text-muted-foreground mb-1">
                      <Users className="w-4 h-4" />
                    </div>
                    <p className="text-2xl font-semibold text-foreground">{userCount}</p>
                    <p className="text-xs text-muted-foreground">Users</p>
                  </div>
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-2 text-muted-foreground mb-1">
                      <MessageSquare className="w-4 h-4" />
                    </div>
                    <p className="text-2xl font-semibold text-foreground">0</p>
                    <p className="text-xs text-muted-foreground">Messages</p>
                  </div>
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-2 text-muted-foreground mb-1">
                      <Activity className="w-4 h-4" />
                    </div>
                    <p className="text-2xl font-semibold text-foreground">{flows.length}</p>
                    <p className="text-xs text-muted-foreground">Flows</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Flows section */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-foreground">Conversation Flows</h3>
              <p className="text-sm text-muted-foreground">
                Create and manage interaction scenarios for your bot. Star a flow to make it the main one.
              </p>
            </div>
            <Button onClick={handleCreateFlow} className="gap-2">
              <Plus className="w-4 h-4" />
              Create Flow
            </Button>
          </div>

          {flows.length === 0 ? (
            <Card className="glass">
              <CardContent className="p-12 text-center">
                <GitBranch className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <h4 className="text-lg font-medium text-foreground mb-2">No flows yet</h4>
                <p className="text-muted-foreground mb-4">
                  Create your first flow to define how your bot interacts with users
                </p>
                <Button onClick={handleCreateFlow} className="gap-2">
                  <Plus className="w-4 h-4" />
                  Create Flow
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {flows.map((flow, index) => (
                <motion.div
                  key={flow.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <Card 
                    className={cn(
                      "glass hover:border-primary/30 transition-all cursor-pointer",
                      flow.is_active && "border-primary/50 bg-primary/5"
                    )}
                    onClick={() => navigate(`/flows/${flow.id}`)}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "w-10 h-10 rounded-lg flex items-center justify-center",
                            flow.is_active ? "bg-primary/20" : "bg-primary/10"
                          )}>
                            <GitBranch className="w-5 h-5 text-primary" />
                          </div>
                          <div>
                            {editingFlowId === flow.id ? (
                              <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                                <Input
                                  value={editingFlowName}
                                  onChange={(e) => setEditingFlowName(e.target.value)}
                                  className="h-7 w-48"
                                  autoFocus
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") handleRenameFlow(flow.id);
                                    if (e.key === "Escape") setEditingFlowId(null);
                                  }}
                                />
                                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => handleRenameFlow(flow.id)}>
                                  <Check className="w-3 h-3" />
                                </Button>
                                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditingFlowId(null)}>
                                  <X className="w-3 h-3" />
                                </Button>
                              </div>
                            ) : (
                              <CardTitle className="text-base flex items-center gap-2">
                                {flow.name}
                                {flow.is_active && (
                                  <Badge variant="default" className="text-xs">Main</Badge>
                                )}
                              </CardTitle>
                            )}
                            <CardDescription>
                              Version {flow.version} • Updated {new Date(flow.updated_at).toLocaleDateString()}
                            </CardDescription>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => handleSetMainFlow(e, flow.id)}
                            className={cn(
                              "text-muted-foreground",
                              flow.is_active ? "text-warning hover:text-warning" : "hover:text-warning"
                            )}
                            title={flow.is_active ? "This is the main flow" : "Set as main flow"}
                          >
                            {flow.is_active ? <Star className="w-4 h-4 fill-warning" /> : <StarOff className="w-4 h-4" />}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => startRenaming(e, flow)}
                            className="text-muted-foreground hover:text-foreground"
                            title="Rename flow"
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => handleDuplicateFlow(e, flow)}
                            className="text-muted-foreground hover:text-foreground"
                            title="Duplicate flow"
                          >
                            <Copy className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => {
                              e.stopPropagation();
                              setFlowToDelete(flow.id);
                            }}
                            className="text-muted-foreground hover:text-destructive"
                            title="Delete flow"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                  </Card>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>

      <AlertDialog open={!!flowToDelete} onOpenChange={() => setFlowToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Flow</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this flow? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => flowToDelete && handleDeleteFlow(flowToDelete)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </MainLayout>
  );
}
