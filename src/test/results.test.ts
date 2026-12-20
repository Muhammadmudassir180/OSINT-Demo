import { describe, expect, it } from 'vitest';
import { CASE_RESULTS, caseEvidence, caseVolume, identityRows } from '../data/caseResults';
import { seedCases } from '../data/demo';
import { seedJobs } from '../data/profiles';
import { findProfile } from '../lib/osint';
import { activity, crawlResults, hasResults, itemComments } from '../lib/results';

const now = Date.UTC(2026, 11, 20, 12);
const jobs = seedJobs(now);

describe('crawl results', () => {
  const done = jobs.filter((j) => hasResults(j, findProfile(j.profileId)));

  it('exists only for completed jobs on platforms with a results design', () => {
    expect(done.map((j) => findProfile(j.profileId)!.platform).sort()).toEqual(['facebook', 'facebook', 'facebook', 'facebook', 'facebook', 'instagram', 'tiktok', 'x']);
    expect(jobs.filter((j) => j.status !== 'Completed').some((j) => hasResults(j, findProfile(j.profileId)))).toBe(false);
  });

  it('is deterministic and agrees with the job card', () => {
    for (const j of done) {
      const p = findProfile(j.profileId)!;
      const a = crawlResults(j, p)!;
      expect(a.items).toHaveLength(j.collected);
      expect(crawlResults(j, p)).toEqual(a);
      expect(a.items.every((x, i) => x.n === i + 1 && x.at <= a.crawledAt && (i === 0 || x.at <= a.items[i - 1].at))).toBe(true);
      expect(a.items.every((x) => x.collected <= x.replies && itemComments(x, a.crawledAt).length === x.collected && itemComments(x, a.crawledAt).every((c) => c.at >= x.at && c.at <= a.crawledAt))).toBe(true);
      expect(a.totals.comments).toBe(a.items.reduce((n, x) => n + x.collected, 0));
    }
  });

  it('activity buckets add up to the item count at every scale', () => {
    const j = done[0];
    const a = crawlResults(j, findProfile(j.profileId)!)!;
    for (const s of ['Hourly', 'Daily', 'Weekly', 'Monthly'] as const) {
      expect(activity(a.items, s, a.crawledAt).values.reduce((x, y) => x + y, 0)).toBe(a.items.length);
    }
  });

  it('reads group size from the search summary', () => {
    const j = jobs.find((x) => x.profileId === 'lumen-fb-group')!;
    expect(crawlResults(j, findProfile(j.profileId)!)!.members).toBe(210);
  });
});

describe('case results', () => {
  it('cover exactly the completed seed cases, with real profile and entity references', () => {
    expect(Object.keys(CASE_RESULTS).sort()).toEqual(seedCases.filter((c) => c.status === 'Completed').map((c) => c.id).sort());
    for (const r of Object.values(CASE_RESULTS)) {
      const ids = new Set(r.entities.map((e) => e.id));
      for (const e of r.entities) for (const a of e.accounts) expect(findProfile(a), a).toBeTruthy();
      for (const l of r.links) expect(ids.has(l.from) && ids.has(l.to)).toBe(true);
      for (const f of r.findings) for (const ref of f.refs) expect(ids.has(ref)).toBe(true);
    }
  });

  it('grades handle matches: identical, separator variants, then display name', () => {
    const r = CASE_RESULTS['CASE-0790'];
    const by = (id: string) => Object.fromEntries(identityRows(r.entities.find((e) => e.id === id)!).map((x) => [x.profile.username, x.confidence]));
    expect(by('ID-KV')).toEqual({ 'kara.vellin': 'High', kara_vellin: 'High', karavellin: 'High' });
    expect(by('ID-TR')).toEqual({ 'tomas.rennick': 'High', trennick: 'Medium' });
    expect(by('ID-AS')).toEqual({ 'amira.solak': 'Ruled out' });
    // 23 matched accounts, as the assessment text says.
    expect(r.entities.filter((e) => !e.excluded).flatMap((e) => e.accounts)).toHaveLength(23);
  });

  it('volume and evidence are stable and sized to the case', () => {
    const r = CASE_RESULTS['CASE-0799'];
    const v = caseVolume('CASE-0799', r);
    expect(v.labels).toHaveLength(31);
    expect(v.total).toBe(v.series.reduce((n, s) => n + s.data.reduce((a, b) => a + b, 0), 0));
    const ev = caseEvidence('CASE-0799', r);
    expect(ev).toHaveLength(13 + r.articles.length);
    expect(ev.every((e) => /^[0-9a-f]{64}$/.test(e.sha256))).toBe(true);
    expect(caseEvidence('CASE-0799', r)).toEqual(ev);
  });
});
