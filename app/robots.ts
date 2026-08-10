import type { MetadataRoute } from "next";

/**
 * Nothing here is indexed yet.
 *
 * The meta robots tag in app/layout.tsx is the one that actually keeps pages
 * out of an index; this file stops well-behaved crawlers fetching them in the
 * first place. Both exist for the same reason: the tracklist, live dates and
 * booking address are placeholder, and the band's own domain should not be
 * serving invented gig listings to anyone who searches for them.
 *
 * Delete this file and the `robots` block in app/layout.tsx together, once the
 * real content is in.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", disallow: "/" }],
  };
}
