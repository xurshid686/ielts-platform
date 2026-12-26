"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { PREMIUM_PLANS } from "@/lib/site";
import {
  Search,
  FileText,
  Layers,
  FileDown,
  ArrowRight,
  X,
  Sparkles,
  Lock,
  Crown,
  Repeat2,
  ListChecks,
  SlidersHorizontal,
  ArrowUp,
} from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { testPath } from "@/lib/tests/ref";

const NEW_WINDOW_MS = 24 * 60 * 60 * 1000; // a test stays "new" for 24 hours

/**
 * How many cards are rendered at first, and how many more arrive each time the
 * student scrolls near the end (2026-11-28: the rest loads by itself, no "Show
 * more" clicks; the owner found 17 clicks through 438 tests too many).
 *
 * The catalogue is 171 tests. Rendering every card put 506 KB of HTML on the
 * wire and made the browser hydrate 171 card subtrees before the page would
 * respond — the measured reason /reading felt slower than a static competitor
 * whose TTFB we already beat. Filtering and search still run over the FULL
 * `items` array, so nothing is hidden from a search; only the drawn list is
 * capped. A multiple of 12 keeps the 2- and 3-column grids flush.
 */
const PAGE_SIZE = 24;
/** Start loading the next step this far before the end of the list comes into view. */
const AUTOLOAD_MARGIN = "800px";
/** Where the catalogue remembers how far a student had scrolled, for the Back button. */
const PLACE_KEY = "catalogue-place";
/** A remembered place older than this is stale (a new visit, not a Back). */
const PLACE_TTL_MS = 30 * 60 * 1000;

export type BrowserItem = {
  id: string;
  /** URL segment (migration 0044); falls back to `id` when absent. */
  slug: string | null;
  title: string;
  /** Optional smaller line under the title (migration 0076), e.g. a listening test's part topics. */
  subtitle?: string | null;
  kind: "single" | "full";
  tier: "free" | "premium";
  passage: number | null;
  level: string | null;
  questionTypes: string[];
  questionCount: number | null;
  timesDone: number;
  attempts: number;
  best: number | null;
  createdAt: string;
};

// Which tier section is showing. Deliberately keyed on the test's TIER, not on
// whether the viewer can open it: a subscriber can open everything, so an
// access-based "Free" filter would show them the whole library.
// Fixed pilot set. New uploads and full tests keep their standard icon.
const readingCovers: Record<string, string> = {
  "e0a46adf-1dd5-4164-bd94-aee740a093f4": "the-history-of-londons-coffeehouses",
  "630fe60a-4580-4aba-8c53-9ab70780d2b0": "pluto-seen-up-close-for-the-first-time",
  "1eb2ef35-9828-4b15-9487-9ec5a8acbae1": "new-filter-promises-clean-water-for-millions",
  "2c505568-3d94-49f8-b8b9-75cc463c8e62": "putting-the-brakes-on-climate-change",
  "c8576d74-5154-49cb-890a-20ae52464136": "the-pesticide-free-village",
  "da2db9f9-925b-4b1e-83ca-8a54a3bd54a5": "answers-underground",
  "ecb34aa2-55ab-4d73-8561-b48f1a5203e6": "star-performers",
  "9da6d5f0-2027-4400-b470-1e85c18eaf4c": "a-new-voyage-round-the-world",
  "39d07768-c5df-47d1-82d8-9c8462c1057d": "bondi",
  "43668bc3-5030-448d-9f45-6fea497b964d": "the-horseshoe-crab",
  "b4560de7-ce91-4df7-9dea-f686d3908e5a": "a-brief-introduction-to-pepper",
  "ba1ecb79-86ae-4ebf-adcf-978a3b5bac80": "improving-patient-safety",
  "1c787334-1e2a-4aa2-bcea-6d1336b071f7": "the-2003-heatwave",
  "8f673e13-042a-4867-bcbd-0698e74f15f8": "a-most-unusual-theatre",
  "f7eab4ed-87a3-4c6d-bf62-86e00af9b4a1": "being-left-handed-in-a-right-handed-world",
  "fcd472c2-e73f-4cc7-ae30-490e5867b604": "how-should-reading-be-taught",
  "e10941e4-c4f6-4293-884e-20b2f10b2c36": "photovoltaics-on-the-rooftop",
  "34e1027c-60b7-4030-9efe-b5d032f49531": "strategies-for-helping-children-to-learn",
  "efac0a31-0ff6-4398-bb22-36835dd283f8": "the-problem-of-waste-in-the-21st-century",
  "92c54ea6-65e2-44cf-85da-56472c0aad27": "the-adaptation-of-dickens-novels-for-film",
};

type Access = "all" | "free" | "premium";

export function TestBrowser({
  items,
  skill,
  canAccessPremium,
  isAdmin = false,
  isGuest = false,
  practice = false,
  pdfIds = [],
  passTestIds = [],
  passesLeft = null,
}: {
  items: BrowserItem[];
  skill: "reading" | "listening";
  canAccessPremium: boolean;
  isAdmin?: boolean;
  /** No account: "Not attempted" means nothing to them, so the card says "Start test". */
  isGuest?: boolean;
  practice?: boolean;
  /** Tests that have a PDF AND the viewer may fetch it (Ultima). Empty for everyone else. */
  pdfIds?: string[];
  /** Premium tests this account opened with a weekly free pass (open forever). */
  passTestIds?: string[];
  /** Free passes left this week; null for guests and members (no pass UI). */
  passesLeft?: number | null;
}) {
  const passSet = useMemo(() => new Set(passTestIds), [passTestIds]);
  const hasPdf = useMemo(() => new Set(pdfIds), [pdfIds]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [qType, setQType] = useState("all");
  const [access, setAccess] = useState<Access>(() =>
    isGuest && items.some(i => i.tier !== "premium") && items.some(i => i.tier === "premium")
      ? "free" : "all"
  );
  // Captured once at mount so "new" is stable across re-renders.
  const [now] = useState(() => Date.now());
  const [visible, setVisible] = useState(PAGE_SIZE);
  // Phones only: the filter rows sit behind one button, so the first test card
  // is on screen without scrolling past three rows of chips. From `sm` up the
  // rows are always visible and this flag is ignored.
  const [filtersOpen, setFiltersOpen] = useState(false);
  const activeFilters =
    (filter !== "all" ? 1 : 0) + (qType !== "all" ? 1 : 0) + (access !== "all" ? 1 : 0);

  const isOpen = useMemo(
    () => (i: BrowserItem) => i.tier !== "premium" || canAccessPremium || passSet.has(i.id),
    [canAccessPremium, passSet],
  );

  const openCount = useMemo(() => items.filter(isOpen).length, [items, isOpen]);
  const lockedCount = items.length - openCount;

  const freeCount = useMemo(() => items.filter((i) => i.tier !== "premium").length, [items]);
  const premiumCount = items.length - freeCount;

  /**
   * Which tier leads the list. A free user must meet free material first — a
   * screen of locked cards reads as "this whole site is paid" and they leave.
   * A subscriber is paying for the premium library, so that is what they should
   * land on; free tests continue underneath.
   *
   * Note this is deliberately NOT the same as "what you can open": for a
   * subscriber everything is openable, so an openable-first sort would leave
   * their premium library buried among the free tests.
   */
  const leadingTier: "free" | "premium" = canAccessPremium ? "premium" : "free";
  const tierRank = useMemo(
    () => (i: BrowserItem) => (i.tier === leadingTier ? 0 : 1),
    [leadingTier],
  );

  // Filter tabs differ by skill: reading breaks down by passage.
  const tabDefs: { key: string; label: string; match: (i: BrowserItem) => boolean }[] =
    skill === "reading"
      ? [
          // "All formats", not "All" — the tier row above already has an "All",
          // and two stacked buttons both reading "All 121" is unreadable.
          { key: "all", label: "All formats", match: () => true },
          { key: "p1", label: "Passage 1", match: (i) => i.kind === "single" && i.passage === 1 },
          { key: "p2", label: "Passage 2", match: (i) => i.kind === "single" && i.passage === 2 },
          { key: "p3", label: "Passage 3", match: (i) => i.kind === "single" && i.passage === 3 },
          { key: "full", label: "Full tests", match: (i) => i.kind === "full" },
        ]
      : [
          { key: "all", label: "All formats", match: () => true },
          { key: "single", label: "Sections", match: (i) => i.kind === "single" },
          { key: "full", label: "Full tests", match: (i) => i.kind === "full" },
        ];

  // Question types present across the current tests (for the dropdown).
  const availableTypes = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => i.questionTypes.forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [items]);

  const activeTab = tabDefs.find((t) => t.key === filter) ?? tabDefs[0];

  const candidates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((i) => {
      if (qType !== "all" && !i.questionTypes.includes(qType)) return false;
      if (q && !i.title.toLowerCase().includes(q) && !(i.subtitle ?? "").toLowerCase().includes(q)) return false;
      if (access === "free" && i.tier === "premium") return false;
      if (access === "premium" && i.tier !== "premium") return false;
      return true;
    });

  }, [items, qType, query, access]);

  const counts = useMemo(
    () => Object.fromEntries(tabDefs.map((t) => [t.key, (practice ? candidates : items).filter(t.match).length])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, skill, practice, candidates],
  );

  const filtered = useMemo(() => {
    const matched = candidates.filter(activeTab.match);
    // Free first for a free user, premium first for a subscriber. Newest within
    // each group.
    return matched.sort((a, b) => {
      const byTier = tierRank(a) - tierRank(b);
      if (byTier !== 0) return byTier;
      return +new Date(b.createdAt) - +new Date(a.createdAt);
    });
  }, [candidates, activeTab, tierRank]);

  // Any change to the query or facets produces a different result set, so the
  // cap goes back to the first page — otherwise a search made after "Show more"
  // would keep rendering an expanded list for no reason.
  //
  // Adjusted during render rather than in an effect: React re-runs this
  // component immediately with the corrected value, so the capped list never
  // paints at the wrong length (an effect would flash the expanded list first).
  const facetKey = `${query}|${filter}|${qType}|${access}`;
  const [prevFacetKey, setPrevFacetKey] = useState(facetKey);
  if (prevFacetKey !== facetKey) {
    setPrevFacetKey(facetKey);
    setVisible(PAGE_SIZE);
  }

  const shown = useMemo(() => filtered.slice(0, visible), [filtered, visible]);
  const remaining = filtered.length - shown.length;

  // ---- The next cards load by themselves as the end of the list approaches. ----
  // The whole catalogue is already in the browser (`items`): this only draws more
  // of it, so it costs no request. The server HTML stays at PAGE_SIZE cards.
  const sentinel = useRef<HTMLDivElement>(null);
  // One step per render: a fling fires dozens of scroll events before React draws the cards.
  const stepPending = useRef(false);
  const loadStep = () => {
    if (stepPending.current) return;
    stepPending.current = true;
    setVisible((v) => v + PAGE_SIZE);
  };
  useEffect(() => {
    stepPending.current = false;
  }, [visible]);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || remaining <= 0 || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        // Near the end of the drawn cards, OR already scrolled past it: the plain list of
        // every title (TestIndexLinks) sits below the grid, so jumping to the bottom of the
        // page overshoots the sentinel. Each new observer reports at once, so this keeps
        // drawing until the end of the cards is back below the screen.
        if (entries.some((e) => e.isIntersecting || e.boundingClientRect.top < 0)) loadStep();
      },
      { rootMargin: AUTOLOAD_MARGIN },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [remaining, visible]);

  // ---- Back from a test lands where the student was, not at card 24. ----
  // Saved when a card is opened; restored once on the next mount for the same
  // skill and filters (the facets themselves start fresh, as before), then cleared.
  const placeKey = `${skill}|${facetKey}`;
  const rememberPlace = () => {
    try {
      sessionStorage.setItem(PLACE_KEY, JSON.stringify({ key: placeKey, visible, y: window.scrollY, at: Date.now() }));
    } catch {
      /* private mode: no place memory, nothing else changes */
    }
  };
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    let saved: { key?: string; visible?: number; y?: number; at?: number } | null = null;
    try {
      saved = JSON.parse(sessionStorage.getItem(PLACE_KEY) ?? "null");
      sessionStorage.removeItem(PLACE_KEY);
    } catch {
      saved = null;
    }
    if (!saved || saved.key !== placeKey || !saved.at || Date.now() - saved.at > PLACE_TTL_MS) return;
    const want = Math.max(PAGE_SIZE, Math.min(Number(saved.visible) || PAGE_SIZE, 2000));
    const y = Number(saved.y) || 0;
    // In a frame callback, after the first paint: draw the same number of cards, then scroll.
    requestAnimationFrame(() => {
      setVisible(want);
      requestAnimationFrame(() => window.scrollTo(0, y));
    });
    // Mount only: placeKey is the initial one on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- "Back to top": the filters are at the top of what is now a long page. ----
  // The same scroll listener also catches a JUMP past the end of the cards (End key, a
  // fling, dragging the scrollbar): an IntersectionObserver only reports when the sentinel
  // crosses the zone, and a jump straight over it never crosses. Once one step loads, the
  // re-created observer's first report (top < 0) carries on by itself.
  const [farDown, setFarDown] = useState(false);
  const moreLeft = useRef(remaining > 0);
  useEffect(() => {
    moreLeft.current = remaining > 0;
  }, [remaining]);
  useEffect(() => {
    const onScroll = () => {
      setFarDown(window.scrollY > window.innerHeight * 2);
      const el = sentinel.current;
      if (moreLeft.current && el && el.getBoundingClientRect().top < window.innerHeight + 800) loadStep();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const backToTop = () => {
    const smooth = window.matchMedia("(prefers-reduced-motion: no-preference)").matches;
    window.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" });
  };

  // Where the second tier group starts, so a divider can be drawn there. Only
  // meaningful in the unfiltered "All" view — once a search or facet is active,
  // splitting the results into labelled groups fragments them for no benefit.
  const showGroups = access === "all" && !query.trim() && filter === "all" && qType === "all";
  const groupBreakAt = useMemo(() => {
    if (!showGroups) return -1;
    const idx = filtered.findIndex((i) => tierRank(i) === 1);
    return idx > 0 ? idx : -1;
  }, [filtered, showGroups, tierRank]);

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">{practice ? "Test library" : `All ${skill} tests`}</h2>
          {/* Say the free count out loud. A grid of locked cards with no number
              next to it is what makes the library look entirely paid. */}
          <p className="mt-0.5 text-sm text-muted">
            <span className="font-medium text-foreground">
              {practice ? filtered.length + " of " + items.length + " tests" : openCount + " you can start now"}
            </span>
            {!practice && lockedCount > 0 && <> · {lockedCount} with Premium</>}
          </p>
        </div>
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            aria-label="Search tests by title"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title…"
            className="h-10 w-full rounded-lg border border-border bg-surface pl-9 pr-9 text-sm shadow-soft outline-none focus:border-primary/40 focus:ring-2 focus:ring-ring/30"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => setFiltersOpen((o) => !o)}
        aria-expanded={filtersOpen}
        aria-controls="test-filters"
        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-border bg-surface text-sm font-medium shadow-soft sm:hidden"
      >
        <SlidersHorizontal className="h-4 w-4" />
        {filtersOpen ? "Hide filters" : "Filters"}
        {activeFilters > 0 && (
          <span className="rounded-full bg-primary/15 px-1.5 text-xs tabular-nums text-primary">
            {activeFilters}
          </span>
        )}
      </button>

      <div id="test-filters" className={`space-y-4 sm:block ${filtersOpen ? "" : "hidden"}`}>
      {/* Tier sections — the primary control, on its own line above everything
          else. This is the question a student actually asks first: what can I
          use without paying? */}
      {premiumCount > 0 && freeCount > 0 && (
        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: "all", label: "All", count: items.length },
              { key: "free", label: "Free", count: freeCount },
              { key: "premium", label: "Premium", count: premiumCount },
            ] as const
          ).map((a) => (
            <button
              key={a.key}
              aria-pressed={access === a.key}
              onClick={() => setAccess(a.key)}
              className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ${
                access === a.key
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border bg-surface text-muted hover:bg-surface-2 hover:text-foreground"
              }`}
            >
              {a.label}
              <span
                className={`rounded-full px-1.5 text-xs tabular-nums ${
                  access === a.key ? "bg-primary/15" : "bg-surface-2"
                }`}
              >
                {a.count}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Secondary filters: format tabs + question-type dropdown */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {tabDefs.map((t) => (
            <button
              key={t.key}
              aria-pressed={filter === t.key}
              onClick={() => setFilter(t.key)}
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                filter === t.key
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border bg-surface text-muted hover:bg-surface-2 hover:text-foreground"
              }`}
            >
              {t.label}
              <span
                className={`rounded-full px-1.5 text-xs tabular-nums ${
                  filter === t.key ? "bg-primary/15" : "bg-surface-2"
                }`}
              >
                {counts[t.key] ?? 0}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {availableTypes.length > 0 && (
            <select
              aria-label="Question type"
              value={qType}
              onChange={(e) => setQType(e.target.value)}
              className="h-9 rounded-lg border border-border bg-surface px-3 text-sm shadow-soft outline-none focus:border-primary/40"
            >
              <option value="all">All question types</option>
              {availableTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        items.length === 0 ? (
          <EmptyState
            icon={<FileText />}
            title={`No ${skill} tests yet`}
            desc="New tests are added regularly — check back soon."
          />
        ) : (
          <EmptyState
            icon={<Search />}
            title="No tests match"
            desc="Try a different search term or reset the filters below."
            action={
              <button
                onClick={() => {
                  setQuery("");
                  setFilter("all");
                  setQType("all");
                  setAccess("all");
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium shadow-soft transition-colors hover:bg-surface-2"
              >
                <X className="h-4 w-4" /> Clear filters
              </button>
            }
          />
        )
      ) : (
        <div
          data-catalogue-grid
          onClickCapture={(e) => {
            if ((e.target as HTMLElement).closest("a")) rememberPlace();
          }}
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {showGroups && (
            <GroupHeading
              label={leadingTier === "free" ? "Free tests" : "Your Premium tests"}
              count={leadingTier === "free" ? freeCount : premiumCount}
            />
          )}
          {shown.map((t, idx) => {
            const cover = practice && skill === "reading" && t.kind === "single" ? readingCovers[t.id] : undefined;
            const locked = !isOpen(t);
            const isNew = now - new Date(t.createdAt).getTime() < NEW_WINDOW_MS;
            return (
              <Fragment key={t.id}>
                {idx === groupBreakAt && (
                  <GroupHeading
                    label={leadingTier === "free" ? "Premium tests" : "Free tests"}
                    count={leadingTier === "free" ? premiumCount : freeCount}
                    note={
                      leadingTier === "free"
                        ? passesLeft != null && passesLeft > 0
                          ? `${passesLeft} free this week · or all of them with Premium, from ${PREMIUM_PLANS[0].price}`
                          : `Included with Premium, from ${PREMIUM_PLANS[0].price}`
                        : undefined
                    }
                  />
                )}
              <Link href={testPath(skill, t)} className="group" data-paper={locked ? "locked" : "open"}>
                {/* A locked card keeps its real title at full contrast and is never
                    blurred (owner, 2026-11-10): the title is what sells a premium
                    passage. It gets a Premium-tinted frame and its price instead. */}
                <div
                  className={`flex h-full flex-col rounded-2xl border bg-surface p-4 shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:shadow-elevated sm:p-5 ${
                    locked
                      ? "border-premium/30 hover:border-premium/50"
                      : "border-border hover:border-primary/40"
                  }`}
                >
                  {cover && (
                    <Image data-reading-cover src={`/reading-books/${cover}.webp`} alt="" width={164} height={198} unoptimized />
                  )}
                  <div data-paper-meta className="flex items-start justify-between">
                    {!practice && <span
                      className={`relative flex h-9 w-9 items-center justify-center rounded-xl ${
                        t.kind === "full"
                          ? "bg-accent/15 text-accent"
                          : "bg-primary/10 text-primary"
                      }`}
                    >
                      {t.kind === "full" ? (
                        <Layers className="h-5 w-5" />
                      ) : (
                        <FileText className="h-5 w-5" />
                      )}
                      {locked && (
                        <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-premium text-white">
                          <Lock className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </span>}
                    {practice && !cover && (
                      <svg aria-hidden="true" width="36" height="24" viewBox="0 0 36 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                        <path d={skill === "reading" ? "M2 4h29M2 9h22M2 14h29M2 19h16" : "M2 10v4M6 7v10M10 3v18M14 8v8M18 5v14M22 1v22M26 6v12M30 9v6M34 11v2"} />
                      </svg>
                    )}
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      {isNew && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-emerald-400 to-teal-500 px-2 py-0.5 text-xs font-bold text-white shadow-sm">
                          <Sparkles className="h-3 w-3" /> NEW
                        </span>
                      )}
                      {t.tier === "premium" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-premium-gradient px-2 py-0.5 text-xs font-bold text-white shadow-sm">
                          <Crown className="h-3 w-3" /> Premium
                        </span>
                      )}
                      <Badge kind={t.kind} passage={t.passage} skill={skill} />
                      {t.questionCount != null && t.questionCount > 0 && (
                        <span
                          title={`${t.questionCount} question${t.questionCount > 1 ? "s" : ""}`}
                          className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted tabular-nums"
                        >
                          <ListChecks className="h-3 w-3" /> {t.questionCount}{practice && " questions"}
                        </span>
                      )}
                      {/* Admins see the global completion count; students see
                          their own attempt count instead. */}
                      {isAdmin
                        ? t.timesDone > 0 && (
                            <span
                              title={`Completed ${t.timesDone} time${t.timesDone > 1 ? "s" : ""} across all students`}
                              className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted tabular-nums"
                            >
                              <Repeat2 className="h-3 w-3" /> {t.timesDone}
                            </span>
                          )
                        : t.attempts > 0 && (
                            <span
                              title={`Your attempts: ${t.attempts}`}
                              className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary tabular-nums"
                            >
                              <Repeat2 className="h-3 w-3" /> {t.attempts}
                            </span>
                          )}
                      {/* `level` is deliberately not shown: it is NULL on 119 of
                          121 reading tests (only the admin upload form ever set
                          it, as free text), so the pill was noise that implied a
                          band grading the library does not actually have. */}
                    </div>
                  </div>

                  <h3 className="mt-2 font-semibold leading-snug sm:mt-3">{t.title}</h3>

                  {t.subtitle && (
                    <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-muted">{t.subtitle}</p>
                  )}

                  {t.questionTypes.length > 0 && (
                    <p className="mt-1 line-clamp-1 text-xs text-muted">
                      {t.questionTypes.join(" · ")}
                    </p>
                  )}

                  <div data-paper-action className="mt-2 flex items-center justify-between text-sm text-muted sm:mt-3">
                    <span
                      className={`tabular-nums ${
                        locked
                          ? passesLeft != null && passesLeft > 0
                            ? "font-medium text-primary"
                            : "font-medium text-premium"
                          : ""
                      }`}
                    >
                      {locked
                        ? passesLeft != null && passesLeft > 0
                          ? "Free this week"
                          : `Unlock from ${PREMIUM_PLANS[0].price}`
                        : t.attempts
                          ? t.best != null
                            ? `Best band ${t.best}`
                            : "Attempted"
                          : isGuest || practice
                            ? "Start test"
                            : "Not attempted"}
                    </span>
                    <span className="flex items-center gap-2">
                      {practice && !locked && t.attempts > 0 && <span>Retake</span>}
                      {!locked && hasPdf.has(t.id) && (
                        // The card is one big link, so this must not navigate it: stop the click,
                        // open the PDF hand-off in a new tab (it redirects into the teacher bot).
                        <button
                          type="button"
                          title="Get this test as a PDF in Telegram"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            window.open(`/api/ultima/pdf?test=${t.id}`, "_blank", "noopener");
                          }}
                          className="inline-flex h-7 items-center gap-1 rounded-lg border border-primary/30 bg-primary/10 px-2 text-xs font-semibold text-primary hover:bg-primary/15"
                        >
                          <FileDown className="h-3.5 w-3.5" /> PDF
                        </button>
                      )}
                      {locked ? (
                        <Lock className="h-4 w-4 text-premium" />
                      ) : (
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                      )}
                    </span>
                  </div>
                </div>
              </Link>
              </Fragment>
            );
          })}
        </div>
      )}

      {/* The sentinel the auto-load watches, then a quiet status line. The button is a
          fallback (no IntersectionObserver, or a keyboard user who wants more now). */}
      <div ref={sentinel} aria-hidden className="h-px" />
      {filtered.length > 0 && (
        <div className="flex flex-col items-center gap-2 pt-2 text-sm text-muted" aria-live="polite">
          {remaining > 0 ? (
            <button
              onClick={() => setVisible((v) => v + PAGE_SIZE)}
              className="inline-flex items-center gap-2 rounded-lg px-3 py-1.5 font-medium hover:bg-surface-2 hover:text-foreground"
            >
              Loading more… <span className="tabular-nums">({remaining} left)</span>
            </button>
          ) : (
            filtered.length > PAGE_SIZE && (
              <p data-catalogue-end>
                All {filtered.length} {skill} tests shown
              </p>
            )
          )}
        </div>
      )}

      {farDown && (
        <button
          onClick={backToTop}
          aria-label="Back to top"
          className="fixed bottom-5 right-5 z-30 inline-flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface text-foreground shadow-elevated transition-colors hover:bg-surface-2"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      )}
    </section>
  );
}

/**
 * A full-width label between the two tier groups. Sits inside the card grid and
 * spans every column so the boundary is unmistakable without splitting the list
 * into two separately-scrolling sections.
 */
function GroupHeading({
  label,
  count,
  note,
}: {
  label: string;
  count: number;
  note?: string;
}) {
  return (
    <div className="col-span-full flex flex-wrap items-baseline gap-x-2 gap-y-0.5 pt-2 first:pt-0">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">{label}</h3>
      <span className="rounded-full bg-surface-2 px-1.5 text-xs tabular-nums text-muted">
        {count}
      </span>
      {note && <span className="text-xs text-muted">· {note}</span>}
    </div>
  );
}

function Badge({
  kind,
  passage,
  skill,
}: {
  kind: "single" | "full";
  passage: number | null;
  skill: "reading" | "listening";
}) {
  if (kind === "full") {
    return (
      <span className="rounded-full bg-accent/15 px-2 py-0.5 text-xs font-medium text-accent">
        Full test
      </span>
    );
  }
  const label =
    skill === "reading" ? (passage ? `Passage ${passage}` : "Passage") : "Section";
  return (
    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
      {label}
    </span>
  );
}
