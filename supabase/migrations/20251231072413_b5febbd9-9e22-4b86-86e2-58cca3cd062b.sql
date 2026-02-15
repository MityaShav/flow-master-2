-- Create storage bucket for message images
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('message-images', 'message-images', true, 5242880, ARRAY['image/jpeg', 'image/png']);

-- Create RLS policies for the message-images bucket
CREATE POLICY "Anyone can read message images"
ON storage.objects
FOR SELECT
USING (bucket_id = 'message-images');

CREATE POLICY "Authenticated users can upload message images"
ON storage.objects
FOR INSERT
WITH CHECK (bucket_id = 'message-images' AND auth.role() = 'authenticated');

CREATE POLICY "Users can delete their uploaded images"
ON storage.objects
FOR DELETE
USING (bucket_id = 'message-images' AND auth.role() = 'authenticated');