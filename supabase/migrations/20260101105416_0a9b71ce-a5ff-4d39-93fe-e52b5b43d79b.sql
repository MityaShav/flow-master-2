-- Add new columns for campaigns
ALTER TABLE public.campaigns 
ADD COLUMN IF NOT EXISTS segmentation jsonb DEFAULT '{"logic": "and", "conditions": []}'::jsonb,
ADD COLUMN IF NOT EXISTS disable_link_preview boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS media_url text,
ADD COLUMN IF NOT EXISTS media_type text;

-- Create campaign_media storage bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('campaign-media', 'campaign-media', true)
ON CONFLICT (id) DO NOTHING;

-- Create storage policies for campaign media
CREATE POLICY "Campaign media are publicly accessible"
ON storage.objects FOR SELECT
USING (bucket_id = 'campaign-media');

CREATE POLICY "Authenticated users can upload campaign media"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'campaign-media' AND auth.role() = 'authenticated');

CREATE POLICY "Users can delete their campaign media"
ON storage.objects FOR DELETE
USING (bucket_id = 'campaign-media' AND auth.role() = 'authenticated');