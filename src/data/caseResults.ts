import { findProfile } from '../lib/osint';
import { rng } from '../lib/results';
import type { Platform, Profile } from '../types';

// Results for the seeded completed investigations. Every entity, link and article is fictional sample data.

export type Confidence = 'Confirmed' | 'Likely' | 'Unverified' | 'Ruled out';

export interface CaseEntity {
  id: string;
  label: string;
  type: 'Person' | 'Organization' | 'Group';
  accounts: string[];
  note: string;
  /** Looked at and excluded (for example a look-alike account). */
  excluded?: boolean;
}

export interface CaseLink { from: string; to: string; label: string; confidence: Confidence; source: string }

export interface Finding { title: string; detail: string; confidence: Confidence; grade: string; refs: string[] }

export interface TimelineEvent { date: string; kind: 'Collection' | 'Finding' | 'Article' | 'Review'; title: string; detail: string }

export interface CaseResultsData {
  window: [from: string, to: string];
  question: string;
  assessment: string;
  entities: CaseEntity[];
  links: CaseLink[];
  findings: Finding[];
  timeline: TimelineEvent[];
  articles: { channel: string; headline: string; date: string }[];
  terms: [string, number][];
  gaps: string[];
  next: string[];
}

export const CASE_RESULTS: Record<string, CaseResultsData> = {
  'CASE-0799': {
    window: ['2026-11-18', '2026-12-18'],
    question: 'Which public relationships link Helio Freight Group, Dockside Logistics and Harborline Consultants, and who represents them online?',
    assessment:
      'Helio Freight Group and Dockside Logistics are likely linked in practice: both list the same warehouse address and Dockside regularly re-shares Helio posts. Mira Solen is the public face of Mira Coastal Freight, which is often co-tagged with Helio. No social media presence was found for Harborline Consultants. Its link to Helio rests on a single news mention and remains unverified.',
    entities: [
      { id: 'EN-2048', label: 'Helio Freight Group', type: 'Organization', accounts: ['helio-fb', 'helio-ig', 'helio-linkedin', 'helio-youtube', 'helio-x', 'helio-tiktok'], note: 'Regional freight operator. Main subject of the case.' },
      { id: 'EN-2051', label: 'Dockside Logistics', type: 'Organization', accounts: ['dockside-fb-page', 'dockside-x'], note: 'Warehouse services company. Shares an address with Helio.' },
      { id: 'EN-2049', label: 'Mira Solen', type: 'Person', accounts: ['mira-fb', 'mira-x', 'mira-linkedin'], note: 'Named as the founder of Mira Coastal Freight.' },
      { id: 'ORG-MCF', label: 'Mira Coastal Freight', type: 'Organization', accounts: ['mira-fb-page-2'], note: 'Small logistics company, often co-tagged with Helio.' },
      { id: 'EN-2050', label: 'Harborline Consultants', type: 'Organization', accounts: [], note: 'No accounts found on the monitored platforms.' },
      { id: 'GRP-HFD', label: 'Helio Freight Drivers', type: 'Group', accounts: ['helio-fb-group'], note: 'Private driver community that uses the Helio name.' },
    ],
    links: [
      { from: 'EN-2048', to: 'EN-2051', label: 'Same warehouse address; Dockside re-shares Helio posts', confidence: 'Likely', source: 'Directory listings and crawled posts' },
      { from: 'EN-2049', to: 'ORG-MCF', label: 'Named as founder in the page About section', confidence: 'Confirmed', source: 'Facebook page About section' },
      { from: 'ORG-MCF', to: 'EN-2048', label: 'Co-tagged in 14 route announcements', confidence: 'Likely', source: 'Crawled Facebook posts' },
      { from: 'EN-2050', to: 'EN-2048', label: 'Described as an adviser in one news article', confidence: 'Unverified', source: 'Reuters article (simulated)' },
      { from: 'GRP-HFD', to: 'EN-2048', label: 'Uses the company name; no official link', confidence: 'Unverified', source: 'Group name and description' },
    ],
    findings: [
      { title: 'Helio Freight Group and Dockside Logistics share a warehouse address', detail: 'Both list the same unit in the North Quay warehouse block in public directories. Dockside re-shared 31 Helio posts during the review period.', confidence: 'Likely', grade: 'B2', refs: ['EN-2048', 'EN-2051'] },
      { title: 'Mira Solen represents Mira Coastal Freight', detail: "The page's About section names her as founder, and her personal Facebook and LinkedIn profiles link back to the page.", confidence: 'Confirmed', grade: 'B1', refs: ['EN-2049', 'ORG-MCF'] },
      { title: 'Mira Coastal Freight is a frequent Helio partner', detail: '14 posts tag both companies, mostly route announcements between 02 and 16 Dec.', confidence: 'Likely', grade: 'B2', refs: ['ORG-MCF', 'EN-2048'] },
      { title: 'Harborline Consultants has no public social media presence', detail: 'No accounts were found on the six monitored platforms. Its only link to Helio is one news article describing it as an adviser.', confidence: 'Unverified', grade: 'C3', refs: ['EN-2050'] },
      { title: 'Helio Freight Drivers is not an official company group', detail: 'The group uses the Helio name, but no Helio account runs it or links to it.', confidence: 'Unverified', grade: 'C3', refs: ['GRP-HFD'] },
    ],
    timeline: [
      { date: '2026-11-18', kind: 'Collection', title: 'Monitoring started', detail: '13 accounts on 6 platforms, plus 2 news channels.' },
      { date: '2026-11-22', kind: 'Collection', title: 'Helio accounts crawled', detail: 'Facebook, Instagram, X and YouTube history collected.' },
      { date: '2026-11-27', kind: 'Article', title: 'Reuters names Harborline as a Helio adviser', detail: 'This is the only source linking the two (simulated article).' },
      { date: '2026-12-02', kind: 'Finding', title: 'Shared address found', detail: 'The Dockside and Helio directory listings give the same unit.' },
      { date: '2026-12-09', kind: 'Finding', title: 'Co-tagging pattern confirmed', detail: '14 posts tag both Mira Coastal Freight and Helio.' },
      { date: '2026-12-16', kind: 'Review', title: 'Peer review', detail: 'A second analyst reviewed the findings and lowered the Harborline grade.' },
      { date: '2026-12-19', kind: 'Review', title: 'Case closed', detail: 'Filed in Shipping Ownership Records.' },
    ],
    articles: [
      { channel: 'Reuters', headline: 'Regional freight firms expand coastal routes', date: '2026-11-27' },
      { channel: 'Dawn', headline: 'New warehouse block opens at North Quay', date: '2026-12-04' },
    ],
    terms: [['Helio Freight', 412], ['#freight', 240], ['#logistics', 150], ['North Quay', 128], ['coastal route', 96], ['Dockside', 88]],
    gaps: ['Company registry records for Harborline Consultants were not available.', "Dockside Logistics' private posts were outside the collection scope.", 'The address match relies on directory listings only.'],
    next: ['Request registry filings for all three companies to confirm the shared address.', 'Keep monitoring Harborline mentions in news channels.'],
  },
  'CASE-0812': {
    window: ['2026-11-20', '2026-12-17'],
    question: "Which public sources support the four headline claims in Kestrel Analytics' December port briefing?",
    assessment:
      "Two of Kestrel's four headline claims trace back to original public data. One traces to an Atlas Research Updates post that gives no source of its own, and one could not be traced at all. Kestrel also repeated Atlas wording word for word in 3 posts without credit.",
    entities: [
      { id: 'EN-KES', label: 'Kestrel Analytics', type: 'Organization', accounts: ['kestrel-fb-page', 'kestrel-x', 'kestrel-yt'], note: 'Research firm that published the briefing under review.' },
      { id: 'EN-ATL', label: 'Atlas Research', type: 'Organization', accounts: ['atlas-x', 'atlas-telegram', 'atlas-fb-page', 'atlas-fb'], note: 'Research newsletter and community. Uses one handle across platforms.' },
      { id: 'EN-CIV', label: 'Civic Discovery Network', type: 'Organization', accounts: ['civic-fb', 'civic-fb-group'], note: 'Publishes open port datasets.' },
    ],
    links: [
      { from: 'EN-KES', to: 'EN-ATL', label: 'Repeated Atlas wording in 3 posts without credit', confidence: 'Confirmed', source: 'Side-by-side text comparison' },
      { from: 'EN-KES', to: 'EN-CIV', label: 'Cites the Civic berth dataset in the briefing', confidence: 'Confirmed', source: 'Briefing footnote' },
      { from: 'EN-ATL', to: 'EN-CIV', label: 'Re-shares Civic posts weekly', confidence: 'Likely', source: 'Crawled posts' },
    ],
    findings: [
      { title: 'The "port volumes fell 30%" figure comes from an unsourced Atlas post', detail: 'The figure first appeared on X in an Atlas Research Updates post two days before the briefing. Atlas gives no underlying data.', confidence: 'Confirmed', grade: 'B2', refs: ['EN-KES', 'EN-ATL'] },
      { title: 'The berth-congestion claim is supported by the Civic dataset', detail: "Civic Discovery Network's open berth data matches Kestrel's figures within 2%.", confidence: 'Confirmed', grade: 'B1', refs: ['EN-KES', 'EN-CIV'] },
      { title: 'Kestrel repeated Atlas wording without credit', detail: 'Three Kestrel posts repeat whole sentences from Atlas posts published earlier.', confidence: 'Confirmed', grade: 'B1', refs: ['EN-KES', 'EN-ATL'] },
      { title: 'The shipping-delay estimate could not be traced', detail: 'No public source gives the 9-day delay figure. Kestrel did not reply to the request for a source.', confidence: 'Unverified', grade: 'C4', refs: ['EN-KES'] },
      { title: 'Atlas runs one handle across four accounts', detail: 'The handle "atlaswatch" is used on X, Telegram and both Facebook accounts, with matching bios and cross-links.', confidence: 'Likely', grade: 'B2', refs: ['EN-ATL'] },
    ],
    timeline: [
      { date: '2026-11-20', kind: 'Collection', title: 'Monitoring started', detail: '9 accounts and 2 news channels.' },
      { date: '2026-11-29', kind: 'Article', title: 'Kestrel briefing published', detail: 'Four headline claims recorded for checking.' },
      { date: '2026-12-03', kind: 'Finding', title: '30% figure traced to Atlas', detail: 'Earliest appearance: an Atlas post on X, 27 Nov.' },
      { date: '2026-12-05', kind: 'Article', title: 'BBC questions the port volume figures', detail: 'Independent coverage of the claim (simulated).' },
      { date: '2026-12-11', kind: 'Finding', title: 'Repeated wording found', detail: 'Text comparison matched 3 Kestrel posts to Atlas posts.' },
      { date: '2026-12-17', kind: 'Review', title: 'Case closed', detail: 'Source table delivered to the requester.' },
    ],
    articles: [
      { channel: 'BBC News', headline: 'Port volume figures questioned by analysts', date: '2026-12-05' },
      { channel: 'Al Jazeera', headline: 'Shipping delays ripple along the coast', date: '2026-12-10' },
    ],
    terms: [['port volumes', 186], ['#ports', 164], ['berth congestion', 121], ['Kestrel', 118], ['atlaswatch', 74], ['delay estimate', 41]],
    gaps: ["The full version of Kestrel's paid briefing was not accessed.", 'Atlas Telegram history before 01 Nov was not collected.'],
    next: ['Ask Kestrel again for the source of the delay estimate.', 'Watch Atlas for more figures published without a source.'],
  },
  'CASE-0790': {
    window: ['2026-11-10', '2026-12-12'],
    question: 'Which accounts on different platforms belong to the same person or organisation, and how confident is each match?',
    assessment:
      'Five identities were matched across 23 accounts. Kara Vellin, Mira Solen and Evan Rowan use the same handle on every platform once separators are ignored. Brightwater Shipping and Tomas Rennick each use a different handle on X, matched on display name and cross-links. Two look-alike accounts, Mira Solenne and Amira Solak, were ruled out as different people.',
    entities: [
      { id: 'ID-KV', label: 'Kara Vellin', type: 'Person', accounts: ['kara-fb', 'kara-ig', 'kara-x', 'kara-tiktok', 'kara-yt'], note: 'Travel creator. Same handle on all platforms.' },
      { id: 'ID-MS', label: 'Mira Solen', type: 'Person', accounts: ['mira-fb', 'mira-ig', 'mira-tiktok', 'mira-linkedin', 'mira-x', 'mira-yt'], note: 'Designer. Every bio links to the same studio website.' },
      { id: 'ID-BW', label: 'Brightwater Shipping', type: 'Organization', accounts: ['bw-fb-page', 'bw-ig', 'bw-x', 'bw-tiktok', 'bw-yt'], note: 'Shipping company. Uses a shorter handle on X.' },
      { id: 'ID-ER', label: 'Evan Rowan', type: 'Person', accounts: ['evan-fb', 'evan-ig', 'evan-x', 'evan-tiktok'], note: 'Same handle on all platforms; few posts.' },
      { id: 'ID-TR', label: 'Tomas Rennick', type: 'Person', accounts: ['tomas-fb', 'tomas-ig', 'tomas-x'], note: 'Uses a shortened handle (trennick) on X.' },
      { id: 'ID-MS2', label: 'Mira Solenne', type: 'Person', accounts: ['mira-fb-2'], note: 'Different city, account created 2019, no links to Mira Solen.', excluded: true },
      { id: 'ID-AS', label: 'Amira Solak', type: 'Person', accounts: ['mira-fb-3'], note: 'Similar name only. Mostly private profile.', excluded: true },
    ],
    links: [
      { from: 'ID-MS2', to: 'ID-MS', label: 'Similar name; different city and no cross-links', confidence: 'Ruled out', source: 'Profile comparison' },
      { from: 'ID-AS', to: 'ID-MS', label: 'Name overlap only', confidence: 'Ruled out', source: 'Profile comparison' },
      { from: 'ID-KV', to: 'ID-MS', label: 'Mutual follows; tagged together in 6 posts', confidence: 'Likely', source: 'Crawled posts' },
      { from: 'ID-TR', to: 'ID-BW', label: 'Lists Brightwater as employer', confidence: 'Likely', source: 'Facebook profile' },
    ],
    findings: [
      { title: 'Kara Vellin: 5 accounts, one identity', detail: 'Same handle with "." "_" or no separator, the same profile photo hash and the same bio link.', confidence: 'Confirmed', grade: 'B1', refs: ['ID-KV'] },
      { title: 'Mira Solen: 6 accounts, one identity', detail: 'Every bio links to the same studio website. LinkedIn confirms the name and city.', confidence: 'Confirmed', grade: 'B1', refs: ['ID-MS'] },
      { title: 'Brightwater Shipping uses a shorter handle on X', detail: '"brightwatership" on X matches on display name, logo and a link from the Facebook page.', confidence: 'Likely', grade: 'B2', refs: ['ID-BW'] },
      { title: 'Tomas Rennick: X account matched on name and cross-link', detail: 'The handle "trennick" differs, but the Instagram bio links to it.', confidence: 'Likely', grade: 'B2', refs: ['ID-TR'] },
      { title: 'Two look-alike accounts ruled out', detail: 'Mira Solenne and Amira Solak share part of the name only. Location, creation date and contacts all differ.', confidence: 'Ruled out', grade: 'B2', refs: ['ID-MS2', 'ID-AS'] },
    ],
    timeline: [
      { date: '2026-11-10', kind: 'Collection', title: 'Username searches run', detail: '5 seed names searched on 6 platforms.' },
      { date: '2026-11-14', kind: 'Collection', title: 'Candidate accounts crawled', detail: '25 candidate accounts profiled.' },
      { date: '2026-11-21', kind: 'Finding', title: 'Handle clusters formed', detail: 'Handles grouped by spelling once separators were ignored.' },
      { date: '2026-11-28', kind: 'Finding', title: 'Look-alikes ruled out', detail: 'Two Mira look-alikes excluded after profile comparison.' },
      { date: '2026-12-12', kind: 'Review', title: 'Case closed', detail: 'Identity table delivered.' },
    ],
    articles: [],
    terms: [['kara.vellin', 132], ['mira.solen', 128], ['brightwater', 97], ['evan.rowan', 54], ['trennick', 22]],
    gaps: ['LinkedIn data is limited to public headline fields.', 'Private Facebook profiles could not be compared beyond name and photo.'],
    next: ['Re-check the Tomas Rennick match if the X handle changes.', 'Run the same correlation on YouTube channel descriptions.'],
  },
};

/** Handles compared without separators and case: kara.vellin = kara_vellin = karavellin. */
export const normHandle = (u: string) => u.toLowerCase().replace(/[._-]/g, '');

export interface IdentityRow { profile: Profile; basis: string; confidence: 'High' | 'Medium' | 'Low' | 'Ruled out' }

/** How strongly each account of an entity matches the entity's main handle. */
export function identityRows(e: CaseEntity): IdentityRow[] {
  const profiles = e.accounts.map(findProfile).filter((p): p is Profile => !!p);
  const tally = new Map<string, number>();
  for (const p of profiles) tally.set(p.username, (tally.get(p.username) ?? 0) + 1);
  const main = [...tally].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
  return profiles.map((profile) => {
    if (e.excluded) return { profile, basis: 'Look-alike; profile details differ', confidence: 'Ruled out' };
    if (profile.username === main) return { profile, basis: 'Identical handle', confidence: 'High' };
    if (normHandle(profile.username) === normHandle(main)) return { profile, basis: 'Same handle, different separator', confidence: 'High' };
    if (profile.name.split(' ')[0] === e.label.split(' ')[0]) return { profile, basis: 'Display name match and cross-link', confidence: 'Medium' };
    return { profile, basis: 'Analyst assessment', confidence: 'Low' };
  });
}

const DAY = 86400000;
const dayTs = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

/** Collected items per day and platform over the case window. */
export function caseVolume(caseId: string, r: CaseResultsData) {
  const rand = rng(`${caseId}:volume`);
  const platforms = [...new Set(r.entities.filter((e) => !e.excluded).flatMap((e) => e.accounts.map((a) => findProfile(a)?.platform)).filter((p): p is Platform => !!p))];
  const start = dayTs(r.window[0]);
  const days = Math.round((dayTs(r.window[1]) - start) / DAY) + 1;
  const spikes = new Set(r.timeline.filter((t) => t.kind !== 'Review').map((t) => Math.round((dayTs(t.date) - start) / DAY)));
  const base = Object.fromEntries(platforms.map((p) => [p, 4 + Math.floor(rand() * 18)]));
  const labels = Array.from({ length: days }, (_, i) => new Date(start + i * DAY).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' }));
  const series = platforms.map((p) => ({
    platform: p,
    data: labels.map((_, i) => Math.round(base[p] * (0.55 + rand() * 0.7) * (spikes.has(i) ? 2.4 : 1) * (i % 7 >= 5 ? 0.7 : 1))),
  }));
  return { labels, series, total: series.reduce((a, s) => a + s.data.reduce((x, y) => x + y, 0), 0) };
}

export interface EvidenceItem { id: string; kind: string; source: string; platform?: Platform; url?: string; captured: number; sha256: string }

/** Evidence register: a profile snapshot per account, plus captured articles. Hashes are simulated. */
export function caseEvidence(caseId: string, r: CaseResultsData): EvidenceItem[] {
  const rand = rng(`${caseId}:evidence`);
  const hex = () => Array.from({ length: 64 }, () => '0123456789abcdef'[Math.floor(rand() * 16)]).join('');
  const start = dayTs(r.window[0]);
  const span = dayTs(r.window[1]) - start;
  const rows: Omit<EvidenceItem, 'id'>[] = [
    ...r.entities.flatMap((e) => e.accounts.map(findProfile).filter((p): p is Profile => !!p).map((p) => ({
      kind: 'Profile snapshot', source: `@${p.username}`, platform: p.platform, url: p.url, captured: start + Math.floor(rand() * span), sha256: hex(),
    }))),
    ...r.articles.map((a) => ({ kind: 'Article capture', source: `${a.channel}: ${a.headline}`, captured: dayTs(a.date) + Math.floor(rand() * DAY), sha256: hex() })),
  ];
  return rows.sort((a, b) => a.captured - b.captured).map((x, i) => ({ ...x, id: `EV-${caseId.slice(5)}-${String(i + 1).padStart(3, '0')}` }));
}
