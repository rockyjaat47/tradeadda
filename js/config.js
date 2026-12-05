// Supabase connection.
// Get these from Supabase Dashboard → Project Settings → API.
// The anon key is designed to be public (it is safe in frontend code);
// all security is enforced by the Row Level Security rules in supabase/schema.sql.
// NEVER put the service_role key here.
TA.CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: ''
};
