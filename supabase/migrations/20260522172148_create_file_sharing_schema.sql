/*
  # File Sharing App Schema

  ## Overview
  Sets up the full schema for the file sharing application.

  ## New Tables
  - `profiles` - Extended user profile data
    - `id` (uuid, references auth.users)
    - `email` (text)
    - `is_admin` (boolean, default false)
    - `created_at` (timestamptz)

  - `shared_files` - Uploaded files metadata
    - `id` (uuid, primary key)
    - `user_id` (uuid, references profiles)
    - `filename` (text) - original file name
    - `storage_path` (text) - path in Supabase storage
    - `file_size` (bigint) - bytes
    - `mime_type` (text)
    - `share_token` (text, unique) - used in public share URLs
    - `expires_at` (timestamptz, nullable) - optional expiry
    - `download_count` (integer)
    - `created_at` (timestamptz)

  ## Security
  - RLS enabled on both tables
  - Profiles: users can read/update their own profile
  - Shared files: owners can CRUD their own files; admin can read/delete all
  - Public: anyone can read a file by share_token (checked in app layer)

  ## Storage
  - Creates bucket `shared-files` (public bucket so signed URLs work)
*/

-- Profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  is_admin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Admins can view all profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.is_admin = true
    )
  );

-- Shared files table
CREATE TABLE IF NOT EXISTS shared_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  filename text NOT NULL,
  storage_path text NOT NULL,
  file_size bigint NOT NULL DEFAULT 0,
  mime_type text NOT NULL DEFAULT '',
  share_token text NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(16), 'hex'),
  expires_at timestamptz,
  download_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE shared_files ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own files"
  ON shared_files FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own files"
  ON shared_files FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own files"
  ON shared_files FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete own files"
  ON shared_files FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Admins can view all files"
  ON shared_files FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.is_admin = true
    )
  );

CREATE POLICY "Admins can delete any file"
  ON shared_files FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.is_admin = true
    )
  );

-- Public read by share token (anon role) - handled via service role in edge function
-- We allow anon to select by share_token for the public share page
CREATE POLICY "Public can view file by share token"
  ON shared_files FOR SELECT
  TO anon
  USING (true);

-- Auto-create profile on sign up
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, email)
  VALUES (NEW.id, NEW.email)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- Storage bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('shared-files', 'shared-files', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies
CREATE POLICY "Authenticated users can upload files"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'shared-files');

CREATE POLICY "Anyone can read files"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'shared-files');

CREATE POLICY "Users can delete own files"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'shared-files' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Admins can delete any storage file"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'shared-files' AND
    EXISTS (
      SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.is_admin = true
    )
  );
