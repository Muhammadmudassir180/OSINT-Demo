import { useMemo, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams, Link as RouterLink } from 'react-router-dom';
import {
  Box, Button, Card, Chip, Grid, LinearProgress, Link, Stack, Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs, Tooltip, Typography, useTheme,
} from '@mui/material';
import { ChevronLeft, Download, InfoOutlined, Insights, ManageSearch, OpenInNew, ShieldOutlined } from '@mui/icons-material';
import { BarChart } from '@mui/x-charts/BarChart';
import { PlatformLogo } from '../components/brand';
import { caseTone } from '../components/CaseCard';
import { KV, Panel } from '../components/results';
import { EmptyState, Mono, PageHeader, PriorityTag, Reveal, StatCard, StatusTag } from '../components/ui';
import { CASE_RESULTS, caseEvidence, caseVolume, identityRows, type CaseEntity, type CaseResultsData, type Confidence, type IdentityRow } from '../data/caseResults';
import { csvDownload, findProfile, fmt, platformName } from '../lib/osint';
import { dayUtc, hasResults, timeUtc } from '../lib/results';
import { useAppDispatch, useAppState } from '../state/AppContext';
import type { Case, Platform, Tone } from '../types';

const CONF_TONE: Record<Confidence | IdentityRow['confidence'], Tone> = { Confirmed: 'green', High: 'green', Likely: 'blue', Medium: 'blue', Unverified: 'default', Low: 'default', 'Ruled out': 'red' };
const RELIABILITY: Record<string, string> = { A: 'Completely reliable', B: 'Usually reliable', C: 'Fairly reliable', D: 'Not usually reliable', E: 'Unreliable', F: 'Reliability cannot be judged' };
const CREDIBILITY: Record<string, string> = { 1: 'Confirmed by other sources', 2: 'Probably true', 3: 'Possibly true', 4: 'Doubtful', 5: 'Improbable', 6: 'Truth cannot be judged' };
const PLATFORM_COLOR: Record<Platform, string> = { facebook: '#237DE6', instagram: '#D34487', x: '#97A1AF', tiktok: '#4CDEE3', youtube: '#F04352', linkedin: '#8E7CC3', telegram: '#36A4DF' };
const fmtDate = (iso: string) => dayUtc(Date.parse(`${iso}T00:00:00Z`));

/** Path to a profile's completed crawl results, when the archive has one. */
function useCrawlPath() {
  const { social } = useAppState();
  return (profileId: string) => {
    const p = findProfile(profileId);
    const job = social.archive.find((j) => j.profileId === profileId && hasResults(j, p));
    return job && p ? `/archive/${p.platform}/${job.id}` : null;
  };
}

export default function CaseResults() {
  const { caseId = '' } = useParams();
  const { cases } = useAppState();
  const dispatch = useAppDispatch();
  const index = cases.findIndex((c) => c.id === caseId);
  if (index < 0) return <Navigate to="/hub" replace />;
  const c = cases[index];
  const r = c.status === 'Completed' ? CASE_RESULTS[c.id] : undefined;
  const info = <Button startIcon={<InfoOutlined />} onClick={() => dispatch({ type: 'openModal', modal: { type: 'caseview', index } })}>Case information</Button>;
  if (!r) {
    return (
      <Stack spacing={3}>
        <PageHeader crumb={<HubLink />} title={c.title} description={<><Mono>{c.id}</Mono> · {c.status}</>} actions={info} />
        <Card>
          <EmptyState icon={<Insights />} title={c.status === 'Completed' ? 'No results recorded for this case' : 'Results appear when the case is completed'}>
            {c.status === 'Completed' ? 'This case was closed without a results record.' : `This investigation is ${c.status.toLowerCase()} at ${c.progress}% review progress.`}
          </EmptyState>
        </Card>
      </Stack>
    );
  }
  return <Results c={c} r={r} info={info} />;
}

function HubLink() {
  return <Link component={RouterLink} to="/hub" underline="hover" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, fontSize: 14 }}><ChevronLeft fontSize="small" /> Intelligence Hub</Link>;
}

function Results({ c, r, info }: { c: Case; r: CaseResultsData; info: ReactNode }) {
  const dispatch = useAppDispatch();
  const { folders } = useAppState();
  const [tab, setTab] = useState(0);
  const [focus, setFocus] = useState(r.entities[0].id);
  const volume = useMemo(() => caseVolume(c.id, r), [c.id, r]);
  const evidence = useMemo(() => caseEvidence(c.id, r), [c.id, r]);
  const active = r.entities.filter((e) => !e.excluded);
  const accounts = active.reduce((n, e) => n + e.accounts.length, 0);
  const showEntity = (id: string) => { setFocus(id); setTab(1); };
  const exportEvidence = () => {
    csvDownload(`demo_${c.id}_evidence.csv`, [
      ['Evidence ID', 'Type', 'Source', 'Platform', 'Captured (UTC)', 'SHA-256 (simulated)', 'Link'],
      ...evidence.map((e) => [e.id, e.kind, e.source, e.platform ? platformName(e.platform) : '', new Date(e.captured).toISOString(), e.sha256, e.url ?? '']),
    ]);
    dispatch({ type: 'toast', text: `Exported ${evidence.length} simulated evidence records (CSV).` });
  };
  return (
    <Stack spacing={3}>
      <PageHeader
        crumb={<HubLink />}
        title={c.title}
        description={
          <Stack component="span" direction="row" spacing={1.25} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <Mono>{c.id}</Mono>
            <StatusTag label={c.status} tone={caseTone(c.status)} />
            <PriorityTag level={c.severity} />
            <span>{fmtDate(r.window[0])} – {fmtDate(r.window[1])} · {c.owner}</span>
          </Stack>
        }
        actions={<>{info}<Button variant="contained" startIcon={<Download />} onClick={exportEvidence}>Export evidence</Button></>}
      />
      <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Tabs value={tab} onChange={(_, v: number) => setTab(v)} variant="scrollable" allowScrollButtonsMobile aria-label="Investigation result views">
          {['Overview', 'Link analysis', 'Identity resolution', 'Evidence log'].map((t, i) => <Tab key={t} label={t} id={`case-tab-${i}`} aria-controls={`case-panel-${i}`} />)}
        </Tabs>
      </Box>
      <Box role="tabpanel" id={`case-panel-${tab}`} aria-labelledby={`case-tab-${tab}`}>
        {tab === 0 && (
          <Stack spacing={2}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 8 }}>
                <Panel title="Assessment">
                  <Typography variant="overline" color="text.secondary" component="div">Intelligence question</Typography>
                  <Typography variant="body1" sx={{ mb: 1.5 }}>{r.question}</Typography>
                  <Typography variant="overline" color="text.secondary" component="div">Bottom line</Typography>
                  <Typography variant="body1">{r.assessment}</Typography>
                </Panel>
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <Panel title="Case at a glance">
                  <KV rows={[
                    ['Collection window', `${fmtDate(r.window[0])} – ${fmtDate(r.window[1])}`],
                    ['Owner', c.owner],
                    ['Folder', folders.find((f) => f.id === c.folderId)?.name ?? 'Not filed'],
                    ['Findings', (['Confirmed', 'Likely', 'Unverified', 'Ruled out'] as const).map((k) => [k, r.findings.filter((f) => f.confidence === k).length] as const).filter(([, n]) => n).map(([k, n]) => `${n} ${k.toLowerCase()}`).join(' · ')],
                    ['Platforms', `${volume.series.length} monitored`],
                  ]} />
                </Panel>
              </Grid>
            </Grid>
            <Grid container spacing={2}>
              <Grid size={{ xs: 6, md: 3 }}><StatCard label="Entities" value={active.length} note={`${r.entities.length - active.length} ruled out`} tone="blue" /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><StatCard label="Linked accounts" value={accounts} note={`Across ${volume.series.length} platforms`} order={1} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><StatCard label="Collected items" value={volume.total} note="Posts, comments and articles" order={2} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><StatCard label="Evidence items" value={evidence.length} note="Hashed at capture" tone="green" order={3} /></Grid>
            </Grid>
            <Findings r={r} onEntity={showEntity} />
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 8 }}><VolumeChart volume={volume} /></Grid>
              <Grid size={{ xs: 12, md: 4 }}><PlatformSplit volume={volume} /></Grid>
            </Grid>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 7 }}><Timeline r={r} /></Grid>
              <Grid size={{ xs: 12, md: 5 }}>
                <Stack spacing={2}>
                  <Terms terms={r.terms} />
                  {r.articles.length > 0 && (
                    <Panel title="News coverage" note="Articles captured from monitored channels">
                      <Stack spacing={1.25}>
                        {r.articles.map((a) => (
                          <Box key={a.headline}>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>{a.headline}</Typography>
                            <Typography variant="caption" color="text.secondary">{a.channel} · {fmtDate(a.date)} · simulated</Typography>
                          </Box>
                        ))}
                      </Stack>
                    </Panel>
                  )}
                  <Panel title="Gaps & next steps">
                    <Typography variant="overline" color="text.secondary" component="div">Intelligence gaps</Typography>
                    <Box component="ul" sx={{ m: 0, mb: 1.5, pl: 2.5, '& li': { fontSize: 13, mb: 0.5 } }}>{r.gaps.map((g) => <li key={g}>{g}</li>)}</Box>
                    <Typography variant="overline" color="text.secondary" component="div">Recommended next steps</Typography>
                    <Box component="ul" sx={{ m: 0, pl: 2.5, '& li': { fontSize: 13, mb: 0.5 } }}>{r.next.map((g) => <li key={g}>{g}</li>)}</Box>
                  </Panel>
                </Stack>
              </Grid>
            </Grid>
          </Stack>
        )}
        {tab === 1 && <LinkAnalysis r={r} focus={focus} setFocus={setFocus} />}
        {tab === 2 && <Identities r={r} />}
        {tab === 3 && <Evidence rows={evidence} onExport={exportEvidence} />}
      </Box>
      <Stack direction="row" spacing={1} sx={{ color: 'text.secondary', alignItems: 'flex-start' }}>
        <ShieldOutlined fontSize="small" sx={{ mt: '1px' }} />
        <Typography variant="body2">Investigation results are simulated. Every entity, account, article and evidence hash is fictional sample data.</Typography>
      </Stack>
    </Stack>
  );
}

/* ---------- Overview parts ---------- */

function Grade({ grade }: { grade: string }) {
  const text = `Source ${grade[0]}: ${RELIABILITY[grade[0]]}. Information ${grade[1]}: ${CREDIBILITY[grade[1]]}.`;
  return (
    <Tooltip title={text}>
      <Chip size="small" variant="outlined" label={<Mono>{grade}</Mono>} aria-label={`Admiralty grade ${grade}. ${text}`} />
    </Tooltip>
  );
}

function Findings({ r, onEntity }: { r: CaseResultsData; onEntity: (id: string) => void }) {
  const label = (id: string) => r.entities.find((e) => e.id === id)?.label ?? id;
  return (
    <Panel title="Key findings" note="Confidence in each judgement, with an Admiralty grade for source reliability and information credibility">
      <Stack>
        {r.findings.map((f, i) => (
          <Reveal key={f.title} order={i}>
            <Stack direction="row" spacing={2} sx={{ py: 1.75, borderTop: i ? 1 : 0, borderColor: 'divider' }}>
              <Mono sx={{ color: 'text.secondary', pt: '2px', minWidth: 22 }}>{String(i + 1).padStart(2, '0')}</Mono>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                  <Typography variant="body1" sx={{ fontWeight: 600, mr: 0.5 }}>{f.title}</Typography>
                  <StatusTag label={f.confidence} tone={CONF_TONE[f.confidence]} />
                  <Grade grade={f.grade} />
                </Stack>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{f.detail}</Typography>
                <Stack direction="row" spacing={0.75} useFlexGap sx={{ mt: 1, flexWrap: 'wrap' }}>
                  {f.refs.map((id) => <Chip key={id} size="small" label={label(id)} onClick={() => onEntity(id)} aria-label={`Show ${label(id)} in link analysis`} />)}
                </Stack>
              </Box>
            </Stack>
          </Reveal>
        ))}
      </Stack>
    </Panel>
  );
}

function VolumeChart({ volume }: { volume: ReturnType<typeof caseVolume> }) {
  const t = useTheme().palette.tokens;
  return (
    <Panel title="Collection volume" note="Items collected per day, by platform">
      <Box sx={{ height: 260 }}>
        <BarChart
          height={260}
          margin={{ left: 4, right: 8, top: 8, bottom: 4 }}
          xAxis={[{ scaleType: 'band', data: volume.labels, tickInterval: (_v: string, i: number) => i % 5 === 0, tickLabelStyle: { fontSize: 11, fill: t.soft } }]}
          yAxis={[{ tickLabelStyle: { fontSize: 11, fill: t.soft }, width: 36 }]}
          grid={{ horizontal: true }}
          series={volume.series.map((s) => ({ data: s.data, label: platformName(s.platform), stack: 'all', color: PLATFORM_COLOR[s.platform] }))}
          slotProps={{ legend: { sx: { fontSize: 12 } } }}
          sx={{ '& .MuiChartsGrid-line': { stroke: t.stroke }, '& .MuiChartsAxis-line, & .MuiChartsAxis-tick': { stroke: t.stroke } }}
        />
      </Box>
    </Panel>
  );
}

function PlatformSplit({ volume }: { volume: ReturnType<typeof caseVolume> }) {
  const rows = volume.series.map((s) => [s.platform, s.data.reduce((a, b) => a + b, 0)] as const).sort((a, b) => b[1] - a[1]);
  return (
    <Panel title="Sources by platform" note={`${fmt(volume.total)} items in total`}>
      <Stack spacing={1.5}>
        {rows.map(([p, n]) => (
          <Box key={p}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 0.5 }}>
              <PlatformLogo platform={p} size={16} />
              <Typography variant="body2" sx={{ flex: 1 }}>{platformName(p)}</Typography>
              <Mono sx={{ fontSize: 12 }}>{fmt(n)} · {Math.round((n / volume.total) * 100)}%</Mono>
            </Stack>
            <LinearProgress variant="determinate" value={(n / rows[0][1]) * 100} aria-label={`${platformName(p)}: ${fmt(n)} items`} sx={{ '& .MuiLinearProgress-bar': { bgcolor: PLATFORM_COLOR[p] } }} />
          </Box>
        ))}
      </Stack>
    </Panel>
  );
}

function Terms({ terms }: { terms: [string, number][] }) {
  const max = Math.max(...terms.map(([, n]) => n));
  return (
    <Panel title="Top terms" note="Most frequent names, hashtags and phrases in collected items">
      <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap' }}>
        {terms.map(([k, n]) => (
          <Box key={k} component="span" sx={{ display: 'inline-flex', alignItems: 'baseline', gap: 0.75, px: 1.25, py: 0.5, borderRadius: 1, border: 1, borderColor: 'divider', bgcolor: 'tokens.surface2', fontSize: 12 + Math.round((n / max) * 5) }}>
            {k}<Mono sx={{ fontSize: 11, color: 'text.secondary' }}>{fmt(n)}</Mono>
          </Box>
        ))}
      </Stack>
    </Panel>
  );
}

const KIND_TONE: Record<string, Tone> = { Collection: 'blue', Finding: 'green', Article: 'amber', Review: 'default' };

function Timeline({ r }: { r: CaseResultsData }) {
  const tokens = useTheme().palette.tokens;
  const color = { blue: tokens.link, green: tokens.green, amber: tokens.amber, red: tokens.red, default: tokens.soft };
  return (
    <Panel title="Investigation timeline" note="Collection, findings, coverage and review">
      <Box component="ol" sx={{ m: 0, p: 0, listStyle: 'none' }}>
        {r.timeline.map((e, i) => (
          <Stack component="li" key={e.title} direction="row" spacing={2} sx={{ position: 'relative', pb: i < r.timeline.length - 1 ? 2 : 0 }}>
            <Mono sx={{ width: 92, flexShrink: 0, fontSize: 12, color: 'text.secondary', pt: '1px' }}>{fmtDate(e.date)}</Mono>
            <Box sx={{ position: 'relative', width: 10, flexShrink: 0 }}>
              <Box sx={{ width: 10, height: 10, mt: '4px', borderRadius: '50%', bgcolor: color[KIND_TONE[e.kind]] }} />
              {i < r.timeline.length - 1 && <Box sx={{ position: 'absolute', left: 4, top: 18, bottom: -14, width: 2, bgcolor: 'divider' }} />}
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>{e.title} <Typography component="span" variant="caption" color="text.secondary">· {e.kind}</Typography></Typography>
              <Typography variant="body2" color="text.secondary">{e.detail}</Typography>
            </Box>
          </Stack>
        ))}
      </Box>
    </Panel>
  );
}

/* ---------- Link analysis ---------- */

const W = 800, H = 580, CX = 400, CY = 290;

function layout(r: CaseResultsData) {
  const n = r.entities.length;
  const r1 = n <= 3 ? 135 : 175;
  const ents = r.entities.map((e, i) => {
    const a = (2 * Math.PI * i) / n - Math.PI / 2;
    return { e, x: CX + r1 * Math.cos(a), y: CY + r1 * Math.sin(a), a };
  });
  // Accounts fan out away from the centre, kept to a ±0.7 rad arc so neighbouring fans don't touch.
  const accts = ents.flatMap(({ e, x, y, a }) => {
    const m = e.accounts.length;
    const step = m > 1 ? Math.min(0.55, 1.4 / (m - 1)) : 0;
    return e.accounts.map((id, j) => {
      const phi = a + (j - (m - 1) / 2) * step;
      return { id, entity: e.id, x: x + 90 * Math.cos(phi), y: y + 90 * Math.sin(phi) };
    });
  });
  return { ents, accts };
}

const initials = (s: string) => s.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();

function LinkAnalysis({ r, focus, setFocus }: { r: CaseResultsData; focus: string; setFocus: (id: string) => void }) {
  const { tokens: t, background, text } = useTheme().palette;
  const bg = background.paper;
  const { ents, accts } = useMemo(() => layout(r), [r]);
  const pos = new Map<string, { x: number; y: number }>([...ents.map((n) => [n.e.id, n] as const), ...accts.map((n) => [n.id, n] as const)]);
  const focusEntity = r.entities.find((e) => e.id === focus) ?? r.entities.find((e) => e.accounts.includes(focus));
  const related = new Set<string>([focus]);
  if (focusEntity) {
    related.add(focusEntity.id);
    focusEntity.accounts.forEach((a) => related.add(a));
    for (const l of r.links) if (l.from === focusEntity.id || l.to === focusEntity.id) related.add(l.from).add(l.to);
  }
  const lineColor = (c: Confidence) => ({ Confirmed: t.green, Likely: t.link, Unverified: t.soft, 'Ruled out': t.red })[c];
  const keys = (id: string) => (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setFocus(id); } };
  return (
    <Grid container spacing={2}>
      <Grid size={{ xs: 12, lg: 8 }}>
        <Panel title="Entity link chart" note="Select an entity or account to see its connections" pad={false}>
          <Box sx={{ px: 1, overflowX: 'auto', '& g[role=button]': { outline: 'none' }, '& g[role=button]:focus-visible circle': { stroke: t.link, strokeWidth: 4 } }}>
            <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ minWidth: 560, display: 'block' }} role="group" aria-label="Entity link chart">
              {accts.map((a) => {
                const e = pos.get(a.entity)!;
                return <line key={`l-${a.id}`} x1={e.x} y1={e.y} x2={a.x} y2={a.y} stroke={t.stroke} strokeWidth={1.5} opacity={related.has(a.id) ? 1 : 0.35} />;
              })}
              {r.links.map((l) => {
                const a = pos.get(l.from)!, b = pos.get(l.to)!;
                const on = related.has(l.from) && related.has(l.to);
                return (
                  <g key={`${l.from}-${l.to}`} opacity={on ? 1 : 0.3}>
                    <title>{`${l.label} (${l.confidence})`}</title>
                    <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={lineColor(l.confidence)} strokeWidth={on ? 2.5 : 1.5} strokeDasharray={l.confidence === 'Unverified' || l.confidence === 'Ruled out' ? '6 5' : undefined} />
                  </g>
                );
              })}
              {accts.map((a) => {
                const p = findProfile(a.id);
                if (!p) return null;
                const on = focus === a.id;
                return (
                  <g key={a.id} role="button" tabIndex={0} aria-label={`${platformName(p.platform)} account @${p.username}`} aria-pressed={on} onClick={() => setFocus(a.id)} onKeyDown={keys(a.id)} style={{ cursor: 'pointer' }} opacity={related.has(a.id) ? 1 : 0.4}>
                    <circle cx={a.x} cy={a.y} r={15} fill={t.surface2} stroke={on ? t.link : t.stroke} strokeWidth={on ? 2.5 : 1.5} />
                    <foreignObject x={a.x - 8} y={a.y - 8} width={16} height={16} style={{ pointerEvents: 'none' }}><PlatformLogo platform={p.platform} size={16} /></foreignObject>
                  </g>
                );
              })}
              {ents.map(({ e, x, y }) => {
                const on = focusEntity?.id === e.id;
                return (
                  <g key={e.id} role="button" tabIndex={0} aria-label={`${e.type} ${e.label}${e.excluded ? ', ruled out' : ''}`} aria-pressed={on} onClick={() => setFocus(e.id)} onKeyDown={keys(e.id)} style={{ cursor: 'pointer' }} opacity={related.has(e.id) ? 1 : 0.4}>
                    <circle cx={x} cy={y} r={on ? 27 : 24} fill={t.surface3} stroke={e.excluded ? t.red : on ? t.link : t.data} strokeWidth={on ? 3 : 2} strokeDasharray={e.excluded ? '4 3' : undefined} />
                    <text x={x} y={y + 5} textAnchor="middle" fontSize={14} fontWeight={600} fill={text.primary}>{initials(e.label)}</text>
                    <text x={x} y={y + 42} textAnchor="middle" fontSize={12} fontWeight={600} fill={text.primary} stroke={bg} strokeWidth={4} paintOrder="stroke">{e.label}</text>
                  </g>
                );
              })}
            </svg>
          </Box>
          <Stack direction="row" spacing={2} useFlexGap sx={{ px: 2.5, pb: 2, flexWrap: 'wrap', color: 'text.secondary', fontSize: 12 }}>
            {(['Confirmed', 'Likely', 'Unverified', 'Ruled out'] as const).map((k) => (
              <Stack key={k} direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                <svg width="22" height="6" aria-hidden="true"><line x1="0" y1="3" x2="22" y2="3" stroke={lineColor(k)} strokeWidth="2.5" strokeDasharray={k === 'Unverified' || k === 'Ruled out' ? '5 4' : undefined} /></svg>
                <span>{k}</span>
              </Stack>
            ))}
            <span>· Large circles are entities; small circles are their accounts</span>
          </Stack>
        </Panel>
      </Grid>
      <Grid size={{ xs: 12, lg: 4 }}>
        {focusEntity && <FocusPanel r={r} entity={focusEntity} account={focus !== focusEntity.id ? focus : null} setFocus={setFocus} />}
      </Grid>
    </Grid>
  );
}

function FocusPanel({ r, entity, account, setFocus }: { r: CaseResultsData; entity: CaseEntity; account: string | null; setFocus: (id: string) => void }) {
  const crawlPath = useCrawlPath();
  const rows = identityRows(entity);
  const p = account ? rows.find((x) => x.profile.id === account) : undefined;
  const links = r.links.filter((l) => l.from === entity.id || l.to === entity.id);
  const label = (id: string) => r.entities.find((e) => e.id === id)?.label ?? id;
  return (
    <Stack spacing={2}>
      {p && <AccountCard row={p} crawl={crawlPath(p.profile.id)} />}
      <Panel title={entity.label} note={`${entity.type}${entity.excluded ? ' · ruled out' : ''}`}>
        <Typography variant="body2" color="text.secondary">{entity.note}</Typography>
        <Typography variant="overline" color="text.secondary" component="div" sx={{ mt: 1.5 }}>Accounts ({rows.length})</Typography>
        {rows.length ? (
          <Stack spacing={0.5}>
            {rows.map((x) => (
              <Link key={x.profile.id} component="button" onClick={() => setFocus(x.profile.id)} underline="hover" sx={{ display: 'flex', alignItems: 'center', gap: 1, textAlign: 'left', fontSize: 13, fontWeight: account === x.profile.id ? 700 : 400 }}>
                <PlatformLogo platform={x.profile.platform} size={16} />@{x.profile.username}
              </Link>
            ))}
          </Stack>
        ) : <Typography variant="body2" color="text.secondary">No accounts found.</Typography>}
        <Typography variant="overline" color="text.secondary" component="div" sx={{ mt: 1.5 }}>Relationships ({links.length})</Typography>
        <Stack spacing={1.25}>
          {links.map((l) => {
            const other = l.from === entity.id ? l.to : l.from;
            return (
              <Box key={`${l.from}-${l.to}`} sx={{ p: 1.25, borderRadius: 1, bgcolor: 'tokens.surface2' }}>
                <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <Link component="button" onClick={() => setFocus(other)} sx={{ fontWeight: 600, fontSize: 13, textAlign: 'left' }}>{label(other)}</Link>
                  <StatusTag label={l.confidence} tone={CONF_TONE[l.confidence]} />
                </Stack>
                <Typography variant="body2" sx={{ mt: 0.5 }}>{l.label}</Typography>
                <Typography variant="caption" color="text.secondary">Source: {l.source}</Typography>
              </Box>
            );
          })}
          {!links.length && <Typography variant="body2" color="text.secondary">No relationships recorded.</Typography>}
        </Stack>
      </Panel>
    </Stack>
  );
}

function AccountCard({ row, crawl }: { row: IdentityRow; crawl: string | null }) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const p = row.profile;
  return (
    <Panel title={`@${p.username}`} note={`${p.name} · ${platformName(p.platform)}`} action={<PlatformLogo platform={p.platform} size={22} />}>
      <KV rows={[['Match basis', row.basis], ['Match confidence', <StatusTag key="c" label={row.confidence} tone={CONF_TONE[row.confidence]} />]]} />
      <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 1.5, flexWrap: 'wrap' }}>
        {crawl
          ? <Button size="small" variant="contained" startIcon={<Insights />} onClick={() => navigate(crawl)}>Crawl results</Button>
          : <Button size="small" startIcon={<ManageSearch />} onClick={() => { dispatch({ type: 'prefillUsername', username: p.username }); navigate('/entity'); }}>Find and crawl</Button>}
        <Button size="small" component="a" href={p.url} target="_blank" rel="noopener noreferrer" startIcon={<OpenInNew />}>Open profile</Button>
      </Stack>
    </Panel>
  );
}

/* ---------- Identity resolution ---------- */

function Identities({ r }: { r: CaseResultsData }) {
  const crawlPath = useCrawlPath();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const groups = r.entities.map((e) => [e, identityRows(e)] as const).filter(([, rows]) => rows.length);
  const all = groups.flatMap(([, rows]) => rows);
  return (
    <Stack spacing={2}>
      <Grid container spacing={2}>
        <Grid size={{ xs: 6, md: 3 }}><StatCard label="Identities resolved" value={groups.filter(([e]) => !e.excluded).length} note="People and organisations" tone="blue" /></Grid>
        <Grid size={{ xs: 6, md: 3 }}><StatCard label="Accounts matched" value={all.filter((x) => x.confidence !== 'Ruled out').length} note="Linked to an identity" order={1} /></Grid>
        <Grid size={{ xs: 6, md: 3 }}><StatCard label="High confidence" value={all.filter((x) => x.confidence === 'High').length} note="Identical or separator-only handle" tone="green" order={2} /></Grid>
        <Grid size={{ xs: 6, md: 3 }}><StatCard label="Ruled out" value={all.filter((x) => x.confidence === 'Ruled out').length} note="Look-alike accounts excluded" tone="red" order={3} /></Grid>
      </Grid>
      {groups.map(([e, rows]) => (
        <Panel key={e.id} title={e.label} note={`${e.type} · ${e.note}`} pad={false} action={e.excluded ? <StatusTag label="Ruled out" tone="red" /> : undefined}>
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead><TableRow><TableCell>Platform</TableCell><TableCell>Account</TableCell><TableCell>Match basis</TableCell><TableCell>Confidence</TableCell><TableCell align="right">Data</TableCell></TableRow></TableHead>
              <TableBody>
                {rows.map((x) => {
                  const path = crawlPath(x.profile.id);
                  return (
                    <TableRow key={x.profile.id} hover>
                      <TableCell><Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><PlatformLogo platform={x.profile.platform} size={16} /><span>{platformName(x.profile.platform)}</span></Stack></TableCell>
                      <TableCell><Mono>@{x.profile.username}</Mono><Typography variant="caption" color="text.secondary" component="div">{x.profile.name}</Typography></TableCell>
                      <TableCell>{x.basis}</TableCell>
                      <TableCell><StatusTag label={x.confidence} tone={CONF_TONE[x.confidence]} /></TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        {path
                          ? <Link component={RouterLink} to={path}>Crawl results</Link>
                          : <Link component="button" onClick={() => { dispatch({ type: 'prefillUsername', username: x.profile.username }); navigate('/entity'); }}>Find and crawl</Link>}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Box>
        </Panel>
      ))}
    </Stack>
  );
}

/* ---------- Evidence ---------- */

function Evidence({ rows, onExport }: { rows: ReturnType<typeof caseEvidence>; onExport: () => void }) {
  return (
    <Panel
      title="Evidence log"
      note="Every captured item with its capture time and content hash, for chain of custody"
      pad={false}
      action={<Button size="small" startIcon={<Download />} onClick={onExport}>Export CSV</Button>}
    >
      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead><TableRow><TableCell>ID</TableCell><TableCell>Type</TableCell><TableCell>Source</TableCell><TableCell>Captured</TableCell><TableCell>SHA-256</TableCell></TableRow></TableHead>
          <TableBody>
            {rows.map((e) => (
              <TableRow key={e.id} hover>
                <TableCell sx={{ whiteSpace: 'nowrap' }}><Mono>{e.id}</Mono></TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>{e.kind}</TableCell>
                <TableCell>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    {e.platform && <PlatformLogo platform={e.platform} size={16} />}
                    {e.url ? <Link href={e.url} target="_blank" rel="noopener noreferrer">{e.source}</Link> : <span>{e.source}</span>}
                  </Stack>
                </TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>{dayUtc(e.captured)} · {timeUtc(e.captured)}</TableCell>
                <TableCell><Tooltip title={e.sha256}><span><Mono sx={{ fontSize: 12 }}>{e.sha256.slice(0, 12)}…{e.sha256.slice(-6)}</Mono></span></Tooltip></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
      <Typography variant="caption" color="tokens.soft" component="div" sx={{ px: 2.5, py: 1.5 }}>Hashes are simulated in this demo. A production system computes them from the captured file at capture time.</Typography>
    </Panel>
  );
}
