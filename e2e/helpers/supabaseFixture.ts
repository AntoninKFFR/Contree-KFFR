// Match the app under test, including isolated local instances on another port.
export const fixtureSupabaseOrigin = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321").replace(/\/$/, "");
