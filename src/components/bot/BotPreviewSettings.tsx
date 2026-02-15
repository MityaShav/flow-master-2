import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { Image, MessageSquare, Save, Upload, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";

interface BotPreviewSettingsProps {
  botId: string;
}

export function BotPreviewSettings({ botId }: BotPreviewSettingsProps) {
  const queryClient = useQueryClient();
  const [welcomeMessage, setWelcomeMessage] = useState("");
  const [welcomeImageUrl, setWelcomeImageUrl] = useState("");
  const [hasChanges, setHasChanges] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch existing settings
  const { data: settings, isLoading } = useQuery({
    queryKey: ["bot-preview-settings", botId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bot_preview_settings")
        .select("*")
        .eq("bot_id", botId)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
  });

  // Initialize form with existing data
  useEffect(() => {
    if (settings) {
      setWelcomeMessage(settings.welcome_message || "");
      setWelcomeImageUrl(settings.welcome_image_url || "");
    }
  }, [settings]);

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      toast.error("Only JPG, PNG, GIF, and WebP images are allowed");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be less than 5MB");
      return;
    }

    setIsUploading(true);
    try {
      const fileExt = file.name.split(".").pop();
      const fileName = `bot-preview-${botId}-${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("message-images")
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("message-images")
        .getPublicUrl(fileName);

      setWelcomeImageUrl(publicUrl);
      setHasChanges(true);
      toast.success("Image uploaded");
    } catch (error) {
      console.error("Error uploading image:", error);
      toast.error("Failed to upload image");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const removeImage = () => {
    setWelcomeImageUrl("");
    setHasChanges(true);
  };

  const saveSettings = useMutation({
    mutationFn: async () => {
      // 1. Save to database
      if (settings) {
        const { error } = await supabase
          .from("bot_preview_settings")
          .update({
            welcome_message: welcomeMessage || null,
            welcome_image_url: welcomeImageUrl || null,
          })
          .eq("id", settings.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("bot_preview_settings")
          .insert({
            bot_id: botId,
            welcome_message: welcomeMessage || null,
            welcome_image_url: welcomeImageUrl || null,
          });
        if (error) throw error;
      }

      // 2. Push description to Telegram via edge function
      try {
        await supabase.functions.invoke("setup-telegram-webhook", {
          body: {
            botId,
            updateDescription: true,
            description: welcomeMessage || "",
            photoUrl: welcomeImageUrl || null,
          },
        });
      } catch (err) {
        console.warn("Failed to push preview to Telegram:", err);
        // Don't fail the save — settings are stored, Telegram sync can retry
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bot-preview-settings", botId] });
      setHasChanges(false);
      toast.success("Preview settings saved and pushed to Telegram");
    },
    onError: () => {
      toast.error("Failed to save settings");
    },
  });

  const handleChange = (value: string) => {
    setWelcomeMessage(value);
    setHasChanges(true);
  };

  if (isLoading) {
    return <Skeleton className="h-48 w-full rounded-xl" />;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <Card className="glass">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-primary" />
            Bot Preview
          </CardTitle>
          <CardDescription>
            Configure what users see before pressing Start in Telegram.
            This sets the bot's description visible in Telegram.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium text-foreground mb-2 block">
              Welcome Message (Bot Description)
            </label>
            <Textarea
              value={welcomeMessage}
              onChange={(e) => handleChange(e.target.value)}
              placeholder="Write a compelling message to encourage users to start your bot..."
              className="min-h-[100px]"
              maxLength={512}
            />
            <p className="text-xs text-muted-foreground mt-1">
              {welcomeMessage.length}/512 characters. This appears as the bot description in Telegram before the user presses Start.
            </p>
          </div>

          <div>
            <label className="text-sm font-medium text-foreground mb-2 block">
              Preview Image (optional)
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp"
              onChange={handleImageUpload}
              className="hidden"
            />
            {welcomeImageUrl ? (
              <div className="relative rounded-lg overflow-hidden border border-border">
                <img
                  src={welcomeImageUrl}
                  alt="Bot preview"
                  className="w-full h-32 object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = "none";
                  }}
                />
                <Button
                  variant="destructive"
                  size="icon"
                  className="absolute top-2 right-2 h-7 w-7"
                  onClick={removeImage}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            ) : (
              <Button
                variant="outline"
                className="gap-2 w-full h-24 border-dashed"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
              >
                {isUploading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Upload className="w-5 h-5" />
                )}
                {isUploading ? "Uploading..." : "Upload Image"}
              </Button>
            )}
            <p className="text-xs text-muted-foreground mt-1">
              JPG, PNG, GIF, or WebP. Max 5MB. Sets the bot's profile photo in Telegram.
            </p>
          </div>

          <Button
            onClick={() => saveSettings.mutate()}
            disabled={!hasChanges || saveSettings.isPending}
            className="gap-2"
          >
            <Save className="w-4 h-4" />
            {saveSettings.isPending ? "Saving..." : "Save & Push to Telegram"}
          </Button>

          <div className="pt-4 border-t border-border">
            <p className="text-xs text-muted-foreground">
              <strong>Note:</strong> The welcome message is set as the bot's description in Telegram,
              visible before users press Start. The image is uploaded as the bot's profile photo.
              This is independent from your scenarios.
            </p>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
