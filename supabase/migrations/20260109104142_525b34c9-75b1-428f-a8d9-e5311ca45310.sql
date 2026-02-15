-- Add notes field to flows for user documentation
ALTER TABLE public.flows ADD COLUMN IF NOT EXISTS notes TEXT DEFAULT '';

-- Add unknown_input_handler field to flows (moving from bot-level to flow-level)
ALTER TABLE public.flows ADD COLUMN IF NOT EXISTS unknown_input_handler JSONB DEFAULT '{"enabled": false, "message": "", "buttons": []}'::jsonb;