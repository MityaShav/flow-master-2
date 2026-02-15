import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Period } from "@/components/dashboard/PeriodSelector";
import { subDays, startOfDay, endOfDay, format } from "date-fns";

interface AnalyticsParams {
  botId?: string;
  period: Period;
}

function getPeriodDates(period: Period): { start: Date; end: Date; previousStart: Date; previousEnd: Date } {
  const end = endOfDay(new Date());
  let start: Date;
  let days: number;

  switch (period) {
    case "today":
      start = startOfDay(new Date());
      days = 1;
      break;
    case "7days":
      start = startOfDay(subDays(new Date(), 6));
      days = 7;
      break;
    case "30days":
      start = startOfDay(subDays(new Date(), 29));
      days = 30;
      break;
    default:
      start = startOfDay(subDays(new Date(), 6));
      days = 7;
  }

  const previousEnd = subDays(start, 1);
  const previousStart = subDays(previousEnd, days - 1);

  return { start, end, previousStart: startOfDay(previousStart), previousEnd: endOfDay(previousEnd) };
}

export interface UserMetrics {
  totalUsers: number;
  newUsers: number;
  returningUsers: number;
  activeUsers: number;
  previousActiveUsers: number;
  retention: {
    day1: number;
    day7: number;
    day14: number;
  };
}

export interface EngagementMetrics {
  totalEvents: number;
  buttonClicks: number;
  avgActionsPerUser: number;
  previousAvgActions: number;
}

export interface DailyData {
  date: string;
  users: number;
  newUsers: number;
  events: number;
}

export interface TagDistribution {
  tag: string;
  count: number;
  percentage: number;
}

export interface ButtonAnalytics {
  nodeId: string;
  buttonLabel: string;
  clicks: number;
}

export function useUserMetrics({ botId, period }: AnalyticsParams) {
  return useQuery({
    queryKey: ["user-metrics", botId, period],
    queryFn: async (): Promise<UserMetrics> => {
      const { start, end, previousStart, previousEnd } = getPeriodDates(period);

      // Get all users for the bot
      const { data: allUsers, count: totalUsers } = await supabase
        .from("telegram_users")
        .select("id, created_at, last_active", { count: "exact" })
        .eq("bot_id", botId!);

      // New users in period
      const newUsers = (allUsers || []).filter(u => {
        const createdAt = new Date(u.created_at);
        return createdAt >= start && createdAt <= end;
      }).length;

      // Use events to determine active users per period (not last_active which only stores latest)
      const { data: activeEvents } = await supabase
        .from("events")
        .select("telegram_user_id")
        .eq("bot_id", botId!)
        .gte("created_at", start.toISOString())
        .lte("created_at", end.toISOString());

      const activeUserIds = new Set((activeEvents || []).map(e => e.telegram_user_id).filter(Boolean));
      const activeUsers = activeUserIds.size;

      // Previous period active users
      const { data: prevActiveEvents } = await supabase
        .from("events")
        .select("telegram_user_id")
        .eq("bot_id", botId!)
        .gte("created_at", previousStart.toISOString())
        .lte("created_at", previousEnd.toISOString());

      const prevActiveUserIds = new Set((prevActiveEvents || []).map(e => e.telegram_user_id).filter(Boolean));
      const previousActiveUsers = prevActiveUserIds.size;

      // Returning users: created before period but had events during period
      const returningUsers = (allUsers || []).filter(u => {
        const createdAt = new Date(u.created_at);
        return createdAt < start && activeUserIds.has(u.id);
      }).length;

      // Calculate retention rates
      const now = new Date();
      const day1Cutoff = subDays(now, 1);
      const day7Cutoff = subDays(now, 7);
      const day14Cutoff = subDays(now, 14);

      // Users who joined X days ago and are still active (have recent events)
      const usersJoinedBeforeDay1 = (allUsers || []).filter(u => new Date(u.created_at) <= day1Cutoff);
      const usersJoinedBeforeDay7 = (allUsers || []).filter(u => new Date(u.created_at) <= day7Cutoff);
      const usersJoinedBeforeDay14 = (allUsers || []).filter(u => new Date(u.created_at) <= day14Cutoff);

      // For retention, check if user had events in the retention window
      const { data: recentEvents } = await supabase
        .from("events")
        .select("telegram_user_id")
        .eq("bot_id", botId!)
        .gte("created_at", day14Cutoff.toISOString());

      const recentActiveIds = new Set((recentEvents || []).map(e => e.telegram_user_id).filter(Boolean));

      const { data: day1Events } = await supabase
        .from("events")
        .select("telegram_user_id")
        .eq("bot_id", botId!)
        .gte("created_at", day1Cutoff.toISOString());
      const day1ActiveIds = new Set((day1Events || []).map(e => e.telegram_user_id).filter(Boolean));

      const { data: day7Events } = await supabase
        .from("events")
        .select("telegram_user_id")
        .eq("bot_id", botId!)
        .gte("created_at", day7Cutoff.toISOString());
      const day7ActiveIds = new Set((day7Events || []).map(e => e.telegram_user_id).filter(Boolean));

      const day1Active = usersJoinedBeforeDay1.filter(u => day1ActiveIds.has(u.id)).length;
      const day7Active = usersJoinedBeforeDay7.filter(u => day7ActiveIds.has(u.id)).length;
      const day14Active = usersJoinedBeforeDay14.filter(u => recentActiveIds.has(u.id)).length;

      return {
        totalUsers: totalUsers || 0,
        newUsers,
        returningUsers,
        activeUsers,
        previousActiveUsers,
        retention: {
          day1: usersJoinedBeforeDay1.length > 0 ? Math.round((day1Active / usersJoinedBeforeDay1.length) * 100) : 0,
          day7: usersJoinedBeforeDay7.length > 0 ? Math.round((day7Active / usersJoinedBeforeDay7.length) * 100) : 0,
          day14: usersJoinedBeforeDay14.length > 0 ? Math.round((day14Active / usersJoinedBeforeDay14.length) * 100) : 0,
        },
      };
    },
    enabled: !!botId,
  });
}

export function useEngagementMetrics({ botId, period }: AnalyticsParams) {
  return useQuery({
    queryKey: ["engagement-metrics", botId, period],
    queryFn: async (): Promise<EngagementMetrics> => {
      const { start, end, previousStart, previousEnd } = getPeriodDates(period);

      // Get events for current period
      const { data: events } = await supabase
        .from("events")
        .select("type, created_at, telegram_user_id")
        .eq("bot_id", botId!)
        .gte("created_at", start.toISOString())
        .lte("created_at", end.toISOString());

      // Get events for previous period
      const { data: previousEvents } = await supabase
        .from("events")
        .select("type, telegram_user_id")
        .eq("bot_id", botId!)
        .gte("created_at", previousStart.toISOString())
        .lte("created_at", previousEnd.toISOString());

      const totalEvents = events?.length || 0;
      const buttonClicks = events?.filter(e => e.type === "button_click").length || 0;

      // Unique users in current period
      const uniqueUsers = new Set(events?.map(e => e.telegram_user_id).filter(Boolean)).size;
      const avgActionsPerUser = uniqueUsers > 0 ? Math.round((totalEvents / uniqueUsers) * 10) / 10 : 0;

      // Previous period
      const previousUniqueUsers = new Set(previousEvents?.map(e => e.telegram_user_id).filter(Boolean)).size;
      const previousAvgActions = previousUniqueUsers > 0 ? Math.round(((previousEvents?.length || 0) / previousUniqueUsers) * 10) / 10 : 0;

      return {
        totalEvents,
        buttonClicks,
        avgActionsPerUser,
        previousAvgActions,
      };
    },
    enabled: !!botId,
  });
}

export function useDailyData({ botId, period }: AnalyticsParams) {
  return useQuery({
    queryKey: ["daily-data", botId, period],
    queryFn: async (): Promise<DailyData[]> => {
      const { start, end } = getPeriodDates(period);

      // Get users for new user counts
      const { data: users } = await supabase
        .from("telegram_users")
        .select("created_at")
        .eq("bot_id", botId!);

      // Get ALL events in the period to count unique active users per day
      const { data: events } = await supabase
        .from("events")
        .select("created_at, telegram_user_id")
        .eq("bot_id", botId!)
        .gte("created_at", start.toISOString())
        .lte("created_at", end.toISOString());

      // Group by date
      const dailyMap = new Map<string, DailyData>();
      const dailyUserSets = new Map<string, Set<string>>();

      // Initialize dates
      let currentDate = new Date(start);
      while (currentDate <= end) {
        const dateKey = format(currentDate, "yyyy-MM-dd");
        dailyMap.set(dateKey, {
          date: format(currentDate, "MMM dd"),
          users: 0,
          newUsers: 0,
          events: 0,
        });
        dailyUserSets.set(dateKey, new Set());
        currentDate = new Date(currentDate);
        currentDate.setDate(currentDate.getDate() + 1);
      }

      // Count unique active users per day from events (not from last_active)
      // This ensures a user active on multiple days shows on ALL those days
      (events || []).forEach(event => {
        const dateKey = format(new Date(event.created_at), "yyyy-MM-dd");
        const entry = dailyMap.get(dateKey);
        const userSet = dailyUserSets.get(dateKey);
        if (entry) {
          entry.events += 1;
          if (event.telegram_user_id && userSet) {
            userSet.add(event.telegram_user_id);
          }
        }
      });

      // Set unique user counts per day
      dailyUserSets.forEach((userSet, dateKey) => {
        const entry = dailyMap.get(dateKey);
        if (entry) {
          entry.users = userSet.size;
        }
      });

      // Count new users per day
      (users || []).forEach(user => {
        const createdKey = format(new Date(user.created_at), "yyyy-MM-dd");
        const createdEntry = dailyMap.get(createdKey);
        if (createdEntry) {
          createdEntry.newUsers += 1;
        }
      });

      return Array.from(dailyMap.values());
    },
    enabled: !!botId,
  });
}

export function useTagDistribution(botId?: string) {
  return useQuery({
    queryKey: ["tag-distribution", botId],
    queryFn: async (): Promise<{ tags: TagDistribution[]; totalUsers: number }> => {
      const { data: users, count: totalUsers } = await supabase
        .from("telegram_users")
        .select("tags", { count: "exact" })
        .eq("bot_id", botId!);

      if (!users || totalUsers === 0) return { tags: [], totalUsers: 0 };

      // Count tags
      const tagCounts = new Map<string, number>();
      users.forEach(user => {
        (user.tags || []).forEach((tag: string) => {
          tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
        });
      });

      const tags = Array.from(tagCounts.entries())
        .map(([tag, count]) => ({
          tag,
          count,
          percentage: Math.round((count / totalUsers!) * 100),
        }))
        .sort((a, b) => b.count - a.count);

      return { tags, totalUsers: totalUsers || 0 };
    },
    enabled: !!botId,
  });
}

export function useButtonAnalytics(botId?: string, flowId?: string) {
  return useQuery({
    queryKey: ["button-analytics", botId, flowId],
    queryFn: async (): Promise<ButtonAnalytics[]> => {
      // Query events with flow_id filter directly if available
      let query = supabase
        .from("events")
        .select("payload, button_label, flow_id")
        .eq("bot_id", botId!)
        .eq("type", "button_click");

      if (flowId) {
        query = query.eq("flow_id", flowId);
      }

      const { data: events } = await query;

      if (!events) return [];

      // Group by node_id and button_label
      const buttonCounts = new Map<string, { nodeId: string; buttonLabel: string; clicks: number }>();

      events.forEach(event => {
        const payload = event.payload as { node_id?: string; button_label?: string; flow_id?: string } | null;
        if (!payload?.node_id) return;

        // Use direct button_label column if available, fall back to payload
        const label = event.button_label || payload.button_label || "Unknown";
        const key = `${payload.node_id}:${label}`;
        const existing = buttonCounts.get(key);
        if (existing) {
          existing.clicks += 1;
        } else {
          buttonCounts.set(key, {
            nodeId: payload.node_id,
            buttonLabel: label,
            clicks: 1,
          });
        }
      });

      return Array.from(buttonCounts.values()).sort((a, b) => b.clicks - a.clicks);
    },
    enabled: !!botId,
  });
}

export interface CampaignButtonAnalytics {
  buttonLabel: string;
  uniqueClicks: number;
  totalRecipients: number;
  ctr: number;
}

export function useCampaignButtonAnalytics(campaignId?: string) {
  return useQuery({
    queryKey: ["campaign-button-analytics", campaignId],
    queryFn: async (): Promise<CampaignButtonAnalytics[]> => {
      // Get campaign details for total recipients
      const { data: campaign } = await supabase
        .from("campaigns")
        .select("sent_count, delivered_count")
        .eq("id", campaignId!)
        .single();

      const totalRecipients = campaign?.delivered_count || campaign?.sent_count || 0;

      // Get campaign button click events
      const { data: events } = await supabase
        .from("events")
        .select("button_label, telegram_user_id")
        .eq("campaign_id", campaignId!)
        .eq("type", "campaign_button_click");

      if (!events || events.length === 0) return [];

      // Group by button label, count unique users per button
      const buttonMap = new Map<string, Set<string>>();

      events.forEach(event => {
        const label = event.button_label || "Unknown";
        if (!buttonMap.has(label)) {
          buttonMap.set(label, new Set());
        }
        if (event.telegram_user_id) {
          buttonMap.get(label)!.add(event.telegram_user_id);
        }
      });

      return Array.from(buttonMap.entries()).map(([buttonLabel, userSet]) => ({
        buttonLabel,
        uniqueClicks: userSet.size,
        totalRecipients,
        ctr: totalRecipients > 0 ? Math.round((userSet.size / totalRecipients) * 100) : 0,
      }));
    },
    enabled: !!campaignId,
  });
}
