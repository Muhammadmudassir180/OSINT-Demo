import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Navigate, useParams, Link as RouterLink } from 'react-router-dom';
import {
  Avatar, Box, Button, ButtonBase, Card, Chip, Grid, IconButton, InputAdornment, LinearProgress, Link, MenuItem, Stack, Tab, Table, TableBody, TableCell, TableHead,
  TableRow, Tabs, TextField, ToggleButton, ToggleButtonGroup, Typography, useTheme,
} from '@mui/material';
import { ChevronLeft, ChevronRight, Download, FaceRetouchingNaturalOutlined, OpenInNew, PictureAsPdfOutlined, Search } from '@mui/icons-material';
import { BarChart } from '@mui/x-charts/BarChart';
import { PlatformLogo, SocialAvatar } from '../components/brand';
import { KV, MediaBox, Panel, Tile } from '../components/results';
import { EmptyState, Mono, PageHeader, Reveal, StatusTag } from '../components/ui';
import { csvDownload, findProfile, fmt, platformName, profileType } from '../lib/osint';
import {
  activity, activitySummary, compact, crawlResults, dayUtc, hasResults, itemComments, timeUtc, type ActivityScale, type CrawlResults as Data, type ResultComment, type ResultItem,
} from '../lib/results';
import { useAppDispatch, useAppState } from '../state/AppContext';
import type { CrawlJob, Profile } from '../types';

interface Ctx { job: CrawlJob; p: Profile; data: Data }

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const pdfToast = 'PDF export is simulated in this demo. Use CSV for the collected data.';

export default function CrawlResults() {
  const { platform = '', jobId = '' } = useParams();
  const { social } = useAppState();
  const job = social.archive.find((j) => j.id === jobId);
  const p = findProfile(job?.profileId);
  const data = useMemo(() => (job && p && hasResults(job, p) ? crawlResults(job, p) : null), [job, p]);
  if (!job || !p || p.platform !== platform || !data) return <Navigate to={`/archive/${platform}`} replace />;
  return <Results job={job} p={p} data={data} />;
}

function Results({ job, p, data }: Ctx) {
  const [tab, setTab] = useState(0);
  // Open on the newest item that has media and collected comments, so the details view starts populated.
  const [selected, setSelected] = useState((data.items.find((x) => x.media && x.collected) ?? data.items[0]).id);
  const top = useRef<HTMLDivElement>(null);
  const name = platformName(p.platform);
  const { item } = data.spec;
  const openItem = (id: string) => {
    setSelected(id);
    setTab(2);
    top.current?.scrollIntoView?.({ block: 'start' });
  };
  const tabs = [p.kind === 'group' && p.platform === 'facebook' ? 'Group analysis' : 'Target profile analysis', `Target ${item} analysis`, `Individual ${item} details`];
  return (
    <Stack spacing={3}>
      <PageHeader
        crumb={<Link component={RouterLink} to={`/archive/${p.platform}`} underline="hover" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, fontSize: 14 }}><ChevronLeft fontSize="small" /> Entity Archive / {name}</Link>}
        title={<Stack component="span" direction="row" spacing={1.5} sx={{ alignItems: 'center' }}><PlatformLogo platform={p.platform} size={28} /><span>Crawl results</span></Stack>}
        description={
          <Stack component="span" direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <span>{p.name} · @{p.username} · {profileType(p)} · <Mono>{job.id}</Mono></span>
            <StatusTag label={`Crawl completed · ${dayUtc(data.crawledAt)} UTC`} tone="green" />
          </Stack>
        }
        actions={<Button component="a" href={p.url} target="_blank" rel="noopener noreferrer" startIcon={<OpenInNew />}>Open on {name}</Button>}
      />
      <Box ref={top} sx={{ borderBottom: 1, borderColor: 'divider', scrollMarginTop: 80 }}>
        <Tabs value={tab} onChange={(_, v: number) => setTab(v)} variant="scrollable" allowScrollButtonsMobile aria-label="Crawl result views">
          {tabs.map((t, i) => <Tab key={t} label={t} id={`res-tab-${i}`} aria-controls={`res-panel-${i}`} />)}
        </Tabs>
      </Box>
      <Box role="tabpanel" id={`res-panel-${tab}`} aria-labelledby={`res-tab-${tab}`}>
        {tab === 0 && <ProfileTab job={job} p={p} data={data} openItem={openItem} />}
        {tab === 1 && <AnalysisTab job={job} p={p} data={data} openItem={openItem} />}
        {tab === 2 && <DetailsTab key={selected} job={job} p={p} data={data} id={selected} openItem={openItem} />}
      </Box>
      <Typography variant="caption" color="tokens.soft">Simulated crawl results: every account, post and comment is fictional sample data generated for this demo.</Typography>
    </Stack>
  );
}

/* ---------- Profile ---------- */

function profileStats({ p, data: d }: Ctx): [string, string][] {
  const created = dayUtc(d.created);
  const media = d.items.filter((x) => x.media).length;
  if (p.platform === 'facebook') {
    if (p.kind === 'group') return [['Members', compact(d.members)], ['Crawled posts', fmt(d.items.length)], ['Comments collected', fmt(d.totals.comments)], ['Created', created]];
    if (p.kind === 'person') return [['Followers', compact(d.followers)], ['Following', fmt(d.following)], ['Friends', fmt(d.friends)], ['Crawled posts', fmt(d.items.length)]];
    return [['Followers', compact(d.followers)], ['Following', fmt(d.following)], ['Page likes', compact(Math.round(d.followers * 0.87))], ['Created', created]];
  }
  if (p.platform === 'instagram') return [['Posts', fmt(d.totalPosts)], ['Followers', compact(d.followers)], ['Following', fmt(d.following)], ['Crawled posts', fmt(d.items.length)]];
  if (p.platform === 'tiktok') return [['Followers', compact(d.followers)], ['Following', fmt(d.following)], ['Total likes', compact(Math.round(((d.totals.Likes ?? 0) * d.totalPosts) / d.items.length))], ['Public videos', fmt(d.totalPosts)]];
  return [['Followers', compact(d.followers)], ['Following', fmt(d.following)], ['Total posts', fmt(d.totalPosts)], ['Media', fmt(media)]];
}

function ProfileTab({ job, p, data, openItem }: Ctx & { openItem: (id: string) => void }) {
  const fb = p.platform === 'facebook';
  const group = p.kind === 'group';
  const noun = group ? 'group' : p.kind === 'page' ? 'page' : 'profile';
  const category = p.meta?.split(' · ')[0] ?? (group ? 'Public community' : p.kind === 'page' ? 'Organisation' : 'Personal');
  const source = <Link href={p.url} target="_blank" rel="noopener noreferrer">View original source</Link>;
  const about: [string, ReactNode][] = fb
    ? [[`${cap(noun)} name`, p.name], [`${cap(noun)} ID`, <Mono key="id">{p.id}</Mono>], ['Category', category], ['Created', dayUtc(data.created)], ['Source URL', source]]
    : [['Display name', p.name], ['Username', `@${p.username}`], ['User ID', <Mono key="id">{p.id}</Mono>], ['Account visibility', data.privacy], ['Profile URL', source]];
  const crawl: [string, ReactNode][] = [
    ['Crawl job', <Mono key="j">{job.id}</Mono>],
    ['Crawled on', `${dayUtc(data.crawledAt)} · ${timeUtc(data.crawledAt)}`],
    [`${cap(data.spec.item)}s collected`, `${fmt(data.items.length)} of ${fmt(data.totalPosts)} public`],
    ['Collected', job.collect.join(', ') || 'Posts'],
  ];
  return (
    <Stack spacing={2}>
      <Reveal>
        <Card>
          <Box sx={(t) => ({ height: 96, m: 1.5, mb: 0, borderRadius: 1, display: 'flex', alignItems: 'flex-end', p: 2, bgcolor: 'tokens.surface2', backgroundImage: `linear-gradient(120deg, ${t.palette.tokens.surface3}, transparent 70%)` })}>
            <Typography sx={{ fontFamily: (t) => t.palette.tokens.condensed, fontWeight: 600, fontSize: 20, letterSpacing: '.04em', color: 'text.secondary' }}>{p.name.toUpperCase()}</Typography>
          </Box>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ p: 2.5, alignItems: { sm: 'center' } }}>
            <SocialAvatar profile={p} size={56} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="h2" component="h2">{p.name}</Typography>
              <Typography variant="body2" color="text.secondary">@{p.username} · {platformName(p.platform)} {noun} · Publicly visible information</Typography>
            </Box>
            <Button component="a" href={p.url} target="_blank" rel="noopener noreferrer" startIcon={<OpenInNew />}>Open profile</Button>
          </Stack>
        </Card>
      </Reveal>
      <Grid container spacing={2}>
        {profileStats({ job, p, data }).map(([k, v], i) => (
          <Grid key={k} size={{ xs: 6, md: 3 }}><Reveal order={i} sx={{ height: '100%' }}><Tile label={k} value={v} /></Reveal></Grid>
        ))}
      </Grid>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Panel title={fb ? `About this ${noun}` : 'Bio & account information'}>
            <Typography variant="body2" sx={{ pb: 1.5, mb: 0.5, borderBottom: 1, borderColor: 'divider' }}>
              {p.meta ? `${p.meta}. ` : ''}Public description and introduction as shown on the source.
            </Typography>
            <KV rows={about} />
          </Panel>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Stack spacing={2} sx={{ height: '100%' }}>
            {group ? (
              <>
                <Panel title="Group information"><KV rows={[['Privacy', data.privacy], ['Visibility', 'Visible'], ['Members', fmt(data.members)]]} /></Panel>
                <Panel title="Group rules"><KV rows={[['Rule 01', 'Relevant discussions only'], ['Rule 02', 'No promotional spam'], ['Rule 03', 'Be respectful to other members']]} /></Panel>
              </>
            ) : (
              <>
                <Panel title="Contact information"><KV rows={[['Email address', 'Not publicly listed'], ['Phone number', 'Not publicly listed'], ['Website', 'Not publicly listed']]} /></Panel>
                <Panel title="Crawl record"><KV rows={crawl} /></Panel>
              </>
            )}
          </Stack>
        </Grid>
      </Grid>
      <MediaGallery data={data} openItem={openItem} />
      {group ? <Panel title="Crawl record"><KV rows={[...crawl, ['Collection scope', 'Accessible group posts']]} /></Panel> : <FrsPanel p={p} data={data} />}
    </Stack>
  );
}

function MediaGallery({ data, openItem }: { data: Data; openItem: (id: string) => void }) {
  const media = data.items.filter((x) => x.media);
  const [shown, setShown] = useState(6);
  return (
    <Panel title="Media gallery" note={`${fmt(media.length)} collected media ${media.length === 1 ? 'item' : 'items'}`}>
      {media.length ? (
        <>
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
            {media.slice(0, shown).map((x) => (
              <ButtonBase key={x.id} onClick={() => openItem(x.id)} aria-label={`Open ${x.type.toLowerCase()} ${x.n}: ${x.title}`} sx={{ display: 'block', borderRadius: 1, '&:hover': { opacity: 0.85 } }}>
                <MediaBox type={x.type} caption={x.caption} duration={x.duration} ratio="4 / 3" />
              </ButtonBase>
            ))}
          </Box>
          {shown < media.length && <Box sx={{ textAlign: 'center', mt: 2 }}><Button onClick={() => setShown((n) => n + 12)}>See more media</Button></Box>}
        </>
      ) : (
        <Typography variant="body2" color="text.secondary">No images or videos were collected.</Typography>
      )}
    </Panel>
  );
}

function FrsPanel({ p, data }: { p: Profile; data: Data }) {
  const [state, setState] = useState<'idle' | 'running' | 'done'>('idle');
  useEffect(() => {
    if (state !== 'running') return;
    const t = setTimeout(() => setState('done'), 1200);
    return () => clearTimeout(t);
  }, [state]);
  const media = data.items.filter((x) => x.media).length;
  return (
    <Panel
      title="FRS · Profile image assessment"
      note="Manual action only. Image quality, face detection and duplicate-image similarity."
      action={<Button variant="contained" startIcon={<FaceRetouchingNaturalOutlined />} disabled={state === 'running'} onClick={() => setState('running')}>{state === 'done' ? 'Run again' : 'Run FRS'}</Button>}
    >
      {state === 'running' && <LinearProgress aria-label="Running FRS image assessment" sx={{ mb: 1.5 }} />}
      {state === 'done' && (
        <Box sx={{ mb: 1.5 }} aria-live="polite">
          <KV rows={[
            ['Faces detected in profile image', p.kind === 'person' ? '1' : '0 (logo or illustration)'],
            ['Image quality', 'Good · 400 × 400 px'],
            ['Near-duplicates among collected media', `${Math.min(media, (data.items.length % 4) + 1)} of ${fmt(media)}`],
          ]} />
        </Box>
      )}
      <Typography variant="caption" color="text.secondary">No identity or phone-number association is made from facial similarity.</Typography>
    </Panel>
  );
}

/* ---------- Analysis ---------- */

const SCALES: ActivityScale[] = ['Hourly', 'Daily', 'Weekly', 'Monthly'];

function itemHead(x: ResultItem, p: Profile, item: string) {
  return p.platform === 'x' ? `@${p.username} · Original · ${x.type}` : `${x.type} ${item}`.toUpperCase();
}

function AnalysisTab({ job, p, data, openItem }: Ctx & { openItem: (id: string) => void }) {
  const dispatch = useAppDispatch();
  const t = useTheme().palette.tokens;
  const { spec, items } = data;
  const [scale, setScale] = useState<ActivityScale>('Hourly');
  const [filter, setFilter] = useState('All');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'newest' | 'engaged'>('newest');
  const [shown, setShown] = useState(6);
  const chart = useMemo(() => activity(items, scale, data.crawledAt), [items, scale, data.crawledAt]);
  const summary = useMemo(() => activitySummary(items), [items]);
  const engagement = (x: ResultItem) => spec.metrics.reduce((a, m) => a + (m === 'Views' ? 0 : x.metrics[m] ?? 0), 0);
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    let xs = items;
    if (filter === 'Pinned') xs = xs.filter((x) => x.pinned);
    else if (filter !== 'All' && filter !== 'Most viewed') xs = xs.filter((x) => x.type === filter);
    if (q) xs = xs.filter((x) => `${x.title} ${x.text} ${x.hashtags.join(' ')}`.toLowerCase().includes(q));
    if (filter === 'Most viewed') return [...xs].sort((a, b) => (b.metrics.Views ?? 0) - (a.metrics.Views ?? 0));
    return sort === 'engaged' ? [...xs].sort((a, b) => engagement(b) - engagement(a)) : xs;
  }, [items, filter, query, sort]); // eslint-disable-line react-hooks/exhaustive-deps
  const count = (f: string) => (f === 'All' || f === 'Most viewed' ? items.length : f === 'Pinned' ? items.filter((x) => x.pinned).length : items.filter((x) => x.type === f).length);
  const visible = list.slice(0, shown);
  const comments = visible.flatMap((x) => itemComments(x, data.crawledAt).map((c) => [x, c] as const));
  const exportCsv = () => {
    csvDownload(`demo_${job.id}_${spec.replies}.csv`, [
      ['Comment ID', 'Author', 'Text', 'Language', `${cap(spec.item)} ID`, `${cap(spec.item)} title`, 'Published (UTC)', 'Source'],
      ...comments.map(([x, c]) => [c.id, c.author, c.text, c.lang, x.id, x.title, new Date(c.at).toISOString(), p.url]),
    ]);
    dispatch({ type: 'toast', text: `Exported ${fmt(comments.length)} simulated ${spec.replies} (CSV).` });
  };
  return (
    <Stack spacing={2}>
      <Panel
        title={`${p.platform === 'x' ? 'Tweet' : cap(spec.item)} posting activity`}
        note={`Number of collected ${spec.item}s by publication time (UTC)`}
        action={
          <ToggleButtonGroup size="small" exclusive value={scale} onChange={(_, v: ActivityScale | null) => v && setScale(v)} aria-label="Activity time scale">
            {SCALES.map((s) => <ToggleButton key={s} value={s}>{s}</ToggleButton>)}
          </ToggleButtonGroup>
        }
      >
        <Grid container spacing={2} sx={{ alignItems: 'center' }}>
          <Grid size={{ xs: 12, md: 9 }}>
            <Box sx={{ height: 230 }}>
              <BarChart
                hideLegend
                height={230}
                margin={{ left: 4, right: 8, top: 8, bottom: 4 }}
                xAxis={[{ scaleType: 'band', data: chart.labels, tickLabelStyle: { fontSize: 11, fill: t.soft } }]}
                yAxis={[{ tickLabelStyle: { fontSize: 11, fill: t.soft }, width: 32 }]}
                grid={{ horizontal: true }}
                series={[{ data: chart.values, label: `Collected ${spec.item}s`, color: t.data }]}
                borderRadius={3}
                sx={{ '& .MuiChartsGrid-line': { stroke: t.stroke }, '& .MuiChartsAxis-line, & .MuiChartsAxis-tick': { stroke: t.stroke } }}
              />
            </Box>
          </Grid>
          <Grid size={{ xs: 12, md: 3 }}>
            <KV rows={[['Peak time', `${summary.peak} UTC`], ['Daily average', `${summary.perDay} ${spec.item}s`], ['Most active day', summary.busiestDay], ['Collected period', '30 days']]} />
          </Grid>
        </Grid>
      </Panel>
      <Grid container spacing={2}>
        {([
          [`Crawled ${spec.item}s`, fmt(items.length)],
          [`Collected ${spec.replies}`, fmt(data.totals.comments)],
          [`Total ${spec.headline[0].toLowerCase()}`, compact(data.totals[spec.headline[0]] ?? 0)],
          [`Total ${spec.headline[1].toLowerCase()}`, compact(data.totals[spec.headline[1]] ?? 0)],
        ] as const).map(([k, v], i) => (
          <Grid key={k} size={{ xs: 6, md: 3 }}><Reveal order={i} sx={{ height: '100%' }}><Tile label={k} value={v} /></Reveal></Grid>
        ))}
      </Grid>
      <Stack direction={{ xs: 'column', lg: 'row' }} spacing={1.5} sx={{ justifyContent: 'space-between', alignItems: { lg: 'center' }, pt: 1 }}>
        <Stack direction="row" spacing={2} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <Typography variant="h2" component="h2">Target {spec.item}s</Typography>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }} role="group" aria-label={`Filter ${spec.item}s`}>
            {['All', ...spec.filters].map((f) => {
              const on = filter === f;
              return (
                <Chip
                  key={f}
                  label={<>{f === 'All' ? `All ${spec.item}s` : f}{f !== 'Most viewed' && <Mono sx={{ ml: 0.75, opacity: 0.8 }}>{count(f)}</Mono>}</>}
                  color={on ? 'primary' : 'default'}
                  variant={on ? 'filled' : 'outlined'}
                  aria-pressed={on}
                  onClick={() => { setFilter(f); setShown(6); }}
                />
              );
            })}
          </Stack>
        </Stack>
        <Stack direction="row" spacing={1}>
          <TextField
            value={query}
            onChange={(e) => { setQuery(e.target.value); setShown(6); }}
            placeholder={p.platform === 'tiktok' ? 'Search captions / hashtags' : `Search ${spec.item}s`}
            sx={{ width: { xs: '100%', sm: 240 } }}
            slotProps={{ htmlInput: { 'aria-label': `Search ${spec.item}s` }, input: { startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> } }}
          />
          <TextField select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} disabled={filter === 'Most viewed'} slotProps={{ htmlInput: { 'aria-label': 'Sort order' } }} sx={{ minWidth: 150 }}>
            <MenuItem value="newest">Newest first</MenuItem>
            <MenuItem value="engaged">Most engagement</MenuItem>
          </TextField>
        </Stack>
      </Stack>
      {visible.length ? (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
          {visible.map((x, i) => (
            <Reveal key={x.id} order={i} sx={{ height: '100%' }}>
              <ItemCard x={x} p={p} data={data} onOpen={() => openItem(x.id)} />
            </Reveal>
          ))}
        </Box>
      ) : (
        <Card><EmptyState icon={<Search />} title={`No matching ${spec.item}s`} minHeight={180}>Try another filter or search term.</EmptyState></Card>
      )}
      {shown < list.length && (
        <Box sx={{ textAlign: 'center' }}>
          <Button onClick={() => setShown((n) => n + 6)}>Load more {spec.item}s</Button>
          <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.5 }}>Showing {fmt(visible.length)} of {fmt(list.length)}</Typography>
        </Box>
      )}
      <Panel
        title={`Overall ${spec.replies}`}
        note={`${fmt(comments.length)} collected ${spec.replies} on the ${fmt(visible.length)} ${spec.item}s shown`}
        pad={false}
        action={<>
          <Button size="small" startIcon={<Download />} onClick={exportCsv} disabled={!comments.length}>CSV</Button>
          <Button size="small" startIcon={<PictureAsPdfOutlined />} onClick={() => dispatch({ type: 'toast', text: pdfToast })}>Download PDF</Button>
        </>}
      >
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead><TableRow><TableCell>Author</TableCell><TableCell>{cap(spec.reply)} text</TableCell><TableCell>On {spec.item}</TableCell><TableCell>Published</TableCell></TableRow></TableHead>
            <TableBody>
              {comments.slice(0, 8).map(([x, c]) => (
                <TableRow key={c.id} hover>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{c.author}</TableCell>
                  <TableCell>{c.text}</TableCell>
                  <TableCell><Link component="button" onClick={() => openItem(x.id)} sx={{ textAlign: 'left' }}>{x.title}</Link></TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{dayUtc(c.at)}</TableCell>
                </TableRow>
              ))}
              {!comments.length && <TableRow><TableCell colSpan={4} sx={{ color: 'text.secondary' }}>No {spec.replies} were collected on these {spec.item}s.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </Box>
      </Panel>
    </Stack>
  );
}

function ItemCard({ x, p, data, onOpen }: { x: ResultItem; p: Profile; data: Data; onOpen: () => void }) {
  const { item, replies, metrics } = data.spec;
  return (
    <Card component="article" sx={{ height: '100%', display: 'flex', flexDirection: 'column', p: 2, gap: 1 }}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 1 }}>
        <Typography variant="overline" color="text.secondary">{itemHead(x, p, item)} · {dayUtc(x.at)}</Typography>
        {x.pinned && <StatusTag label="Pinned" tone="blue" />}
      </Stack>
      {p.platform !== 'x' && <Typography variant="h3" component="h3">{x.title}</Typography>}
      <Typography variant="body2" color={p.platform === 'x' ? 'text.primary' : 'text.secondary'}>{x.text}</Typography>
      {p.kind === 'group' && <Typography variant="caption" color="text.secondary">Author: public contributor</Typography>}
      {x.media > 0 && <MediaBox type={x.type === 'Carousel' ? `Carousel · ${x.media}` : x.type} caption={x.caption} duration={x.duration} />}
      <Typography variant="caption" color="text.secondary" sx={{ mt: 'auto', pt: 0.5 }}>
        {metrics.filter((m) => x.metrics[m] != null).map((m) => `${m} ${compact(x.metrics[m]!)}`).join(' · ')}
      </Typography>
      <Button variant="contained" size="small" onClick={onOpen}>View {item} &amp; {replies}</Button>
    </Card>
  );
}

/* ---------- Details ---------- */

function DetailsTab({ job, p, data, id, openItem }: Ctx & { id: string; openItem: (id: string) => void }) {
  const dispatch = useAppDispatch();
  const { spec, items } = data;
  const x = items.find((i) => i.id === id) ?? items[0];
  const idx = x.n - 1;
  const comments = useMemo(() => itemComments(x, data.crawledAt), [x, data.crawledAt]);
  const [slide, setSlide] = useState(0);
  const pct = x.replies ? Math.round((x.collected / x.replies) * 1000) / 10 : 0;
  const label = p.platform === 'x' ? 'Tweet' : cap(spec.item);
  const toast = (text: string) => dispatch({ type: 'toast', text });
  const exportCsv = () => {
    csvDownload(`demo_${x.id}_${spec.replies}.csv`, [
      ['Comment ID', 'Author', 'Text', 'Language', 'Translation', 'Published (UTC)', `${label} ID`, 'Source'],
      ...comments.map((c) => [c.id, c.author, c.text, c.lang, c.translation ?? '', new Date(c.at).toISOString(), x.id, p.url]),
    ]);
    toast(`Exported ${fmt(comments.length)} simulated ${spec.replies} (CSV).`);
  };
  return (
    <Stack spacing={2}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
        <Typography variant="h2" component="h2">Individual {spec.item} details</Typography>
        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
          <Typography variant="body2" color="text.secondary" sx={{ mr: 1 }}>{label} <Mono>{String(x.n).padStart(2, '0')}</Mono> of {fmt(items.length)}</Typography>
          <IconButton aria-label={`Previous ${spec.item}`} disabled={idx === 0} onClick={() => openItem(items[idx - 1].id)}><ChevronLeft /></IconButton>
          <IconButton aria-label={`Next ${spec.item}`} disabled={idx === items.length - 1} onClick={() => openItem(items[idx + 1].id)}><ChevronRight /></IconButton>
        </Stack>
      </Stack>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, lg: 7 }}>
          <Stack spacing={2}>
            <Panel title={p.platform === 'x' ? `${p.name} / @${p.username}` : x.title} note={`${dayUtc(x.at)} · ${timeUtc(x.at)} · ${x.type} ${spec.item}`}>
              {p.platform === 'x' && <Typography variant="body1" sx={{ mb: 1.5 }}>{x.text}</Typography>}
              {x.media > 0 && (
                <MediaBox type={x.type === 'Carousel' ? `Carousel ${slide + 1} / ${x.media}` : x.type} caption={x.caption} duration={x.duration} ratio={p.platform === 'tiktok' ? '16 / 10' : '16 / 9'} />
              )}
              {x.type === 'Carousel' && (
                <Stack direction="row" spacing={1} sx={{ justifyContent: 'center', alignItems: 'center', mt: 1 }}>
                  <Button size="small" startIcon={<ChevronLeft />} disabled={slide === 0} onClick={() => setSlide((s) => s - 1)}>Previous image</Button>
                  <Mono sx={{ fontSize: 12 }}>{slide + 1}/{x.media}</Mono>
                  <Button size="small" endIcon={<ChevronRight />} disabled={slide === x.media - 1} onClick={() => setSlide((s) => s + 1)}>Next image</Button>
                </Stack>
              )}
              {p.platform !== 'x' && <Typography variant="body1" sx={{ mt: 1.5 }}>{x.text}</Typography>}
              <Typography variant="body2" sx={{ mt: 1, color: 'tokens.link' }}>{x.hashtags.join(' ')}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5, pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
                {spec.metrics.filter((m) => x.metrics[m] != null).map((m) => `${m} ${compact(x.metrics[m]!)}`).join(' · ')}
              </Typography>
            </Panel>
            <CommentsPanel comments={comments} x={x} data={data} onCsv={exportCsv} onPdf={() => toast(pdfToast)} />
          </Stack>
        </Grid>
        <Grid size={{ xs: 12, lg: 5 }}>
          <Stack spacing={2}>
            <Panel title={`${label} information`}>
              <KV rows={[
                [`${label} ID`, <Mono key="i">{x.id}</Mono>],
                ['Content type', x.type + (x.type === 'Carousel' ? ` · ${x.media} items` : '')],
                ['Published', `${dayUtc(x.at)} · ${timeUtc(x.at)}`],
                ...(x.duration ? [['Duration', <Mono key="d">{x.duration}</Mono>] as [string, ReactNode]] : []),
                ['Language', x.lang],
                ['Author', p.kind === 'group' ? 'Public contributor' : `${p.name} (owner)`],
                ['Source URL', <Link key="s" href={p.url} target="_blank" rel="noopener noreferrer">Open on {platformName(p.platform)}</Link>],
              ]} />
            </Panel>
            <Panel title="Engagement statistics">
              <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))' }}>
                {spec.metrics.map((m) => <Tile key={m} label={m} value={x.metrics[m] == null ? 'N/A' : compact(x.metrics[m]!)} />)}
              </Box>
            </Panel>
            <Panel title="Crawl record">
              <KV rows={[['Crawl job', <Mono key="j">{job.id}</Mono>], ['Crawled on', `${dayUtc(data.crawledAt)} · ${timeUtc(data.crawledAt)}`], [`${cap(spec.reply)} coverage`, x.replies ? `${fmt(x.collected)} of ${fmt(x.replies)} · ${pct}%` : `No public ${spec.replies}`]]} />
              {x.replies > 0 && <LinearProgress variant="determinate" value={pct} sx={{ mt: 1 }} aria-label={`${cap(spec.reply)} coverage ${pct}%`} />}
            </Panel>
            <Panel title="Downloads">
              <Stack spacing={1}>
                {x.media > 0 && <DownloadRow label="Original media" format={x.type === 'Video' ? 'MP4' : x.media > 1 ? 'ZIP' : 'JPG'} onClick={() => toast('Media download is simulated: the demo stores no media files.')} />}
                <DownloadRow label={`${label} report`} format="PDF" onClick={() => toast(pdfToast)} />
                <DownloadRow label={`${cap(spec.replies)} data`} format="CSV" onClick={exportCsv} disabled={!comments.length} />
              </Stack>
            </Panel>
          </Stack>
        </Grid>
      </Grid>
    </Stack>
  );
}

function DownloadRow({ label, format, onClick, disabled }: { label: string; format: string; onClick: () => void; disabled?: boolean }) {
  return (
    <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Button size="small" startIcon={<Download />} onClick={onClick} disabled={disabled} aria-label={`Download ${label.toLowerCase()} (${format})`}>{format}</Button>
    </Stack>
  );
}

function CommentsPanel({ comments, x, data, onCsv, onPdf }: { comments: ResultComment[]; x: ResultItem; data: Data; onCsv: () => void; onPdf: () => void }) {
  const { reply, replies, item } = data.spec;
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(8);
  const [translated, setTranslated] = useState<Set<string>>(new Set());
  const q = query.trim().toLowerCase();
  const list = q ? comments.filter((c) => `${c.author} ${c.text} ${c.translation ?? ''}`.toLowerCase().includes(q)) : comments;
  const flip = (id: string) => setTranslated((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });
  return (
    <Panel
      title={`${cap(item)} ${replies}`}
      note={`${fmt(x.collected)} of ${fmt(x.replies)} public ${replies} collected`}
      action={<>
        <Button size="small" startIcon={<Download />} onClick={onCsv} disabled={!comments.length}>CSV</Button>
        <Button size="small" startIcon={<PictureAsPdfOutlined />} onClick={onPdf}>PDF</Button>
      </>}
    >
      <TextField
        fullWidth
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={`Search ${reply} text`}
        slotProps={{ htmlInput: { 'aria-label': `Search ${replies}` }, input: { startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> } }}
      />
      <Stack sx={{ mt: 1 }}>
        {list.slice(0, shown).map((c) => {
          const tr = translated.has(c.id);
          return (
            <Stack key={c.id} direction="row" spacing={1.5} sx={{ py: 1.5, borderBottom: 1, borderColor: 'divider' }}>
              <Avatar sx={{ width: 32, height: 32, fontSize: 13, bgcolor: 'tokens.surface3', color: 'text.primary' }}>{c.author.slice(12, 13)}</Avatar>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{c.author}</Typography>
                <Typography variant="body2">{tr ? c.translation : c.text}</Typography>
                {tr && <Typography variant="caption" color="tokens.soft" component="div">Translated from {c.lang} · simulated</Typography>}
                <Stack direction="row" spacing={1} sx={{ mt: 0.25, alignItems: 'center' }}>
                  <Typography variant="caption" color="text.secondary">{dayUtc(c.at)} · {timeUtc(c.at)}</Typography>
                  {c.translation && <Link component="button" variant="caption" onClick={() => flip(c.id)}>{tr ? 'Show original' : 'Translate'}</Link>}
                </Stack>
              </Box>
            </Stack>
          );
        })}
        {!list.length && <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>{comments.length ? `No ${replies} match.` : `No ${replies} were collected on this ${item}.`}</Typography>}
      </Stack>
      {shown < list.length && <Button size="small" sx={{ mt: 1.5 }} onClick={() => setShown((n) => n + 8)}>Show more {replies}</Button>}
    </Panel>
  );
}
