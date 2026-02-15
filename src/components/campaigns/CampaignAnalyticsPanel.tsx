import { useCampaignButtonAnalytics } from "@/hooks/useAnalytics";
import { MousePointerClick } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";

interface CampaignAnalyticsPanelProps {
  campaignId: string;
  deliveredCount: number;
}

export function CampaignAnalyticsPanel({ campaignId, deliveredCount }: CampaignAnalyticsPanelProps) {
  const { data: buttonAnalytics = [], isLoading } = useCampaignButtonAnalytics(campaignId);

  if (isLoading) {
    return (
      <div className="mt-4 pt-4 border-t border-border space-y-2">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
      </div>
    );
  }

  if (buttonAnalytics.length === 0) {
    return (
      <div className="mt-4 pt-4 border-t border-border">
        <p className="text-sm text-muted-foreground text-center py-2">
          No button click data yet
        </p>
      </div>
    );
  }

  return (
    <div className="mt-4 pt-4 border-t border-border space-y-3">
      <div className="flex items-center gap-2 text-sm font-medium text-foreground">
        <MousePointerClick className="w-4 h-4 text-primary" />
        Button Click Analytics
        <span className="text-xs text-muted-foreground ml-auto">
          Based on {deliveredCount} recipients
        </span>
      </div>
      {buttonAnalytics.map((btn) => (
        <div key={btn.buttonLabel} className="space-y-1">
          <div className="flex items-center justify-between text-sm">
            <span className="text-foreground font-medium">{btn.buttonLabel}</span>
            <span className="text-primary font-semibold">
              {btn.uniqueClicks} clicks ({btn.ctr}%)
            </span>
          </div>
          <Progress value={btn.ctr} className="h-2" />
        </div>
      ))}
    </div>
  );
}