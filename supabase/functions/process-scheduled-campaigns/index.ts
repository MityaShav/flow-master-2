import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// New segmentation format with AND/OR/NOT blocks
interface AdvancedSegmentation {
  andTags: string[];
  orTags: string[];
  notTags: string[];
}

// Legacy format for backward compatibility
interface LegacySegmentation {
  logic: "and" | "or";
  conditions: Array<{
    id: string;
    type: "has_tag" | "no_tag" | "subscribed_more" | "subscribed_less" | "contacted_more" | "contacted_less";
    value: string;
  }>;
}

interface MessageTemplate {
  content: string;
  buttons?: { id: string; label: string }[];
}

interface TelegramUser {
  telegram_id: number;
  tags: string[] | null;
  created_at: string;
  last_active: string | null;
  first_name: string | null;
  last_name: string | null;
  username: string | null;
}

// Replace variables in text with actual values (for personalization)
function replaceVariables(text: string, user: TelegramUser): string {
  let result = text
  
  // Replace user.* variables
  result = result.replace(/\{\{user\.first_name\}\}/g, user.first_name || '')
  result = result.replace(/\{\{user\.last_name\}\}/g, user.last_name || '')
  result = result.replace(/\{\{user\.username\}\}/g, user.username || '')
  result = result.replace(/\{\{user\.id\}\}/g, String(user.telegram_id))
  
  // Also support direct variables without user. prefix
  result = result.replace(/\{\{first_name\}\}/g, user.first_name || '')
  result = result.replace(/\{\{last_name\}\}/g, user.last_name || '')
  result = result.replace(/\{\{username\}\}/g, user.username || '')
  result = result.replace(/\{\{user_id\}\}/g, String(user.telegram_id))
  
  return result
}

// Normalize segmentation to advanced format
function normalizeSegmentation(seg: AdvancedSegmentation | LegacySegmentation | null): AdvancedSegmentation {
  if (!seg) {
    return { andTags: [], orTags: [], notTags: [] };
  }
  
  // Check if it's new format
  if ('andTags' in seg || 'orTags' in seg || 'notTags' in seg) {
    return {
      andTags: (seg as AdvancedSegmentation).andTags || [],
      orTags: (seg as AdvancedSegmentation).orTags || [],
      notTags: (seg as AdvancedSegmentation).notTags || [],
    };
  }
  
  // Convert legacy format
  const legacy = seg as LegacySegmentation;
  const result: AdvancedSegmentation = { andTags: [], orTags: [], notTags: [] };
  
  if (legacy.conditions) {
    for (const c of legacy.conditions) {
      if (c.type === 'has_tag' && c.value) {
        if (legacy.logic === 'or') {
          result.orTags.push(c.value);
        } else {
          result.andTags.push(c.value);
        }
      } else if (c.type === 'no_tag' && c.value) {
        result.notTags.push(c.value);
      }
    }
  }
  
  return result;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    console.log("[process-scheduled-campaigns] Starting to process scheduled campaigns");

    // Get current time in UTC
    const now = new Date();
    console.log(`[process-scheduled-campaigns] Current UTC time: ${now.toISOString()}`);

    // Find all scheduled campaigns where schedule time has passed
    const { data: campaigns, error: campaignsError } = await supabase
      .from("campaigns")
      .select("*, bots(token_encrypted)")
      .eq("status", "scheduled")
      .lte("schedule", now.toISOString());

    if (campaignsError) {
      console.error("[process-scheduled-campaigns] Error fetching campaigns:", campaignsError);
      return new Response(
        JSON.stringify({ error: "Failed to fetch campaigns" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`[process-scheduled-campaigns] Found ${campaigns?.length || 0} campaigns to process`);

    if (!campaigns || campaigns.length === 0) {
      return new Response(
        JSON.stringify({ success: true, processed: 0, message: "No campaigns to process" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let processedCount = 0;

    for (const campaign of campaigns) {
      console.log(`[process-scheduled-campaigns] Processing campaign: ${campaign.id} (${campaign.name})`);

      const botToken = campaign.bots?.token_encrypted;
      if (!botToken) {
        console.error(`[process-scheduled-campaigns] No bot token for campaign ${campaign.id}`);
        await supabase
          .from("campaigns")
          .update({ status: "cancelled" })
          .eq("id", campaign.id);
        continue;
      }

      // Update status to sending
      await supabase
        .from("campaigns")
        .update({ status: "sending" })
        .eq("id", campaign.id);

      // Get matching users with new segmentation format
      const normalizedSeg = normalizeSegmentation(campaign.segmentation as AdvancedSegmentation | LegacySegmentation);
      const users = await getMatchingUsers(supabase, campaign.bot_id, normalizedSeg);
      console.log(`[process-scheduled-campaigns] Found ${users.length} users for campaign ${campaign.id}`);

      if (users.length === 0) {
        await supabase
          .from("campaigns")
          .update({ status: "completed", sent_count: 0, delivered_count: 0 })
          .eq("id", campaign.id);
        processedCount++;
        continue;
      }

      const messageTemplate = campaign.message_template as MessageTemplate;
      let sentCount = 0;
      let deliveredCount = 0;

      for (const user of users) {
        try {
          // Personalize message content for each user
          const personalizedContent = replaceVariables(messageTemplate.content, user);
          
          const result = await sendTelegramMessage(
            botToken,
            user.telegram_id,
            personalizedContent,
            messageTemplate.buttons || [],
            campaign.media_url,
            campaign.media_type,
            campaign.disable_link_preview || false
          );

          sentCount++;
          if (result.ok) {
            deliveredCount++;
          }
        } catch (error) {
          console.error(`[process-scheduled-campaigns] Failed to send to user ${user.telegram_id}:`, error);
          sentCount++;
        }
      }

      // Update campaign stats
      await supabase
        .from("campaigns")
        .update({
          status: "completed",
          sent_count: sentCount,
          delivered_count: deliveredCount,
        })
        .eq("id", campaign.id);

      console.log(`[process-scheduled-campaigns] Campaign ${campaign.id} completed: ${sentCount} sent, ${deliveredCount} delivered`);
      processedCount++;
    }

    return new Response(
      JSON.stringify({ success: true, processed: processedCount }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("[process-scheduled-campaigns] Error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function getMatchingUsers(
  supabase: any,
  botId: string,
  segmentation: AdvancedSegmentation
): Promise<TelegramUser[]> {
  // Get all users for this bot
  const { data: users, error } = await supabase
    .from("telegram_users")
    .select("telegram_id, tags, created_at, last_active, first_name, last_name, username")
    .eq("bot_id", botId);

  if (error || !users) {
    console.error("[process-scheduled-campaigns] Error fetching users:", error);
    return [];
  }

  const typedUsers = users as TelegramUser[];
  const { andTags, orTags, notTags } = segmentation;

  // If no conditions at all, return all users
  if (andTags.length === 0 && orTags.length === 0 && notTags.length === 0) {
    return typedUsers;
  }

  // Normalize tags for comparison
  const normalizeTag = (t: string) => t.toLowerCase().trim();

  return typedUsers.filter((user) => {
    const userTags = (user.tags || []).map(normalizeTag);

    // AND block: user must have ALL specified tags
    if (andTags.length > 0) {
      const normalizedAndTags = andTags.map(normalizeTag);
      const hasAllAndTags = normalizedAndTags.every(tag => userTags.includes(tag));
      if (!hasAllAndTags) return false;
    }

    // OR block: user must have AT LEAST ONE specified tag
    if (orTags.length > 0) {
      const normalizedOrTags = orTags.map(normalizeTag);
      const hasAnyOrTag = normalizedOrTags.some(tag => userTags.includes(tag));
      if (!hasAnyOrTag) return false;
    }

    // NOT block: user must NOT have ANY of the specified tags
    if (notTags.length > 0) {
      const normalizedNotTags = notTags.map(normalizeTag);
      const hasAnyNotTag = normalizedNotTags.some(tag => userTags.includes(tag));
      if (hasAnyNotTag) return false;
    }

    return true;
  });
}

async function sendTelegramMessage(
  token: string,
  chatId: number,
  text: string,
  buttons: { id: string; label: string }[],
  mediaUrl: string | null,
  mediaType: string | null,
  disableLinkPreview: boolean
): Promise<{ ok: boolean }> {
  const baseUrl = `https://api.telegram.org/bot${token}`;

  // Build keyboard if buttons exist
  let replyMarkup: object | undefined;
  if (buttons && buttons.length > 0) {
    replyMarkup = {
      keyboard: buttons.map((btn) => [{ text: btn.label }]),
      resize_keyboard: true,
      one_time_keyboard: false,
    };
  }

  // Send media if present
  if (mediaUrl && mediaType) {
    let endpoint = "";
    let mediaKey = "";

    switch (mediaType) {
      case "image":
        endpoint = "sendPhoto";
        mediaKey = "photo";
        break;
      case "video":
        endpoint = "sendVideo";
        mediaKey = "video";
        break;
      case "document":
        endpoint = "sendDocument";
        mediaKey = "document";
        break;
      default:
        break;
    }

    if (endpoint) {
      const response = await fetch(`${baseUrl}/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          [mediaKey]: mediaUrl,
          caption: text,
          parse_mode: "HTML",
          ...(replyMarkup && { reply_markup: replyMarkup }),
        }),
      });
      return response.json();
    }
  }

  // Send text message
  const response = await fetch(`${baseUrl}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: text,
      parse_mode: "HTML",
      disable_web_page_preview: disableLinkPreview,
      ...(replyMarkup && { reply_markup: replyMarkup }),
    }),
  });

  return response.json();
}
