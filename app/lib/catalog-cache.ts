import { Cache, type CachingStrategy } from "@shopify/hydrogen";

/** What a cache-enabled storefront client accepts besides variables. */
export type CatalogCacheOptions = { cache?: CachingStrategy };

/**
 * Cache for public catalog reads: the layout, home, collection and product queries.
 * A query without `cache` is never cached, so before this every page view waited on the
 * Storefront API from Oxygen (Lighthouse on Oxygen: server response up to 2.4 s).
 *
 * Fresh for 60 seconds, then served stale while one request refreshes it in the background,
 * so a spec changed in Spec Manager shows within about a minute. Never pass this to the cart
 * or customer queries: they belong to one buyer.
 */
export const CATALOG_CACHE = Cache.short({ maxAge: 60, staleWhileRevalidate: 60 * 60 });
