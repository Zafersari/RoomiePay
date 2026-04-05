import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://vkmscnlovfmzbxapfulv.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZrbXNjbmxvdmZtemJ4YXBmdWx2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ5MDYyMzksImV4cCI6MjA5MDQ4MjIzOX0.hvNx5CT80IClCap5QWiDQ7ijUJanVZwXW_8_8Imw9Rw';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function checkTokens() {
  const { data, error } = await supabase.from('push_tokens').select('*');
  if (error) {
    console.error('Error fetching tokens:', error.message);
  } else {
    console.log('Current push tokens in db:');
    console.log(data);
  }
}

checkTokens();
