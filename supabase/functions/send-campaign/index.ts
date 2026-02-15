import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Extended segmentation format with AND/OR/NOT blocks + date filters
interface AdvancedSegmentation {
  andTags: string[];
  orTags: string[];
  notTags: string[];
  // Date-based filters (in days)
  lastActiveMoreThan?: number;
  lastActiveLessThan?: number;
  subscribedMoreThan?: number;
  subscribedLessThan?: number;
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

// Campaign button with action type
interface CampaignButton {
  id: string;
  label: string;
  actionType?: 'url' | 'node';
  url?: string;
  targetNodeId?: string;
}

interface MessageTemplate {
  content: string;
  buttons?: CampaignButton[];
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
    const advSeg = seg as AdvancedSegmentation;
    return {
      andTags: advSeg.andTags || [],
      orTags: advSeg.orTags || [],
      notTags: advSeg.notTags || [],
      lastActiveMoreThan: advSeg.lastActiveMoreThan,
      lastActiveLessThan: advSeg.lastActiveLessThan,
      subscribedMoreThan: advSeg.subscribedMoreThan,
      subscribedLessThan: advSeg.subscribedLessThan,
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

    const { action, campaignId, botId, segmentation } = await req.json();

    // Count users matching segmentation
    if (action === "count") {
      if (!botId) {
        return new Response(
          JSON.stringify({ error: "Bot ID is required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const normalizedSeg = normalizeSegmentation(segmentation);
      const count = await countMatchingUsers(supabase, botId, normalizedSeg);
      return new Response(
        JSON.stringify({ count }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Send campaign
    if (action === "send") {
      if (!campaignId) {
        return new Response(
          JSON.stringify({ error: "Campaign ID is required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Fetch campaign
      const { data: campaign, error: campaignError } = await supabase
        .from("campaigns")
        .select("*, bots(token_encrypted)")
        .eq("id", campaignId)
        .single();

      if (campaignError || !campaign) {
        console.error("Campaign fetch error:", campaignError);
        return new Response(
          JSON.stringify({ error: "Campaign not found" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const botToken = campaign.bots?.token_encrypted;
      if (!botToken) {
        return new Response(
          JSON.stringify({ error: "Bot token not found" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Get matching users
      const normalizedSeg = normalizeSegmentation(campaign.segmentation as AdvancedSegmentation | LegacySegmentation);
      const users = await getMatchingUsers(supabase, campaign.bot_id, normalizedSeg);
      console.log(`[send-campaign] Found ${users.length} users matching segmentation`);

      if (users.length === 0) {
        await supabase
          .from("campaigns")
          .update({ status: "completed", sent_count: 0, delivered_count: 0 })
          .eq("id", campaignId);

        return new Response(
          JSON.stringify({ success: true, sent: 0, message: "No users match the segmentation" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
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
            campaign.disable_link_preview || false,
            campaign.bot_id,
            campaign.flow_id,
            campaign.id
          );

          sentCount++;
          if (result.ok) {
            deliveredCount++;
          }
        } catch (error) {
          console.error(`[send-campaign] Failed to send to user ${user.telegram_id}:`, error);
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
        .eq("id", campaignId);

      console.log(`[send-campaign] Campaign ${campaignId} completed: ${sentCount} sent, ${deliveredCount} delivered`);

      return new Response(
        JSON.stringify({ success: true, sent: sentCount, delivered: deliveredCount }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ error: "Invalid action" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("[send-campaign] Error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function countMatchingUsers(
  supabase: any,
  botId: string,
  segmentation: AdvancedSegmentation
): Promise<number> {
  const users = await getMatchingUsers(supabase, botId, segmentation);
  return users.length;
}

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
    console.error("[send-campaign] Error fetching users:", error);
    return [];
  }

  const typedUsers = users as TelegramUser[];
  const { andTags, orTags, notTags, lastActiveMoreThan, lastActiveLessThan, subscribedMoreThan, subscribedLessThan } = segmentation;

  // If no conditions at all, return all users
  const hasTagConditions = andTags.length > 0 || orTags.length > 0 || notTags.length > 0;
  const hasDateConditions = lastActiveMoreThan !== undefined || lastActiveLessThan !== undefined ||
                            subscribedMoreThan !== undefined || subscribedLessThan !== undefined;
  
  if (!hasTagConditions && !hasDateConditions) {
    return typedUsers;
  }

  // Normalize tags for comparison
  const normalizeTag = (t: string) => t.toLowerCase().trim();
  const now = new Date();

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

    // Last activity filters
    if (lastActiveMoreThan !== undefined || lastActiveLessThan !== undefined) {
      const lastActiveDate = user.last_active ? new Date(user.last_active) : null;
      
      if (!lastActiveDate) {
        // If no last_active recorded, treat as very old (satisfies "more than" but not "less than")
        if (lastActiveLessThan !== undefined) return false;
      } else {
        const daysSinceActive = Math.floor((now.getTime() - lastActiveDate.getTime()) / (1000 * 60 * 60 * 24));
        
        if (lastActiveMoreThan !== undefined && daysSinceActive <= lastActiveMoreThan) {
          return false;
        }
        if (lastActiveLessThan !== undefined && daysSinceActive >= lastActiveLessThan) {
          return false;
        }
      }
    }

    // Subscription date filters
    if (subscribedMoreThan !== undefined || subscribedLessThan !== undefined) {
      const subscribedDate = new Date(user.created_at);
      const daysSinceSubscribed = Math.floor((now.getTime() - subscribedDate.getTime()) / (1000 * 60 * 60 * 24));
      
      if (subscribedMoreThan !== undefined && daysSinceSubscribed <= subscribedMoreThan) {
        return false;
      }
      if (subscribedLessThan !== undefined && daysSinceSubscribed >= subscribedLessThan) {
        return false;
      }
    }

    return true;
  });
}

async function sendTelegramMessage(
  token: string,
  chatId: number,
  text: string,
  buttons: CampaignButton[],
  mediaUrl: string | null,
  mediaType: string | null,
  disableLinkPreview: boolean,
  botId: string,
  flowId: string | null,
  campaignId: string | null
): Promise<{ ok: boolean }> {
  const baseUrl = `https://api.telegram.org/bot${token}`;

  // Build inline keyboard if buttons exist with URLs or node navigation
  let replyMarkup: object | undefined;
  if (buttons && buttons.length > 0) {
    const inlineKeyboard = buttons.map((btn) => {
      if (btn.actionType === 'url' && btn.url) {
        // URL button - opens external link
        return [{ text: btn.label, url: btn.url }];
      } else if (btn.actionType === 'node' && btn.targetNodeId) {
        // Node navigation button - uses callback_data
        // Format: campaign_nav:campaignId:flowId:nodeId:encodedLabel
        const encodedLabel = encodeURIComponent(btn.label)
        return [{ text: btn.label, callback_data: `campaign_nav:${campaignId || ''}:${flowId || ''}:${btn.targetNodeId}:${encodedLabel}` }];
      } else {
        // Default to URL if no action type but has URL
        if (btn.url) {
          return [{ text: btn.label, url: btn.url }];
        }
        // Fallback - just show the button label with no action
        return [{ text: btn.label, callback_data: `noop` }];
      }
    });

    replyMarkup = { inline_keyboard: inlineKeyboard };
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
