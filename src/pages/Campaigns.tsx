import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Plus, Send, Clock, CheckCircle, FileText, MoreVertical,
  Users, Eye, MousePointerClick, Trash2, Pencil, BarChart3
} from "lucide-react";
import { useCampaignButtonAnalytics, CampaignButtonAnalytics } from "@/hooks/useAnalytics";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { Json } from "@/integrations/supabase/types";
import { toast } from "sonner";
import { CampaignWizard } from "@/components/campaigns/CampaignWizard";
import { CampaignAnalyticsPanel } from "@/components/campaigns/CampaignAnalyticsPanel";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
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

const statusConfig = {
  completed: { icon: CheckCircle, color: "text-success", bg: "bg-success/10", label: "Sent" },
  scheduled: { icon: Clock, color: "text-warning", bg: "bg-warning/10", label: "Scheduled" },
  sending: { icon: Send, color: "text-primary", bg: "bg-primary/10", label: "Sending" },
  draft: { icon: FileText, color: "text-muted-foreground", bg: "bg-muted", label: "Draft" },
  cancelled: { icon: FileText, color: "text-destructive", bg: "bg-destructive/10", label: "Cancelled" },
};

type CampaignWithBot = {
  id: string;
  name: string;
  status: "draft" | "scheduled" | "sending" | "completed" | "cancelled";
  bot_id: string;
  schedule: string | null;
  sent_count: number | null;
  delivered_count: number | null;
  opened_count: number | null;
  message_template: Json | null;
  segmentation: Json | null;
  media_url: string | null;
  media_type: string | null;
  disable_link_preview: boolean | null;
  created_at: string;
  updated_at: string;
  flow_id: string | null;
  segment_id: string | null;
  bots: { name: string } | null;
};

export default function Campaigns() {
  const [wizardOpen, setWizardOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [campaignToDelete, setCampaignToDelete] = useState<string | null>(null);
  const [editCampaign, setEditCampaign] = useState<CampaignWithBot | null>(null);
  const [viewOnly, setViewOnly] = useState(false);
  const [analyticsForCampaign, setAnalyticsForCampaign] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const { data: campaigns = [], isLoading } = useQuery({
    queryKey: ["campaigns"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("campaigns")
        .select(`
          *,
          bots (name)
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data;
    },
  });

  const { data: bots = [] } = useQuery({
    queryKey: ["bots"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bots")
        .select("*")
        .order("name");

      if (error) throw error;
      return data;
    },
  });

  const createCampaignMutation = useMutation({
    mutationFn: async ({ 
      campaignData, 
      status,
      campaignId
    }: { 
      campaignData: {
        name: string;
        botId: string;
        segmentation: { andTags: string[]; orTags: string[]; notTags: string[] };
        messageContent: string;
        mediaUrl?: string;
        mediaType?: string;
        disableLinkPreview: boolean;
        buttons: { id: string; label: string }[];
        schedule: Date | null;
        sendImmediately: boolean;
      }; 
      status: "draft" | "scheduled" | "sending";
      campaignId?: string;
    }) => {
      // Convert local Moscow time to UTC for storage
      // User enters time in Moscow (UTC+3), so we need to subtract 3 hours to get UTC
      let scheduleUtc: string | null = null;
      if (campaignData.schedule) {
        // The user selected time is treated as Moscow time
        // Create a new date that represents the same instant in UTC
        const moscowDate = new Date(campaignData.schedule);
        // Subtract 3 hours (Moscow offset) to convert to UTC
        const utcDate = new Date(moscowDate.getTime() - (3 * 60 * 60 * 1000));
        scheduleUtc = utcDate.toISOString();
      }

      const campaignPayload = {
        name: campaignData.name,
        bot_id: campaignData.botId,
        status: status,
        segmentation: campaignData.segmentation as Json,
        message_template: {
          content: campaignData.messageContent,
          buttons: campaignData.buttons,
        } as Json,
        media_url: campaignData.mediaUrl || null,
        media_type: campaignData.mediaType || null,
        disable_link_preview: campaignData.disableLinkPreview,
        schedule: scheduleUtc,
      };

      let data;
      if (campaignId) {
        // Update existing campaign
        const { data: updatedData, error } = await supabase
          .from("campaigns")
          .update(campaignPayload)
          .eq("id", campaignId)
          .select()
          .single();
        if (error) throw error;
        data = updatedData;
      } else {
        // Create new campaign
        const { data: newData, error } = await supabase
          .from("campaigns")
          .insert([campaignPayload])
          .select()
          .single();
        if (error) throw error;
        data = newData;
      }

      // If sending immediately, trigger the send-campaign function
      if (status === "sending" && data) {
        await supabase.functions.invoke("send-campaign", {
          body: { action: "send", campaignId: data.id },
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["campaigns"] });
      toast.success(editCampaign ? "Campaign updated successfully" : "Campaign created successfully");
    },
  });

  const deleteCampaignMutation = useMutation({
    mutationFn: async (campaignId: string) => {
      const { error } = await supabase
        .from("campaigns")
        .delete()
        .eq("id", campaignId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["campaigns"] });
      toast.success("Campaign deleted");
      setDeleteDialogOpen(false);
      setCampaignToDelete(null);
    },
    onError: () => {
      toast.error("Failed to delete campaign");
    },
  });

  const handleSaveCampaign = async (
    campaignData: {
      name: string;
      botId: string;
      segmentation: { andTags: string[]; orTags: string[]; notTags: string[] };
      messageContent: string;
      mediaUrl?: string;
      mediaType?: string;
      disableLinkPreview: boolean;
      buttons: { id: string; label: string }[];
      schedule: Date | null;
      sendImmediately: boolean;
    },
    status: "draft" | "scheduled" | "sending"
  ) => {
    await createCampaignMutation.mutateAsync({ 
      campaignData, 
      status,
      campaignId: editCampaign?.id 
    });
  };

  const handleEditCampaign = (campaign: typeof campaigns[0]) => {
    setEditCampaign(campaign);
    setViewOnly(campaign.status === "completed" || campaign.status === "sending");
    setWizardOpen(true);
  };

  const handleCloseWizard = () => {
    setWizardOpen(false);
    setEditCampaign(null);
    setViewOnly(false);
  };

  const handleDeleteCampaign = (campaignId: string) => {
    setCampaignToDelete(campaignId);
    setDeleteDialogOpen(true);
  };

  const sentCampaigns = campaigns.filter(c => c.status === "completed" || c.status === "sending");
  const scheduledCampaigns = campaigns.filter(c => c.status === "scheduled");
  const draftCampaigns = campaigns.filter(c => c.status === "draft");

  const renderCampaignCard = (campaign: typeof campaigns[0], index: number) => {
    const config = statusConfig[campaign.status as keyof typeof statusConfig];
    const StatusIcon = config?.icon || FileText;

    return (
      <motion.div
        key={campaign.id}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: index * 0.05 }}
        className="glass rounded-xl p-6 hover:border-primary/30 transition-all"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div
              className={cn(
                "w-12 h-12 rounded-xl flex items-center justify-center",
                config?.bg || "bg-muted"
              )}
            >
              <StatusIcon
                className={cn("w-6 h-6", config?.color || "text-muted-foreground")}
              />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">{campaign.name}</h3>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <span>{campaign.bots?.name || "Unknown Bot"}</span>
                {campaign.schedule && (
                  <>
                    <span>•</span>
                    <span>
                      {format(new Date(new Date(campaign.schedule).getTime() + (3 * 60 * 60 * 1000)), "PPP p")} (MSK)
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-8">
            {campaign.status === "completed" && (
              <div className="hidden md:flex items-center gap-8 text-center">
                <div className="flex flex-col items-center">
                  <div className="flex items-center gap-1 text-lg font-semibold text-foreground">
                    <Users className="w-4 h-4 text-muted-foreground" />
                    {(campaign.sent_count || 0).toLocaleString()}
                  </div>
                  <p className="text-xs text-muted-foreground">Sent</p>
                </div>
                <div className="flex flex-col items-center">
                  <div className="flex items-center gap-1 text-lg font-semibold text-foreground">
                    <Eye className="w-4 h-4 text-muted-foreground" />
                    {(campaign.delivered_count || 0).toLocaleString()}
                  </div>
                  <p className="text-xs text-muted-foreground">Delivered</p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1 text-primary"
                  onClick={(e) => {
                    e.stopPropagation();
                    setAnalyticsForCampaign(analyticsForCampaign === campaign.id ? null : campaign.id);
                  }}
                >
                  <BarChart3 className="w-4 h-4" />
                  Analytics
                </Button>
              </div>
            )}
            
            <Badge variant="secondary" className={cn("gap-1", config?.color)}>
              {config?.label || campaign.status}
            </Badge>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon">
                  <MoreVertical className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="bg-popover">
                <DropdownMenuItem onClick={() => handleEditCampaign(campaign)}>
                  <Pencil className="w-4 h-4 mr-2" />
                  {campaign.status === "completed" || campaign.status === "sending" ? "View" : "Edit"}
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-destructive"
                  onClick={() => handleDeleteCampaign(campaign.id)}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Campaign button analytics panel */}
        {analyticsForCampaign === campaign.id && (
          <CampaignAnalyticsPanel campaignId={campaign.id} deliveredCount={campaign.delivered_count || campaign.sent_count || 0} />
        )}
      </motion.div>
    );
  };

  const renderEmptyState = (message: string) => (
    <div className="text-center py-12">
      <FileText className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
      <p className="text-muted-foreground">{message}</p>
    </div>
  );

  return (
    <MainLayout title="Campaigns" subtitle="Create and manage mass mailings">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Badge variant="secondary" className="gap-1">
              <span className="w-2 h-2 rounded-full bg-success" />
              {sentCampaigns.length} Sent
            </Badge>
            <Badge variant="secondary" className="gap-1">
              <span className="w-2 h-2 rounded-full bg-warning" />
              {scheduledCampaigns.length} Scheduled
            </Badge>
            <Badge variant="secondary" className="gap-1">
              <span className="w-2 h-2 rounded-full bg-muted-foreground" />
              {draftCampaigns.length} Drafts
            </Badge>
          </div>
          <Button size="sm" className="gap-2" onClick={() => { setEditCampaign(null); setViewOnly(false); setWizardOpen(true); }}>
            <Plus className="w-4 h-4" />
            New Campaign
          </Button>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="sent" className="space-y-4">
          <TabsList>
            <TabsTrigger value="sent" className="gap-2">
              <CheckCircle className="w-4 h-4" />
              Sent
            </TabsTrigger>
            <TabsTrigger value="scheduled" className="gap-2">
              <Clock className="w-4 h-4" />
              Scheduled
            </TabsTrigger>
            <TabsTrigger value="drafts" className="gap-2">
              <FileText className="w-4 h-4" />
              Drafts
            </TabsTrigger>
          </TabsList>

          <TabsContent value="sent" className="space-y-4">
            {isLoading ? (
              <div className="text-center py-12">
                <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin mx-auto" />
              </div>
            ) : sentCampaigns.length > 0 ? (
              sentCampaigns.map((campaign, index) => renderCampaignCard(campaign, index))
            ) : (
              renderEmptyState("No sent campaigns yet")
            )}
          </TabsContent>

          <TabsContent value="scheduled" className="space-y-4">
            {isLoading ? (
              <div className="text-center py-12">
                <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin mx-auto" />
              </div>
            ) : scheduledCampaigns.length > 0 ? (
              scheduledCampaigns.map((campaign, index) => renderCampaignCard(campaign, index))
            ) : (
              renderEmptyState("No scheduled campaigns")
            )}
          </TabsContent>

          <TabsContent value="drafts" className="space-y-4">
            {isLoading ? (
              <div className="text-center py-12">
                <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin mx-auto" />
              </div>
            ) : draftCampaigns.length > 0 ? (
              draftCampaigns.map((campaign, index) => renderCampaignCard(campaign, index))
            ) : (
              renderEmptyState("No draft campaigns")
            )}
          </TabsContent>
        </Tabs>
      </div>

      <CampaignWizard
        open={wizardOpen}
        onClose={handleCloseWizard}
        bots={bots}
        onSave={handleSaveCampaign}
        editCampaign={editCampaign}
        viewOnly={viewOnly}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Campaign</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this campaign? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => campaignToDelete && deleteCampaignMutation.mutate(campaignToDelete)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </MainLayout>
  );
}
