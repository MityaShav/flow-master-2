import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmojiPickerButton } from "@/components/ui/emoji-picker";
import { 
  Users, MessageSquare, Calendar as CalendarIcon, 
  Plus, X, Upload, Trash2, Clock, ChevronRight, ChevronLeft,
  Link2Off, AlertTriangle, Check, ExternalLink, GitBranch
} from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Tables } from "@/integrations/supabase/types";
import { useQuery } from "@tanstack/react-query";

// Component to select any block from any flow of a bot
function FlowNodeSelector({ botId, value, onChange }: { botId: string; value: string; onChange: (v: string) => void }) {
  const { data: flowNodes = [] } = useQuery({
    queryKey: ["flow-nodes-for-campaign", botId],
    queryFn: async () => {
      const { data: flows, error } = await supabase
        .from("flows")
        .select("id, name, content")
        .eq("bot_id", botId);
      if (error) throw error;
      
      const nodes: Array<{ flowId: string; flowName: string; nodeId: string; nodeLabel: string }> = [];
      for (const flow of flows || []) {
        const content = flow.content as { nodes?: Array<{ id: string; type: string; data: { label?: string; content?: string } }> };
        if (content?.nodes) {
          for (const node of content.nodes) {
            if (node.type === 'start') continue; // Skip start nodes
            const label = node.data?.label || node.data?.content?.substring(0, 30) || node.id;
            nodes.push({ flowId: flow.id, flowName: flow.name, nodeId: node.id, nodeLabel: label });
          }
        }
      }
      return nodes;
    },
    enabled: !!botId,
  });

  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="flex-1">
        <SelectValue placeholder="Select scenario block..." />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="none">No target</SelectItem>
        <SelectItem value="start">Start of scenario</SelectItem>
        {flowNodes.map((node) => (
          <SelectItem key={node.nodeId} value={node.nodeId}>
            {node.flowName} → {node.nodeLabel}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

type Bot = Tables<"bots">;
type Campaign = Tables<"campaigns">;

// Extended segmentation structure with AND/OR/NOT blocks + date filters
interface AdvancedSegmentation {
  andTags: string[];   // User must have ALL of these
  orTags: string[];    // User must have AT LEAST ONE of these
  notTags: string[];   // User must NOT have any of these
  // Date-based filters
  lastActiveMoreThan?: number;  // Days since last activity
  lastActiveLessThan?: number;  // Days since last activity
  subscribedMoreThan?: number;  // Days since subscription
  subscribedLessThan?: number;  // Days since subscription
}

// Campaign button with action type
interface CampaignButton {
  id: string;
  label: string;
  actionType: 'url' | 'node';
  url?: string;
  targetNodeId?: string;
}

interface CampaignData {
  name: string;
  botId: string;
  segmentation: AdvancedSegmentation;
  messageContent: string;
  mediaUrl?: string;
  mediaType?: string;
  disableLinkPreview: boolean;
  buttons: CampaignButton[];
  schedule: Date | null;
  sendImmediately: boolean;
}

interface CampaignWizardProps {
  open: boolean;
  onClose: () => void;
  bots: Bot[];
  onSave: (data: CampaignData, status: "draft" | "scheduled" | "sending") => Promise<void>;
  editCampaign?: Partial<Campaign> & { id: string; name: string; bot_id: string } | null;
  viewOnly?: boolean;
}

const steps = [
  { id: 1, title: "Segmentation", icon: Users },
  { id: 2, title: "Message", icon: MessageSquare },
  { id: 3, title: "Schedule", icon: CalendarIcon },
];

export function CampaignWizard({ open, onClose, bots, onSave, editCampaign, viewOnly = false }: CampaignWizardProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [userCount, setUserCount] = useState<number | null>(null);
  const [isLoadingCount, setIsLoadingCount] = useState(false);
  const [availableTags, setAvailableTags] = useState<string[]>([]);
  const [scheduleTime, setScheduleTime] = useState<string>("");
  const [isSchedulePopoverOpen, setIsSchedulePopoverOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const getInitialData = (): CampaignData => {
    if (editCampaign) {
      const messageTemplate = editCampaign.message_template as { 
        content?: string; 
        buttons?: Array<{ id: string; label: string; actionType?: string; url?: string; targetNodeId?: string }> 
      } | null;
      const segmentation = editCampaign.segmentation as AdvancedSegmentation | { logic?: string; conditions?: unknown[] } | null;
      
      // Handle both old and new segmentation formats
      let advancedSeg: AdvancedSegmentation = { andTags: [], orTags: [], notTags: [] };
      
      if (segmentation) {
        if ('andTags' in segmentation || 'orTags' in segmentation || 'notTags' in segmentation) {
          // New format with potential date filters
          const seg = segmentation as AdvancedSegmentation;
          advancedSeg = {
            andTags: seg.andTags || [],
            orTags: seg.orTags || [],
            notTags: seg.notTags || [],
            lastActiveMoreThan: seg.lastActiveMoreThan,
            lastActiveLessThan: seg.lastActiveLessThan,
            subscribedMoreThan: seg.subscribedMoreThan,
            subscribedLessThan: seg.subscribedLessThan,
          };
        } else if ('conditions' in segmentation && Array.isArray(segmentation.conditions)) {
          // Old format - migrate
          const conditions = segmentation.conditions as Array<{ type?: string; value?: string }>;
          conditions.forEach(c => {
            if (c.type === 'has_tag' && c.value) {
              if ((segmentation as { logic?: string }).logic === 'or') {
                advancedSeg.orTags.push(c.value);
              } else {
                advancedSeg.andTags.push(c.value);
              }
            } else if (c.type === 'no_tag' && c.value) {
              advancedSeg.notTags.push(c.value);
            }
          });
        }
      }
      
      // Convert old button format to new format
      const buttons: CampaignButton[] = (messageTemplate?.buttons || []).map(btn => ({
        id: btn.id,
        label: btn.label,
        actionType: (btn.actionType as 'url' | 'node') || 'url',
        url: btn.url,
        targetNodeId: btn.targetNodeId,
      }));
      
      return {
        name: editCampaign.name,
        botId: editCampaign.bot_id,
        segmentation: advancedSeg,
        messageContent: messageTemplate?.content || "",
        mediaUrl: editCampaign.media_url || undefined,
        mediaType: editCampaign.media_type || undefined,
        disableLinkPreview: editCampaign.disable_link_preview || false,
        buttons,
        schedule: editCampaign.schedule ? new Date(editCampaign.schedule) : null,
        sendImmediately: false,
      };
    }
    return {
      name: "",
      botId: "",
      segmentation: { andTags: [], orTags: [], notTags: [] },
      messageContent: "",
      mediaUrl: undefined,
      mediaType: undefined,
      disableLinkPreview: false,
      buttons: [],
      schedule: null,
      sendImmediately: false,
    };
  };

  const [campaignData, setCampaignData] = useState<CampaignData>(getInitialData);
  
  // Reset form when editCampaign changes
  useEffect(() => {
    if (open) {
      const initialData = getInitialData();
      setCampaignData(initialData);
      setCurrentStep(1);
      if (initialData.schedule) {
        const hours = initialData.schedule.getHours().toString().padStart(2, '0');
        const minutes = initialData.schedule.getMinutes().toString().padStart(2, '0');
        setScheduleTime(`${hours}:${minutes}`);
      } else {
        setScheduleTime("");
      }
    }
  }, [open, editCampaign]);

  // Fetch available tags when bot changes
  useEffect(() => {
    const fetchTags = async () => {
      if (!campaignData.botId) {
        setAvailableTags([]);
        return;
      }
      
      try {
        const { data, error } = await supabase
          .from("telegram_users")
          .select("tags")
          .eq("bot_id", campaignData.botId);
        
        if (error) throw error;
        
        const allTags = new Set<string>();
        data?.forEach(user => {
          if (user.tags && Array.isArray(user.tags)) {
            user.tags.forEach(tag => allTags.add(tag));
          }
        });
        setAvailableTags(Array.from(allTags).sort());
      } catch (err) {
        console.error("Failed to fetch tags:", err);
        setAvailableTags([]);
      }
    };
    
    fetchTags();
  }, [campaignData.botId]);

  // Check for logical contradictions
  const hasContradiction = (): { has: boolean; tags: string[] } => {
    const { andTags, notTags } = campaignData.segmentation;
    const conflicting = andTags.filter(tag => notTags.includes(tag));
    return { has: conflicting.length > 0, tags: conflicting };
  };

  // Fetch user count when bot or segmentation changes
  const fetchUserCount = async () => {
    if (!campaignData.botId) {
      setUserCount(null);
      return;
    }

    const contradiction = hasContradiction();
    if (contradiction.has) {
      setUserCount(0);
      return;
    }
    
    setIsLoadingCount(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-campaign", {
        body: {
          action: "count",
          botId: campaignData.botId,
          segmentation: campaignData.segmentation,
        },
      });
      
      if (error) throw error;
      setUserCount(data.count);
    } catch (err) {
      console.error("Failed to fetch user count:", err);
      setUserCount(null);
    } finally {
      setIsLoadingCount(false);
    }
  };

  // Debounced effect to fetch count
  useEffect(() => {
    const timer = setTimeout(fetchUserCount, 500);
    return () => clearTimeout(timer);
  }, [campaignData.botId, campaignData.segmentation]);

  const addTagToBlock = (block: 'andTags' | 'orTags' | 'notTags', tag: string) => {
    if (!tag || campaignData.segmentation[block].includes(tag)) return;
    
    setCampaignData(prev => ({
      ...prev,
      segmentation: {
        ...prev.segmentation,
        [block]: [...prev.segmentation[block], tag],
      },
    }));
  };

  const removeTagFromBlock = (block: 'andTags' | 'orTags' | 'notTags', tag: string) => {
    setCampaignData(prev => ({
      ...prev,
      segmentation: {
        ...prev.segmentation,
        [block]: prev.segmentation[block].filter(t => t !== tag),
      },
    }));
  };

  const handleMediaUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "application/pdf", "video/mp4"];
    if (!allowedTypes.includes(file.type)) {
      toast.error("Only JPG, PNG, PDF, and MP4 files are allowed");
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      toast.error("File must be less than 20MB");
      return;
    }

    setIsUploading(true);

    try {
      const fileExt = file.name.split(".").pop();
      const fileName = `${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("campaign-media")
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("campaign-media")
        .getPublicUrl(fileName);

      setCampaignData(prev => ({
        ...prev,
        mediaUrl: publicUrl,
        mediaType: file.type.startsWith("image/") ? "image" : 
                   file.type === "application/pdf" ? "document" : "video",
      }));
      toast.success("Media uploaded successfully");
    } catch (error) {
      console.error("Error uploading media:", error);
      toast.error("Failed to upload media");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const addButton = () => {
    setCampaignData(prev => ({
      ...prev,
      buttons: [...prev.buttons, { id: `btn-${Date.now()}`, label: "Button", actionType: 'url' as const }],
    }));
  };

  const updateButton = (id: string, updates: Partial<CampaignButton>) => {
    setCampaignData(prev => ({
      ...prev,
      buttons: prev.buttons.map(b => b.id === id ? { ...b, ...updates } : b),
    }));
  };

  const removeButton = (id: string) => {
    setCampaignData(prev => ({
      ...prev,
      buttons: prev.buttons.filter(b => b.id !== id),
    }));
  };

  const handleSave = async (status: "draft" | "scheduled" | "sending") => {
    if (!campaignData.name.trim()) {
      toast.error("Please enter a campaign name");
      return;
    }
    if (!campaignData.botId) {
      toast.error("Please select a bot");
      return;
    }
    if (!campaignData.messageContent.trim()) {
      toast.error("Please enter message content");
      return;
    }
    if (status === "scheduled" && !campaignData.schedule && !campaignData.sendImmediately) {
      toast.error("Please set a schedule or choose to send immediately");
      return;
    }

    const contradiction = hasContradiction();
    if (contradiction.has && status !== "draft") {
      toast.error(`Cannot send: logical contradiction - tags "${contradiction.tags.join(', ')}" are in both AND and NOT blocks`);
      return;
    }

    setIsSaving(true);
    try {
      await onSave(campaignData, status);
      onClose();
      setCampaignData({
        name: "",
        botId: "",
        segmentation: { andTags: [], orTags: [], notTags: [] },
        messageContent: "",
        mediaUrl: undefined,
        mediaType: undefined,
        disableLinkPreview: false,
        buttons: [],
        schedule: null,
        sendImmediately: false,
      });
      setCurrentStep(1);
    } catch (error) {
      console.error("Error saving campaign:", error);
      toast.error("Failed to save campaign");
    } finally {
      setIsSaving(false);
    }
  };

  // Get tags not already selected in a block
  const getAvailableTagsFor = (block: 'andTags' | 'orTags' | 'notTags') => {
    return availableTags.filter(tag => !campaignData.segmentation[block].includes(tag));
  };

  const contradiction = hasContradiction();

  return (
    <Dialog open={open} onOpenChange={() => onClose()}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {viewOnly ? "View Campaign" : editCampaign ? "Edit Campaign" : "Create Campaign"}
          </DialogTitle>
        </DialogHeader>

        {/* Steps indicator */}
        <div className="flex items-center justify-center gap-2 mb-6">
          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <div key={step.id} className="flex items-center">
                <button
                  onClick={() => setCurrentStep(step.id)}
                  className={cn(
                    "flex items-center gap-2 px-3 py-2 rounded-lg transition-colors",
                    currentStep === step.id 
                      ? "bg-primary text-primary-foreground" 
                      : "bg-secondary text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-sm font-medium">{step.title}</span>
                </button>
                {index < steps.length - 1 && (
                  <ChevronRight className="w-4 h-4 mx-2 text-muted-foreground" />
                )}
              </div>
            );
          })}
        </div>

        {/* Campaign name */}
        <div className="space-y-2 mb-6">
          <Label>Campaign Name</Label>
          <Input
            value={campaignData.name}
            onChange={(e) => setCampaignData(prev => ({ ...prev, name: e.target.value }))}
            placeholder="Enter campaign name..."
            disabled={viewOnly}
          />
        </div>

        <AnimatePresence mode="wait">
          {/* Step 1: Segmentation */}
          {currentStep === 1 && (
            <motion.div
              key="step-1"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-4"
            >
              <div className="space-y-2">
                <Label>Select Bot</Label>
                <Select
                  value={campaignData.botId}
                  onValueChange={(value) => setCampaignData(prev => ({ ...prev, botId: value }))}
                  disabled={viewOnly}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a bot..." />
                  </SelectTrigger>
                  <SelectContent>
                    {bots.map((bot) => (
                      <SelectItem key={bot.id} value={bot.id}>
                        {bot.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* User count display */}
              <div className={cn(
                "p-3 rounded-lg flex items-center justify-between",
                contradiction.has ? "bg-destructive/10" : "bg-primary/10"
              )}>
                <div className="flex items-center gap-2">
                  {contradiction.has ? (
                    <AlertTriangle className="w-4 h-4 text-destructive" />
                  ) : (
                    <Users className="w-4 h-4 text-primary" />
                  )}
                  <span className="text-sm font-medium">Recipients:</span>
                </div>
                <span className={cn(
                  "text-lg font-bold",
                  contradiction.has ? "text-destructive" : "text-primary"
                )}>
                  {isLoadingCount ? "..." : userCount !== null ? userCount : "—"}
                </span>
              </div>

              {/* Contradiction warning */}
              {contradiction.has && (
                <div className="p-3 bg-destructive/10 border border-destructive/30 rounded-lg">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-destructive mt-0.5" />
                    <div>
                      <p className="text-sm font-medium text-destructive">Logical contradiction detected</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Tags "{contradiction.tags.join(', ')}" are in both AND and NOT blocks. No users can match these conditions.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* AND Block */}
              <div className="p-4 border rounded-lg space-y-3">
                <div className="flex items-center gap-2">
                  <div className="flex items-center justify-center w-10 h-6 bg-primary text-primary-foreground text-xs font-bold rounded">AND</div>
                  <Label className="text-sm">User must have ALL these tags</Label>
                </div>
                <p className="text-xs text-muted-foreground">
                  Only users who have every tag listed below will receive the campaign.
                </p>
                
                <div className="flex flex-wrap gap-2">
                  {campaignData.segmentation.andTags.map(tag => (
                    <Badge key={tag} variant="default" className="gap-1">
                      {tag}
                      {!viewOnly && (
                        <button onClick={() => removeTagFromBlock('andTags', tag)} className="ml-1">
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </Badge>
                  ))}
                </div>
                
                {!viewOnly && (
                  <Select onValueChange={(value) => addTagToBlock('andTags', value)}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Add tag..." />
                    </SelectTrigger>
                    <SelectContent>
                      {getAvailableTagsFor('andTags').length === 0 ? (
                        <div className="px-2 py-1.5 text-sm text-muted-foreground">No more tags available</div>
                      ) : (
                        getAvailableTagsFor('andTags').map(tag => (
                          <SelectItem key={tag} value={tag}>{tag}</SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                )}
              </div>

              {/* OR Block */}
              <div className="p-4 border rounded-lg space-y-3">
                <div className="flex items-center gap-2">
                  <div className="flex items-center justify-center w-10 h-6 bg-success text-success-foreground text-xs font-bold rounded">OR</div>
                  <Label className="text-sm">User must have AT LEAST ONE of these tags</Label>
                </div>
                <p className="text-xs text-muted-foreground">
                  Users who have any one (or more) of the tags listed below will receive the campaign.
                </p>
                
                <div className="flex flex-wrap gap-2">
                  {campaignData.segmentation.orTags.map(tag => (
                    <Badge key={tag} variant="outline" className="gap-1 border-success text-success">
                      {tag}
                      {!viewOnly && (
                        <button onClick={() => removeTagFromBlock('orTags', tag)} className="ml-1">
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </Badge>
                  ))}
                </div>
                
                {!viewOnly && (
                  <Select onValueChange={(value) => addTagToBlock('orTags', value)}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Add tag..." />
                    </SelectTrigger>
                    <SelectContent>
                      {getAvailableTagsFor('orTags').length === 0 ? (
                        <div className="px-2 py-1.5 text-sm text-muted-foreground">No more tags available</div>
                      ) : (
                        getAvailableTagsFor('orTags').map(tag => (
                          <SelectItem key={tag} value={tag}>{tag}</SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                )}
              </div>

              {/* NOT Block */}
              <div className="p-4 border rounded-lg space-y-3">
                <div className="flex items-center gap-2">
                  <div className="flex items-center justify-center w-10 h-6 bg-destructive text-destructive-foreground text-xs font-bold rounded">NOT</div>
                  <Label className="text-sm">User must NOT have these tags</Label>
                </div>
                <p className="text-xs text-muted-foreground">
                  Users who have any of the tags listed below will be excluded. This block can work independently.
                </p>
                
                <div className="flex flex-wrap gap-2">
                  {campaignData.segmentation.notTags.map(tag => (
                    <Badge key={tag} variant="destructive" className="gap-1">
                      {tag}
                      {!viewOnly && (
                        <button onClick={() => removeTagFromBlock('notTags', tag)} className="ml-1">
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </Badge>
                  ))}
                </div>
                
                {!viewOnly && (
                  <Select onValueChange={(value) => addTagToBlock('notTags', value)}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Add tag..." />
                    </SelectTrigger>
                    <SelectContent>
                      {getAvailableTagsFor('notTags').length === 0 ? (
                        <div className="px-2 py-1.5 text-sm text-muted-foreground">No more tags available</div>
                      ) : (
                        getAvailableTagsFor('notTags').map(tag => (
                          <SelectItem key={tag} value={tag}>{tag}</SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                )}
              </div>

              {/* Date-based filters */}
              <div className="p-4 border rounded-lg space-y-4">
                <div className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-primary" />
                  <Label className="text-sm font-medium">Activity & Subscription Filters</Label>
                </div>
                <p className="text-xs text-muted-foreground">
                  Optional date-based conditions. These work independently or combined with tag filters.
                </p>
                
                <div className="grid grid-cols-2 gap-4">
                  {/* Last Activity */}
                  <div className="space-y-2">
                    <Label className="text-xs">Last active more than (days)</Label>
                    <Input
                      type="number"
                      min="0"
                      placeholder="e.g. 7"
                      value={campaignData.segmentation.lastActiveMoreThan || ''}
                      onChange={(e) => {
                        const val = e.target.value ? parseInt(e.target.value) : undefined;
                        setCampaignData(prev => ({
                          ...prev,
                          segmentation: { ...prev.segmentation, lastActiveMoreThan: val }
                        }));
                      }}
                      disabled={viewOnly}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Last active less than (days)</Label>
                    <Input
                      type="number"
                      min="0"
                      placeholder="e.g. 30"
                      value={campaignData.segmentation.lastActiveLessThan || ''}
                      onChange={(e) => {
                        const val = e.target.value ? parseInt(e.target.value) : undefined;
                        setCampaignData(prev => ({
                          ...prev,
                          segmentation: { ...prev.segmentation, lastActiveLessThan: val }
                        }));
                      }}
                      disabled={viewOnly}
                    />
                  </div>
                  
                  {/* Subscription Date */}
                  <div className="space-y-2">
                    <Label className="text-xs">Subscribed more than (days ago)</Label>
                    <Input
                      type="number"
                      min="0"
                      placeholder="e.g. 30"
                      value={campaignData.segmentation.subscribedMoreThan || ''}
                      onChange={(e) => {
                        const val = e.target.value ? parseInt(e.target.value) : undefined;
                        setCampaignData(prev => ({
                          ...prev,
                          segmentation: { ...prev.segmentation, subscribedMoreThan: val }
                        }));
                      }}
                      disabled={viewOnly}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Subscribed less than (days ago)</Label>
                    <Input
                      type="number"
                      min="0"
                      placeholder="e.g. 7"
                      value={campaignData.segmentation.subscribedLessThan || ''}
                      onChange={(e) => {
                        const val = e.target.value ? parseInt(e.target.value) : undefined;
                        setCampaignData(prev => ({
                          ...prev,
                          segmentation: { ...prev.segmentation, subscribedLessThan: val }
                        }));
                      }}
                      disabled={viewOnly}
                    />
                  </div>
                </div>
              </div>

              {/* Info box */}
              <div className="p-3 bg-muted/50 rounded-lg">
                <div className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-success mt-0.5" />
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p><strong>How it works:</strong></p>
                    <p>• If <strong>no blocks</strong> are filled → campaign goes to <strong>all users</strong></p>
                    <p>• Each filled block adds a filter that users must satisfy</p>
                    <p>• The <strong>NOT block</strong> can work independently to exclude users</p>
                    <p>• <strong>Date filters</strong> can work alone or combined with tag filters</p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* Step 2: Message */}
          {currentStep === 2 && (
            <motion.div
              key="step-2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-4"
            >
              {/* Media Upload */}
              <div className="space-y-2">
                <Label>Media (optional)</Label>
                {campaignData.mediaUrl ? (
                  <div className="relative">
                    {campaignData.mediaType === "image" ? (
                      <img
                        src={campaignData.mediaUrl}
                        alt="Campaign media"
                        className="w-full h-32 object-cover rounded-lg border"
                      />
                    ) : (
                      <div className="w-full h-32 bg-secondary rounded-lg border flex items-center justify-center">
                        <span className="text-sm text-muted-foreground">
                          {campaignData.mediaType === "video" ? "Video" : "Document"} uploaded
                        </span>
                      </div>
                    )}
                    {!viewOnly && (
                      <Button
                        variant="destructive"
                        size="icon"
                        className="absolute top-2 right-2 h-6 w-6"
                        onClick={() => setCampaignData(prev => ({ 
                          ...prev, 
                          mediaUrl: undefined, 
                          mediaType: undefined 
                        }))}
                      >
                        <X className="w-3 h-3" />
                      </Button>
                    )}
                  </div>
                ) : !viewOnly ? (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,application/pdf,video/mp4"
                      onChange={handleMediaUpload}
                      className="hidden"
                    />
                    <Button
                      variant="outline"
                      className="w-full h-20 flex flex-col gap-2"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                    >
                      {isUploading ? (
                        "Uploading..."
                      ) : (
                        <>
                          <Upload className="w-5 h-5" />
                          <span className="text-xs text-muted-foreground">
                            JPG, PNG, PDF, or MP4
                          </span>
                        </>
                      )}
                    </Button>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">No media attached</p>
                )}
              </div>

              {/* Message Content */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Message Content</Label>
                  {!viewOnly && (
                    <EmojiPickerButton
                      onEmojiSelect={(emoji) => 
                        setCampaignData(prev => ({ 
                          ...prev, 
                          messageContent: prev.messageContent + emoji 
                        }))
                      }
                    />
                  )}
                </div>
                <Textarea
                  value={campaignData.messageContent}
                  onChange={(e) => setCampaignData(prev => ({ ...prev, messageContent: e.target.value }))}
                  placeholder="Enter your message..."
                  rows={5}
                  disabled={viewOnly}
                />
                <p className="text-xs text-muted-foreground">
                  Use variables: {"{{first_name}}"}, {"{{last_name}}"}, {"{{username}}"}
                </p>
              </div>

              {/* Disable Link Preview */}
              <div className="flex items-center justify-between p-3 bg-secondary/30 rounded-lg">
                <div className="flex items-center gap-2">
                  <Link2Off className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm">Disable link preview</span>
                </div>
                <Switch
                  checked={campaignData.disableLinkPreview}
                  onCheckedChange={(checked) =>
                    setCampaignData(prev => ({ ...prev, disableLinkPreview: checked }))
                  }
                  disabled={viewOnly}
                />
              </div>

              {/* Buttons */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Buttons</Label>
                  {!viewOnly && (
                    <Button variant="outline" size="sm" onClick={addButton} className="gap-1">
                      <Plus className="w-3 h-3" />
                      Add Button
                    </Button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  Add buttons that open URLs or navigate to scenario blocks
                </p>
                {campaignData.buttons.map((button) => (
                  <div key={button.id} className="p-3 border rounded-lg space-y-3">
                    <div className="flex items-center gap-2">
                      <Input
                        value={button.label}
                        onChange={(e) => updateButton(button.id, { label: e.target.value })}
                        placeholder="Button text"
                        disabled={viewOnly}
                        className="flex-1"
                      />
                      {!viewOnly && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => removeButton(button.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                    
                    {!viewOnly && (
                      <div className="flex items-center gap-2">
                        <Select
                          value={button.actionType}
                          onValueChange={(value: 'url' | 'node') => updateButton(button.id, { actionType: value })}
                        >
                          <SelectTrigger className="w-40">
                            <SelectValue placeholder="Action type" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="url">
                              <div className="flex items-center gap-2">
                                <ExternalLink className="w-3 h-3" />
                                External URL
                              </div>
                            </SelectItem>
                            <SelectItem value="node">
                              <div className="flex items-center gap-2">
                                <GitBranch className="w-3 h-3" />
                                Go to Scenario
                              </div>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        
                        {button.actionType === 'url' && (
                          <Input
                            value={button.url || ''}
                            onChange={(e) => updateButton(button.id, { url: e.target.value })}
                            placeholder="https://example.com"
                            className="flex-1"
                          />
                        )}
                        
                        {button.actionType === 'node' && (
                          <FlowNodeSelector
                            botId={campaignData.botId}
                            value={button.targetNodeId || 'none'}
                            onChange={(value) => updateButton(button.id, { targetNodeId: value === 'none' ? undefined : value })}
                          />
                        )}
                      </div>
                    )}
                    
                    {viewOnly && (
                      <div className="text-xs text-muted-foreground">
                        {button.actionType === 'url' ? (
                          <span className="flex items-center gap-1">
                            <ExternalLink className="w-3 h-3" />
                            Opens: {button.url || 'No URL set'}
                          </span>
                        ) : (
                          <span className="flex items-center gap-1">
                            <GitBranch className="w-3 h-3" />
                            Navigates to scenario
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Step 3: Schedule */}
          {currentStep === 3 && (
            <motion.div
              key="step-3"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-4"
            >
              {viewOnly ? (
                <div className="p-4 bg-secondary/30 rounded-lg">
                  <Label className="text-muted-foreground">Schedule (Moscow Time)</Label>
                  <p className="text-lg font-medium mt-1">
                    {campaignData.schedule 
                      ? format(campaignData.schedule, "PPP p") + " (MSK)"
                      : "Sent immediately"}
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between p-3 bg-secondary/30 rounded-lg">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-muted-foreground" />
                      <span className="text-sm">Send immediately</span>
                    </div>
                    <Switch
                      checked={campaignData.sendImmediately}
                      onCheckedChange={(checked) =>
                        setCampaignData(prev => ({ 
                          ...prev, 
                          sendImmediately: checked,
                          schedule: checked ? null : prev.schedule,
                        }))
                      }
                    />
                  </div>

                  {!campaignData.sendImmediately && (
                    <div className="space-y-2">
                      <Label>Schedule Date & Time (Moscow Time)</Label>
                      <Popover open={isSchedulePopoverOpen} onOpenChange={setIsSchedulePopoverOpen}>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className="w-full justify-start">
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {campaignData.schedule
                              ? format(campaignData.schedule, "PPP p") + " (MSK)"
                              : "Select date and time"}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={campaignData.schedule || undefined}
                            onSelect={(date) => {
                              if (date) {
                                if (scheduleTime) {
                                  const [hours, minutes] = scheduleTime.split(":");
                                  date.setHours(parseInt(hours), parseInt(minutes), 0, 0);
                                }
                              }
                              setCampaignData(prev => ({
                                ...prev,
                                schedule: date || null,
                              }));
                            }}
                            disabled={(date) => {
                              const today = new Date();
                              today.setHours(0, 0, 0, 0);
                              return date < today;
                            }}
                            className="pointer-events-auto"
                          />
                          <div className="p-3 border-t space-y-3">
                            <div>
                              <Label className="text-xs">Time (Moscow)</Label>
                              <Input
                                type="time"
                                className="mt-1"
                                value={scheduleTime}
                                onChange={(e) => {
                                  setScheduleTime(e.target.value);
                                  if (campaignData.schedule && e.target.value) {
                                    const [hours, minutes] = e.target.value.split(":");
                                    const newDate = new Date(campaignData.schedule);
                                    newDate.setHours(parseInt(hours), parseInt(minutes), 0, 0);
                                    setCampaignData(prev => ({ ...prev, schedule: newDate }));
                                  }
                                }}
                              />
                            </div>
                            <Button 
                              className="w-full" 
                              size="sm"
                              onClick={() => setIsSchedulePopoverOpen(false)}
                              disabled={!campaignData.schedule || !scheduleTime}
                            >
                              OK
                            </Button>
                          </div>
                        </PopoverContent>
                      </Popover>
                    </div>
                  )}
                </>
              )}

              {/* Summary */}
              <div className="p-4 bg-secondary/30 rounded-lg space-y-2">
                <Label className="text-muted-foreground">Summary</Label>
                <div className="space-y-1 text-sm">
                  <p><strong>Recipients:</strong> {userCount !== null ? userCount : "—"} users</p>
                  {campaignData.segmentation.andTags.length > 0 && (
                    <p><strong>Must have ALL:</strong> {campaignData.segmentation.andTags.join(", ")}</p>
                  )}
                  {campaignData.segmentation.orTags.length > 0 && (
                    <p><strong>Must have ONE of:</strong> {campaignData.segmentation.orTags.join(", ")}</p>
                  )}
                  {campaignData.segmentation.notTags.length > 0 && (
                    <p><strong>Excluded if has:</strong> {campaignData.segmentation.notTags.join(", ")}</p>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Navigation */}
        <div className="flex items-center justify-between mt-6 pt-4 border-t">
          <Button
            variant="outline"
            onClick={() => setCurrentStep(prev => Math.max(1, prev - 1))}
            disabled={currentStep === 1}
          >
            <ChevronLeft className="w-4 h-4 mr-1" />
            Back
          </Button>

          <div className="flex items-center gap-2">
            {viewOnly ? (
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
            ) : (
              <>
                <Button
                  variant="outline"
                  onClick={() => handleSave("draft")}
                  disabled={isSaving}
                >
                  Save Draft
                </Button>
                
                {currentStep < 3 ? (
                  <Button onClick={() => setCurrentStep(prev => Math.min(3, prev + 1))}>
                    Next
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                ) : (
                  <Button
                    onClick={() => handleSave(campaignData.sendImmediately ? "sending" : "scheduled")}
                    disabled={isSaving || contradiction.has}
                  >
                    {campaignData.sendImmediately ? "Send Now" : "Schedule"}
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
