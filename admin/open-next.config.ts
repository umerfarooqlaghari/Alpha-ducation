import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// shortcut: read-only cache of prerendered pages, switch to R2 when a page needs revalidation or "use cache"
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
});
