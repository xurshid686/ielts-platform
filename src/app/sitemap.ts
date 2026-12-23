import type { MetadataRoute } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { SITE_URL } from "@/lib/site";
import { testPath } from "@/lib/tests/ref";

// Regenerate hourly; the catalogue changes when tests are uploaded, not often.
export const revalidate = 3600;

/**
 * When a test PAGE last changed, as opposed to when its test was uploaded.
 *
 * `lastmod` is a crawler's main hint about what is worth re-fetching, and it was
 * built from `created_at` alone. That is the date the paper was uploaded — so on
 * 2026-09-03, after every test page gained its passage, answer key and
 * explanations, the sitemap still told Google the pages had not been touched
 * since 2026-08-24. It was actively arguing against the re-crawl the whole
 * change depends on.
 *
 * BUMP THIS whenever the template gains or loses content that a crawler should
 * come back for — not for a styling change, and never on a schedule. A sitemap
 * that claims a fresh date every day teaches Google to stop believing the field.
 */
const PAGE_CONTENT_UPDATED_AT = new Date("2026-09-03T00:00:00Z");

/**
 * Every public URL worth indexing.
 *
 * Only `regular` track tests are listed: pre_ielts / intro material is 404 to
 * everyone outside those tracks (canAccessTrack), so listing it would publish
 * titles for pages a crawler cannot open.
 *
 * Read with the service-role client because a sitemap has no user session.
 * Only non-sensitive columns are selected.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Omit lastModified when we have no reliable edit timestamp.
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/reading`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/listening`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/premium`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/privacy`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/terms`, changeFrequency: "yearly", priority: 0.2 },
  ];

  const db = createAdminClient();
  type Row = {
    id: string;
    slug: string | null;
    skill: "reading" | "listening";
    created_at: string;
    track: string | null;
  };
  const rows: Row[] = [];
  // Use a stable cursor even when dates tie or the server caps the page size.
  // Fail regeneration on query errors instead of caching a partial catalogue.
  for (;;) {
    let query = db
      .from("tests")
      .select("id, slug, skill, created_at, track")
      .in("skill", ["reading", "listening"])
      .order("id", { ascending: true })
      .limit(500);
    if (rows.length) query = query.gt("id", rows[rows.length - 1].id);
    const { data, error } = await query;
    if (error) throw error;
    if (!data?.length) break;
    rows.push(...(data as Row[]));
  }

  const tests: MetadataRoute.Sitemap = rows
    .filter((r) => (r.track ?? "regular") === "regular")
    .map((r) => ({
      url: `${SITE_URL}${testPath(r.skill, r)}`,
      lastModified: new Date(
        Math.max(new Date(r.created_at).getTime(), PAGE_CONTENT_UPDATED_AT.getTime()),
      ),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    }));

  return [...staticRoutes, ...tests];
}
