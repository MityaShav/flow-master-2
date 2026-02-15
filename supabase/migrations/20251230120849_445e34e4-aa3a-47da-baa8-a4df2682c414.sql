-- Create bot_sessions table to track conversation state
CREATE TABLE public.bot_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  bot_id UUID NOT NULL REFERENCES public.bots(id) ON DELETE CASCADE,
  telegram_user_id BIGINT NOT NULL,
  current_node_id TEXT,
  variables JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(bot_id, telegram_user_id)
);

-- Enable RLS
ALTER TABLE public.bot_sessions ENABLE ROW LEVEL SECURITY;

-- RLS policies - sessions are managed by edge functions with service role
-- Users can view sessions for their bots
CREATE POLICY "Users can view sessions of their bots"
ON public.bot_sessions
FOR SELECT
USING (EXISTS (
  SELECT 1 FROM bots
  WHERE bots.id = bot_sessions.bot_id AND bots.user_id = auth.uid()
));

-- Service role can manage all sessions (for edge functions)
CREATE POLICY "Service role can manage all sessions"
ON public.bot_sessions
FOR ALL
USING (auth.role() = 'service_role');

-- Create trigger for updated_at
CREATE TRIGGER update_bot_sessions_updated_at
BEFORE UPDATE ON public.bot_sessions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();