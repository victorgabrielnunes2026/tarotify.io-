import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// No R2, D1, KV, Durable Objects or Images subscriptions are required.
// Business data always comes from Supabase; authenticated responses are not cached.
export default defineCloudflareConfig();
