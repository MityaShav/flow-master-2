
-- Add flow_id column to events table to track which scenario an event belongs to
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS flow_id uuid REFERENCES public.flows(id) ON DELETE SET NULL;

-- Add button_label column to events for direct button analytics
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS button_label text;

-- Add campaign_id column to events for campaign button click tracking
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS campaign_id uuid REFERENCES public.campaigns(id) ON DELETE SET NULL;

-- Create index for faster analytics queries
CREATE INDEX IF NOT EXISTS idx_events_flow_id ON public.events(flow_id);
CREATE INDEX IF NOT EXISTS idx_events_campaign_id ON public.events(campaign_id);
CREATE INDEX IF NOT EXISTS idx_events_type_bot ON public.events(bot_id, type);
CREATE INDEX IF NOT EXISTS idx_events_created_at ON public.events(created_at);
