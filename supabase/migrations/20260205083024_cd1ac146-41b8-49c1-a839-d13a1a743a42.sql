-- Create analytics_sessions table to track user sessions
CREATE TABLE IF NOT EXISTS public.analytics_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  bot_id UUID NOT NULL REFERENCES public.bots(id) ON DELETE CASCADE,
  telegram_user_id UUID REFERENCES public.telegram_users(id) ON DELETE SET NULL,
  telegram_id BIGINT NOT NULL,
  started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  ended_at TIMESTAMP WITH TIME ZONE,
  duration_seconds INTEGER,
  actions_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create tag_analytics_widgets table for custom tag widgets
CREATE TABLE IF NOT EXISTS public.tag_analytics_widgets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  bot_id UUID NOT NULL REFERENCES public.bots(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  tags TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create bot_preview_settings table for welcome message before /start
CREATE TABLE IF NOT EXISTS public.bot_preview_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  bot_id UUID NOT NULL UNIQUE REFERENCES public.bots(id) ON DELETE CASCADE,
  welcome_message TEXT,
  welcome_image_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add indexes for performance (only if not exists)
CREATE INDEX IF NOT EXISTS idx_analytics_sessions_bot_id ON public.analytics_sessions(bot_id);
CREATE INDEX IF NOT EXISTS idx_analytics_sessions_telegram_id ON public.analytics_sessions(telegram_id);
CREATE INDEX IF NOT EXISTS idx_analytics_sessions_started_at ON public.analytics_sessions(started_at);
CREATE INDEX IF NOT EXISTS idx_events_bot_id_created_at ON public.events(bot_id, created_at);
CREATE INDEX IF NOT EXISTS idx_telegram_users_created_at ON public.telegram_users(created_at);
CREATE INDEX IF NOT EXISTS idx_telegram_users_last_active ON public.telegram_users(last_active);

-- Enable RLS on all new tables
ALTER TABLE public.analytics_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tag_analytics_widgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bot_preview_settings ENABLE ROW LEVEL SECURITY;

-- RLS policies for analytics_sessions
CREATE POLICY "Users can view sessions of their bots" 
ON public.analytics_sessions 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM bots WHERE bots.id = analytics_sessions.bot_id AND bots.user_id = auth.uid()
));

CREATE POLICY "Service role can manage sessions" 
ON public.analytics_sessions 
FOR ALL 
USING (auth.role() = 'service_role');

-- RLS policies for tag_analytics_widgets
CREATE POLICY "Users can view their bot widgets" 
ON public.tag_analytics_widgets 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM bots WHERE bots.id = tag_analytics_widgets.bot_id AND bots.user_id = auth.uid()
));

CREATE POLICY "Users can create widgets for their bots" 
ON public.tag_analytics_widgets 
FOR INSERT 
WITH CHECK (EXISTS (
  SELECT 1 FROM bots WHERE bots.id = tag_analytics_widgets.bot_id AND bots.user_id = auth.uid()
));

CREATE POLICY "Users can update their bot widgets" 
ON public.tag_analytics_widgets 
FOR UPDATE 
USING (EXISTS (
  SELECT 1 FROM bots WHERE bots.id = tag_analytics_widgets.bot_id AND bots.user_id = auth.uid()
));

CREATE POLICY "Users can delete their bot widgets" 
ON public.tag_analytics_widgets 
FOR DELETE 
USING (EXISTS (
  SELECT 1 FROM bots WHERE bots.id = tag_analytics_widgets.bot_id AND bots.user_id = auth.uid()
));

-- RLS policies for bot_preview_settings
CREATE POLICY "Users can view preview settings of their bots" 
ON public.bot_preview_settings 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM bots WHERE bots.id = bot_preview_settings.bot_id AND bots.user_id = auth.uid()
));

CREATE POLICY "Users can create preview settings for their bots" 
ON public.bot_preview_settings 
FOR INSERT 
WITH CHECK (EXISTS (
  SELECT 1 FROM bots WHERE bots.id = bot_preview_settings.bot_id AND bots.user_id = auth.uid()
));

CREATE POLICY "Users can update preview settings of their bots" 
ON public.bot_preview_settings 
FOR UPDATE 
USING (EXISTS (
  SELECT 1 FROM bots WHERE bots.id = bot_preview_settings.bot_id AND bots.user_id = auth.uid()
));

CREATE POLICY "Users can delete preview settings of their bots" 
ON public.bot_preview_settings 
FOR DELETE 
USING (EXISTS (
  SELECT 1 FROM bots WHERE bots.id = bot_preview_settings.bot_id AND bots.user_id = auth.uid()
));

-- Add updated_at trigger for tag_analytics_widgets
CREATE TRIGGER update_tag_analytics_widgets_updated_at
BEFORE UPDATE ON public.tag_analytics_widgets
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Add updated_at trigger for bot_preview_settings
CREATE TRIGGER update_bot_preview_settings_updated_at
BEFORE UPDATE ON public.bot_preview_settings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();