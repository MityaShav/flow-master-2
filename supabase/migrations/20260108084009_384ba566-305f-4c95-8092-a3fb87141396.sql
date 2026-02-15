-- Add unknown_input_handler column to bots table for global fallback handling
ALTER TABLE public.bots 
ADD COLUMN unknown_input_handler jsonb DEFAULT '{"enabled": false, "message": "I don''t understand your message. Please use the menu or type /start.", "buttons": [], "target_node_id": null}'::jsonb;