import "server-only";
/** Server credential only. Never fall back to anon or another project URL. */
export function privateSupabaseEndpoint(): { url: string; key: string } | null {
 const url = process.env.SCA_SUPABASE_URL;
 const key = process.env.SCA_SUPABASE_SERVICE_ROLE_KEY;
 if (!url || !key) return null;
 return { url: (url.endsWith("/") ? url.slice(0, -1) : url), key };
}
