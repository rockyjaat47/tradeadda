// Supabase connection.
// Get these from Supabase Dashboard → Project Settings → API.
// The anon key is designed to be public (it is safe in frontend code);
// all security is enforced by the Row Level Security rules in supabase/schema.sql.
// NEVER put the service_role key here.
TA.CONFIG = {
  SUPABASE_URL: 'https://emizbftuhizuisaupcmq.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVtaXpiZnR1aGl6dWlzYXVwY21xIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0ODY2OTQsImV4cCI6MjExMjA2MjY5NH0.Gq-pSlArIylZ6r0SRs2iTVkrxoMAVETXkU5ICdvMbBg'
};
