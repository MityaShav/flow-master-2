-- Create enum for bot status
CREATE TYPE public.bot_status AS ENUM ('active', 'inactive', 'error');

-- Create enum for campaign status
CREATE TYPE public.campaign_status AS ENUM ('draft', 'scheduled', 'sending', 'completed', 'cancelled');

-- Create bots table
CREATE TABLE public.bots (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  token_encrypted TEXT NOT NULL,
  webhook_url TEXT,
  status public.bot_status NOT NULL DEFAULT 'inactive',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create flows table
CREATE TABLE public.flows (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  bot_id UUID NOT NULL REFERENCES public.bots(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  content JSONB NOT NULL DEFAULT '{"nodes": [], "edges": []}',
  is_active BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create flow_snapshots table for versioning
CREATE TABLE public.flow_snapshots (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  flow_id UUID NOT NULL REFERENCES public.flows(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  snapshot JSONB NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create telegram_users table (bot subscribers)
CREATE TABLE public.telegram_users (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  bot_id UUID NOT NULL REFERENCES public.bots(id) ON DELETE CASCADE,
  telegram_id BIGINT NOT NULL,
  username TEXT,
  first_name TEXT,
  last_name TEXT,
  language TEXT,
  custom_vars JSONB DEFAULT '{}',
  tags TEXT[] DEFAULT '{}',
  last_active TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(bot_id, telegram_id)
);

-- Create segments table
CREATE TABLE public.segments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  bot_id UUID NOT NULL REFERENCES public.bots(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  expression JSONB NOT NULL DEFAULT '{}',
  cached_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create media table
CREATE TABLE public.media (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  bot_id UUID NOT NULL REFERENCES public.bots(id) ON DELETE CASCADE,
  file_key TEXT NOT NULL,
  url TEXT NOT NULL,
  type TEXT NOT NULL,
  name TEXT NOT NULL,
  size INTEGER,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create campaigns table
CREATE TABLE public.campaigns (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  bot_id UUID NOT NULL REFERENCES public.bots(id) ON DELETE CASCADE,
  segment_id UUID REFERENCES public.segments(id) ON DELETE SET NULL,
  flow_id UUID REFERENCES public.flows(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  message_template JSONB,
  schedule TIMESTAMP WITH TIME ZONE,
  status public.campaign_status NOT NULL DEFAULT 'draft',
  sent_count INTEGER DEFAULT 0,
  delivered_count INTEGER DEFAULT 0,
  opened_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create events table for analytics
CREATE TABLE public.events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  bot_id UUID NOT NULL REFERENCES public.bots(id) ON DELETE CASCADE,
  telegram_user_id UUID REFERENCES public.telegram_users(id) ON DELETE SET NULL,
  type TEXT NOT NULL,
  payload JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security on all tables
ALTER TABLE public.bots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flow_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.segments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;

-- RLS Policies for bots
CREATE POLICY "Users can view their own bots" ON public.bots
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create bots" ON public.bots
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own bots" ON public.bots
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own bots" ON public.bots
  FOR DELETE USING (auth.uid() = user_id);

-- RLS Policies for flows (based on bot ownership)
CREATE POLICY "Users can view flows of their bots" ON public.flows
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.bots WHERE bots.id = flows.bot_id AND bots.user_id = auth.uid()));

CREATE POLICY "Users can create flows for their bots" ON public.flows
  FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM public.bots WHERE bots.id = flows.bot_id AND bots.user_id = auth.uid()));

CREATE POLICY "Users can update flows of their bots" ON public.flows
  FOR UPDATE USING (EXISTS (SELECT 1 FROM public.bots WHERE bots.id = flows.bot_id AND bots.user_id = auth.uid()));

CREATE POLICY "Users can delete flows of their bots" ON public.flows
  FOR DELETE USING (EXISTS (SELECT 1 FROM public.bots WHERE bots.id = flows.bot_id AND bots.user_id = auth.uid()));

-- RLS Policies for flow_snapshots
CREATE POLICY "Users can view snapshots of their flows" ON public.flow_snapshots
  FOR SELECT USING (EXISTS (
    SELECT 1 FROM public.flows f
    JOIN public.bots b ON b.id = f.bot_id
    WHERE f.id = flow_snapshots.flow_id AND b.user_id = auth.uid()
  ));

CREATE POLICY "Users can create snapshots for their flows" ON public.flow_snapshots
  FOR INSERT WITH CHECK (EXISTS (
    SELECT 1 FROM public.flows f
    JOIN public.bots b ON b.id = f.bot_id
    WHERE f.id = flow_snapshots.flow_id AND b.user_id = auth.uid()
  ));

-- RLS Policies for telegram_users
CREATE POLICY "Users can view telegram users of their bots" ON public.telegram_users
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.bots WHERE bots.id = telegram_users.bot_id AND bots.user_id = auth.uid()));

CREATE POLICY "Users can manage telegram users of their bots" ON public.telegram_users
  FOR ALL USING (EXISTS (SELECT 1 FROM public.bots WHERE bots.id = telegram_users.bot_id AND bots.user_id = auth.uid()));

-- RLS Policies for segments
CREATE POLICY "Users can view segments of their bots" ON public.segments
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.bots WHERE bots.id = segments.bot_id AND bots.user_id = auth.uid()));

CREATE POLICY "Users can create segments for their bots" ON public.segments
  FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM public.bots WHERE bots.id = segments.bot_id AND bots.user_id = auth.uid()));

CREATE POLICY "Users can update segments of their bots" ON public.segments
  FOR UPDATE USING (EXISTS (SELECT 1 FROM public.bots WHERE bots.id = segments.bot_id AND bots.user_id = auth.uid()));

CREATE POLICY "Users can delete segments of their bots" ON public.segments
  FOR DELETE USING (EXISTS (SELECT 1 FROM public.bots WHERE bots.id = segments.bot_id AND bots.user_id = auth.uid()));

-- RLS Policies for media
CREATE POLICY "Users can view media of their bots" ON public.media
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.bots WHERE bots.id = media.bot_id AND bots.user_id = auth.uid()));

CREATE POLICY "Users can create media for their bots" ON public.media
  FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM public.bots WHERE bots.id = media.bot_id AND bots.user_id = auth.uid()));

CREATE POLICY "Users can delete media of their bots" ON public.media
  FOR DELETE USING (EXISTS (SELECT 1 FROM public.bots WHERE bots.id = media.bot_id AND bots.user_id = auth.uid()));

-- RLS Policies for campaigns
CREATE POLICY "Users can view campaigns of their bots" ON public.campaigns
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.bots WHERE bots.id = campaigns.bot_id AND bots.user_id = auth.uid()));

CREATE POLICY "Users can create campaigns for their bots" ON public.campaigns
  FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM public.bots WHERE bots.id = campaigns.bot_id AND bots.user_id = auth.uid()));

CREATE POLICY "Users can update campaigns of their bots" ON public.campaigns
  FOR UPDATE USING (EXISTS (SELECT 1 FROM public.bots WHERE bots.id = campaigns.bot_id AND bots.user_id = auth.uid()));

CREATE POLICY "Users can delete campaigns of their bots" ON public.campaigns
  FOR DELETE USING (EXISTS (SELECT 1 FROM public.bots WHERE bots.id = campaigns.bot_id AND bots.user_id = auth.uid()));

-- RLS Policies for events
CREATE POLICY "Users can view events of their bots" ON public.events
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.bots WHERE bots.id = events.bot_id AND bots.user_id = auth.uid()));

CREATE POLICY "Users can create events for their bots" ON public.events
  FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM public.bots WHERE bots.id = events.bot_id AND bots.user_id = auth.uid()));

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create triggers for automatic timestamp updates
CREATE TRIGGER update_bots_updated_at
  BEFORE UPDATE ON public.bots
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_flows_updated_at
  BEFORE UPDATE ON public.flows
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_segments_updated_at
  BEFORE UPDATE ON public.segments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_campaigns_updated_at
  BEFORE UPDATE ON public.campaigns
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Create indexes for performance
CREATE INDEX idx_bots_user_id ON public.bots(user_id);
CREATE INDEX idx_flows_bot_id ON public.flows(bot_id);
CREATE INDEX idx_telegram_users_bot_id ON public.telegram_users(bot_id);
CREATE INDEX idx_telegram_users_telegram_id ON public.telegram_users(telegram_id);
CREATE INDEX idx_events_bot_id ON public.events(bot_id);
CREATE INDEX idx_events_type ON public.events(type);
CREATE INDEX idx_events_created_at ON public.events(created_at);
CREATE INDEX idx_campaigns_status ON public.campaigns(status);