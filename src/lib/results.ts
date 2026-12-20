import type { CrawlJob, Platform, Profile } from '../types';

// Simulated crawl results. Everything is generated from the job ID, so a job always shows the same records.

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;

/** Small seeded random generator (mulberry32 over a string hash). */
export function rng(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
type Rand = () => number;
const int = (r: Rand, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const pick = <T,>(r: Rand, xs: readonly T[]) => xs[Math.floor(r() * xs.length)];
const pad = (n: number) => String(n).padStart(2, '0');

const COMPACT = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
export const compact = (n: number) => COMPACT.format(n);
export const dayUtc = (ts: number) => new Date(ts).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
export const timeUtc = (ts: number) => `${new Date(ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })} UTC`;

export interface PlatformSpec {
  item: string;
  reply: 'comment' | 'reply';
  replies: 'comments' | 'replies';
  types: string[];
  /** Filter chips after "All"; "Pinned" and "Most viewed" are views, the rest are item types. */
  filters: string[];
  metrics: string[];
  headline: [string, string];
}

export const SPECS: Partial<Record<Platform, PlatformSpec>> = {
  facebook: { item: 'post', reply: 'comment', replies: 'comments', types: ['Text', 'Image', 'Video'], filters: ['Text', 'Image', 'Video'], metrics: ['Reactions', 'Comments', 'Shares'], headline: ['Reactions', 'Shares'] },
  instagram: { item: 'post', reply: 'comment', replies: 'comments', types: ['Photo', 'Carousel', 'Video'], filters: ['Photo', 'Carousel', 'Video'], metrics: ['Likes', 'Comments', 'Views'], headline: ['Likes', 'Views'] },
  x: { item: 'tweet', reply: 'reply', replies: 'replies', types: ['Text', 'Image', 'Video'], filters: ['Text', 'Image', 'Video'], metrics: ['Views', 'Likes', 'Replies', 'Reposts', 'Quotes'], headline: ['Views', 'Reposts'] },
  tiktok: { item: 'video', reply: 'comment', replies: 'comments', types: ['Video'], filters: ['Pinned', 'Most viewed'], metrics: ['Views', 'Likes', 'Comments', 'Shares', 'Favorites'], headline: ['Views', 'Likes'] },
};

/** Crawl results exist for completed jobs on the platforms that have a results design. */
export const hasResults = (job: CrawlJob, profile: Profile | undefined) => job.status === 'Completed' && job.collected > 0 && !!profile && !!SPECS[profile.platform];

const ORG_POSTS: readonly (readonly [string, string, string])[] = [
  ['Container backlog update', 'Latest updates on cargo clearance and port operations.', 'DAY 4 BACKLOG'],
  ['Why freight rates increased', 'Weekly review of regional freight costs and shipping developments.', 'RATES +18%'],
  ['Weekly shipping announcement', 'Updated schedules have been released. Further details will be published next week.', 'SCHEDULE'],
  ['Community meeting recap', "Notes from this week's public meeting and the questions raised by members.", 'MEETING NOTES'],
  ['New opening hours', 'Our public office opening hours change from Monday.', 'OPENING HOURS'],
  ['Port operations update', 'Latest container operations update from the harbour terminal.', 'PORT OPERATIONS'],
  ['Partnership announcement', 'We are working with a regional partner on a new coastal route.', 'NEW ROUTE'],
  ['Safety notice', 'Reminder of the safety rules for visitors at the loading area.', 'SAFETY FIRST'],
  ['Market day photos', "Photos from Saturday's market and the vendors who joined us.", 'MARKET DAY'],
  ['Quarterly summary', 'Key figures from our public quarterly summary.', 'Q4 SUMMARY'],
];
const PERSON_POSTS: readonly (readonly [string, string, string])[] = [
  ['Weekend at the harbour', 'Spent the morning walking along the old harbour front.', 'HARBOUR WALK'],
  ['New studio project', 'Sharing a first look at a project I have been working on.', 'WORK IN PROGRESS'],
  ['Travel notes', 'Back from a short trip up the coast. More photos soon.', 'TRAVEL'],
  ['Local market find', 'Found this at the Saturday market today.', 'MARKET FIND'],
  ['Thank you all', 'Thanks to everyone who came to the event last night.', 'THANK YOU'],
  ['Reading list', 'A few articles about regional transport worth reading.', 'READING LIST'],
  ['Morning run', 'Early start, quiet streets, good weather.', 'MORNING RUN'],
  ['Event this Friday', 'Join us on Friday evening at the community hall.', 'FRIDAY EVENT'],
];
const ORG_TAGS = ['#shipping', '#freight', '#logistics', '#port', '#community', '#update', '#trade'];
const PERSON_TAGS = ['#weekend', '#travel', '#harbour', '#market', '#community', '#photography'];
const COMMENTS: readonly (readonly [string, string, string?])[] = [
  ['Any update on the shipping schedule?', 'English'],
  ['Thank you for sharing this.', 'English'],
  ['Waiting for the next update.', 'English'],
  ['¿Hay alguna novedad sobre las tarifas?', 'Spanish', 'Is there any news about the rates?'],
  ['Shukriya, bohat acha update hai.', 'Urdu (romanised)', 'Thank you, this is a very good update.'],
  ['Please publish the next report soon.', 'English'],
  ['Is this confirmed by the port authority?', 'English'],
  ['Merci pour ces informations.', 'French', 'Thank you for this information.'],
  ['Great photos!', 'English'],
  ['Where can I find the full details?', 'English'],
  ['Bu güncelleme için teşekkürler.', 'Turkish', 'Thanks for this update.'],
  ['Same issue here last week.', 'English'],
];
// Posting is heavier in the afternoon and evening (UTC).
const HOUR_WEIGHT = [2, 1, 1, 1, 1, 2, 3, 4, 6, 8, 9, 10, 9, 9, 11, 12, 14, 15, 13, 11, 9, 6, 4, 3];
const HOUR_TOTAL = HOUR_WEIGHT.reduce((a, b) => a + b, 0);
function pickHour(r: Rand) {
  let x = r() * HOUR_TOTAL;
  return HOUR_WEIGHT.findIndex((w) => (x -= w) < 0);
}

export const publicUser = (i: number) => `Public user ${String.fromCharCode(65 + (i % 26))}${i >= 26 ? Math.floor(i / 26) + 1 : ''}`;

export interface ResultItem {
  id: string;
  n: number;
  type: string;
  title: string;
  text: string;
  caption: string;
  at: number;
  hashtags: string[];
  metrics: Record<string, number | null>;
  /** Public comments or replies on the source, and how many of them the crawl collected. */
  replies: number;
  collected: number;
  duration?: string;
  media: number;
  pinned: boolean;
  lang: string;
}

export interface ResultComment {
  id: string;
  author: string;
  text: string;
  lang: string;
  translation?: string;
  at: number;
}

export interface CrawlResults {
  spec: PlatformSpec;
  crawledAt: number;
  followers: number;
  following: number;
  friends: number;
  members: number;
  totalPosts: number;
  created: number;
  privacy: 'Public' | 'Private';
  items: ResultItem[];
  totals: Record<string, number> & { comments: number };
}

/** Reads counts such as "5.6k members" from a profile's search summary, so both views agree. */
function metaCount(meta: string | undefined, word: string): number | null {
  const m = meta?.match(new RegExp(`([\\d.]+)(k?) ${word}`));
  return m ? Math.round(parseFloat(m[1]) * (m[2] ? 1000 : 1)) : null;
}

export function crawlResults(job: CrawlJob, profile: Profile): CrawlResults | null {
  const spec = SPECS[profile.platform];
  if (!spec) return null;
  const r = rng(job.id);
  const org = profile.kind !== 'person';
  const pool = org ? ORG_POSTS : PERSON_POSTS;
  const tags = org ? ORG_TAGS : PERSON_TAGS;
  const crawledAt = job.startedAt + job.duration;
  const followers = metaCount(profile.meta, 'followers') ?? (org ? int(r, 900, 60000) : int(r, 150, 6000));
  const members = metaCount(profile.meta, 'members') ?? int(r, 150, 40000);
  const friends = metaCount(profile.meta, 'friends') ?? int(r, 80, 1500);
  const audience = profile.kind === 'group' ? members : followers;
  const coverage = 0.25 + r() * 0.4;
  const count = job.collected;
  const step = (30 * DAY) / Math.max(count, 1);
  const items: Omit<ResultItem, 'n' | 'id'>[] = Array.from({ length: count }, (_, i) => {
    const day = Math.floor((crawledAt - (i + r()) * step) / DAY) * DAY;
    const at = Math.min(day + pickHour(r) * HOUR + int(r, 0, 59) * MIN, crawledAt - (i + 1) * MIN);
    const type = spec.types.length === 1 ? spec.types[0] : spec.types[Math.min(spec.types.length - 1, Math.floor(r() ** 1.3 * spec.types.length))];
    const video = type === 'Video';
    const [title, text, caption] = pick(r, pool);
    const reach = Math.max(20, Math.round((audience / 6) * (0.2 + r() * r() * 3)));
    const likes = Math.max(1, Math.round(reach * (0.02 + r() * 0.05)));
    const replies = Math.round(likes * (0.04 + r() * 0.25));
    const shares = Math.round(likes * (0.02 + r() * 0.12));
    const views = Math.round(reach * (3 + r() * 5));
    const core: Record<string, number | null> = {
      Views: profile.platform === 'instagram' && !video ? null : views,
      Likes: likes, Reactions: likes, Comments: replies, Replies: replies, Shares: shares, Reposts: shares,
      Quotes: Math.round(shares * (0.1 + r() * 0.2)), Favorites: Math.round(likes * (0.05 + r() * 0.15)),
    };
    const secs = profile.platform === 'tiktok' ? int(r, 12, 180) : int(r, 25, 600);
    const tagCount = int(r, 1, 3);
    return {
      type, title, text, caption, at, replies,
      collected: Math.min(replies, 40, Math.max(replies ? 1 : 0, Math.round(replies * coverage))),
      hashtags: [...new Set(Array.from({ length: tagCount }, () => pick(r, tags)))],
      metrics: Object.fromEntries(spec.metrics.map((m) => [m, core[m]])),
      duration: video ? `${pad(Math.floor(secs / 60))}:${pad(secs % 60)}` : undefined,
      media: type === 'Text' ? 0 : type === 'Carousel' ? int(r, 2, 6) : 1,
      pinned: false,
      lang: r() < 0.88 ? 'English' : pick(r, ['Urdu', 'Spanish', 'Turkish']),
    };
  });
  items.sort((a, b) => b.at - a.at);
  const numbered: ResultItem[] = items.map((x, i) => ({ ...x, n: i + 1, id: `${job.id}-${spec.item[0].toUpperCase()}${String(i + 1).padStart(4, '0')}` }));
  if (profile.platform === 'tiktok') for (const i of [int(r, 3, 9), int(r, 10, 20)]) if (numbered[i]) numbered[i].pinned = true;
  const totals = { comments: 0 } as CrawlResults['totals'];
  for (const it of numbered) {
    totals.comments += it.collected;
    for (const m of spec.metrics) totals[m] = (totals[m] ?? 0) + (it.metrics[m] ?? 0);
  }
  return {
    spec, crawledAt, followers, members, friends,
    following: int(r, 40, 900),
    totalPosts: count + int(r, Math.ceil(count / 2), count * 4),
    created: Date.UTC(int(r, 2012, 2021), int(r, 0, 11), int(r, 1, 28)),
    privacy: /private/i.test(profile.meta ?? '') ? 'Private' : 'Public',
    items: numbered,
    totals,
  };
}

/** Comments on an item, all published between the item and the crawl (`end`). */
export function itemComments(item: ResultItem, end: number): ResultComment[] {
  const r = rng(item.id);
  return Array.from({ length: item.collected }, (_, i) => {
    const [text, lang, translation] = pick(r, COMMENTS);
    return { id: `${item.id}-C${String(i + 1).padStart(3, '0')}`, author: publicUser(i), text, lang, translation, at: item.at + Math.floor(Math.min(end - item.at, 36 * HOUR) * r()) };
  }).sort((a, b) => b.at - a.at);
}

export type ActivityScale = 'Hourly' | 'Daily' | 'Weekly' | 'Monthly';
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Collected items per bucket, counted from the items themselves so the chart matches the list. */
export function activity(items: ResultItem[], scale: ActivityScale, end: number): { labels: string[]; values: number[] } {
  if (scale === 'Hourly') {
    const values = Array<number>(24).fill(0);
    for (const it of items) values[new Date(it.at).getUTCHours()]++;
    return { labels: values.map((_, h) => pad(h)), values };
  }
  if (scale === 'Daily') {
    const values = Array<number>(7).fill(0);
    for (const it of items) values[(new Date(it.at).getUTCDay() + 6) % 7]++;
    return { labels: WEEKDAYS, values };
  }
  if (scale === 'Weekly') {
    const values = Array<number>(5).fill(0);
    for (const it of items) values[4 - Math.min(4, Math.floor((end - it.at) / (7 * DAY)))]++;
    return { labels: values.map((_, i) => `w/c ${dayUtc(end - (5 - i) * 7 * DAY).slice(0, 6)}`), values };
  }
  const months = new Map<string, number>();
  for (const it of [...items].reverse()) {
    const k = new Date(it.at).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
    months.set(k, (months.get(k) ?? 0) + 1);
  }
  return { labels: [...months.keys()], values: [...months.values()] };
}

export function activitySummary(items: ResultItem[]) {
  const hours = activity(items, 'Hourly', 0).values;
  let peak = 0;
  for (let h = 0; h < 24; h++) if (hours[h] + hours[(h + 1) % 24] > hours[peak] + hours[(peak + 1) % 24]) peak = h;
  const days = activity(items, 'Daily', 0).values;
  return {
    peak: `${pad(peak)}:00–${pad((peak + 2) % 24)}:00`,
    perDay: Math.round((items.length / 30) * 10) / 10,
    busiestDay: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][days.indexOf(Math.max(...days))],
  };
}
