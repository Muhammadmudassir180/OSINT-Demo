import type { ReactNode } from 'react';
import { alpha, Box, Card, Stack, Typography, type SxProps, type Theme } from '@mui/material';
import { PlayArrow } from '@mui/icons-material';

/** A titled card section, as used across the results pages. */
export function Panel({ title, note, action, children, sx, pad = true }: { title: ReactNode; note?: ReactNode; action?: ReactNode; children: ReactNode; sx?: SxProps<Theme>; pad?: boolean }) {
  return (
    <Card component="section" sx={[{ height: '100%' }, ...(Array.isArray(sx) ? sx : [sx])]}>
      <Stack direction="row" spacing={2} sx={{ justifyContent: 'space-between', alignItems: 'flex-start', px: 2.5, pt: 2, pb: pad ? 1.5 : 2 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h3" component="h2">{title}</Typography>
          {note && <Typography variant="caption" color="text.secondary" component="div">{note}</Typography>}
        </Box>
        {action && <Stack direction="row" spacing={1} sx={{ flexShrink: 0, alignItems: 'center' }}>{action}</Stack>}
      </Stack>
      {pad ? <Box sx={{ px: 2.5, pb: 2.5 }}>{children}</Box> : children}
    </Card>
  );
}

/** One headline figure. */
export function Tile({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <Box sx={{ p: 2, height: '100%', border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper' }}>
      <Typography variant="caption" color="text.secondary" component="div">{label}</Typography>
      <Typography sx={{ fontFamily: (t) => t.palette.tokens.mono, fontSize: 24, fontWeight: 500, lineHeight: 1.25, mt: 0.25 }}>{value}</Typography>
      {note && <Typography variant="caption" color="tokens.soft" component="div">{note}</Typography>}
    </Box>
  );
}

/** Label/value rows. */
export function KV({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <Box component="dl" sx={{ m: 0 }}>
      {rows.map(([k, v]) => (
        <Stack key={k} direction="row" spacing={2} sx={{ justifyContent: 'space-between', py: 0.75, borderTop: 1, borderColor: 'divider', '&:first-of-type': { borderTop: 0 } }}>
          <Typography component="dt" variant="body2" color="text.secondary" sx={{ flexShrink: 0 }}>{k}</Typography>
          <Typography component="dd" variant="body2" sx={{ m: 0, textAlign: 'right', minWidth: 0, overflowWrap: 'anywhere' }}>{v}</Typography>
        </Stack>
      ))}
    </Box>
  );
}

/** Placeholder for collected media: the demo never shows real images. */
export function MediaBox({ type, caption, duration, ratio = '16 / 9', children }: { type: string; caption?: string; duration?: string; ratio?: string; children?: ReactNode }) {
  const video = type.toLowerCase() === 'video';
  return (
    <Box
      role="img"
      aria-label={`${type} placeholder${caption ? `: ${caption}` : ''}`}
      sx={(t) => ({
        position: 'relative', aspectRatio: ratio, borderRadius: 1, overflow: 'hidden', bgcolor: 'tokens.surface3',
        backgroundImage: `repeating-linear-gradient(90deg, ${alpha(t.palette.text.primary, 0.05)} 0 1px, transparent 1px 14px), linear-gradient(160deg, ${alpha(t.palette.tokens.data, 0.22)}, transparent 70%)`,
      })}
    >
      <Typography variant="overline" sx={{ position: 'absolute', top: 6, left: 10, color: 'text.secondary' }}>{type}</Typography>
      {video && (
        <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
          <Box sx={{ width: 40, height: 40, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: 'rgba(17,20,24,.8)', color: 'common.white', opacity: 0.85 }}><PlayArrow /></Box>
        </Box>
      )}
      {caption && <Typography sx={{ position: 'absolute', left: 10, bottom: 8, right: 56, fontSize: 13, fontWeight: 700, letterSpacing: '.02em' }} noWrap>{caption}</Typography>}
      {duration && <Typography sx={{ position: 'absolute', right: 8, bottom: 8, fontSize: 12, fontFamily: (t) => t.palette.tokens.mono, px: 0.75, borderRadius: 0.5, bgcolor: 'rgba(17,20,24,.8)', color: 'common.white' }}>{duration}</Typography>}
      {children}
    </Box>
  );
}
