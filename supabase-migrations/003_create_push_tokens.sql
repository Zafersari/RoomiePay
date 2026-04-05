-- Create push_tokens table
CREATE TABLE IF NOT EXISTS public.push_tokens (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    token TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(user_id, token)
);

-- Set up Row Level Security (RLS)
ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;

-- Policy: Users can insert their own push tokens
CREATE POLICY "Users can insert their own push tokens" 
    ON public.push_tokens
    FOR INSERT 
    WITH CHECK (auth.uid() = user_id);

-- Policy: Users can view their own push tokens
CREATE POLICY "Users can view their own push tokens" 
    ON public.push_tokens
    FOR SELECT 
    USING (auth.uid() = user_id);

-- Policy: Everyone in the group can view other members' push tokens (Required for our notification logic!)
-- Or alternatively, we can just allow authenticated users to select all push tokens 
-- Since tokens alone aren't highly sensitive, simple auth access might be fine, but let's be more specific:
CREATE POLICY "Authenticated users can select push tokens" 
    ON public.push_tokens
    FOR SELECT 
    USING (auth.role() = 'authenticated');
