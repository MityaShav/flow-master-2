-- Create a table to store delayed messages for proper timing
CREATE TABLE public.delayed_messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  bot_id UUID NOT NULL REFERENCES public.bots(id) ON DELETE CASCADE,
  telegram_user_id BIGINT NOT NULL,
  chat_id BIGINT NOT NULL,
  node_id TEXT NOT NULL,
  flow_id UUID NOT NULL REFERENCES public.flows(id) ON DELETE CASCADE,
  execute_at TIMESTAMP WITH TIME ZONE NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.delayed_messages ENABLE ROW LEVEL SECURITY;

-- Service role can manage all delayed messages
CREATE POLICY "Service role can manage delayed messages"
ON public.delayed_messages
FOR ALL
USING (auth.role() = 'service_role');

-- Users can view delayed messages of their bots
CREATE POLICY "Users can view delayed messages of their bots"
ON public.delayed_messages
FOR SELECT
USING (EXISTS (
  SELECT 1 FROM bots WHERE bots.id = delayed_messages.bot_id AND bots.user_id = auth.uid()
));

-- Create index for efficient querying
CREATE INDEX idx_delayed_messages_execute_at ON public.delayed_messages(execute_at) WHERE status = 'pending';
CREATE INDEX idx_delayed_messages_bot_user ON public.delayed_messages(bot_id, telegram_user_id);