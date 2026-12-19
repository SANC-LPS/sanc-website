// BIR Open Mic traffic counting. Counts only: plays and tip-button clicks, per host site and per artist, per day.
// No visitor data of any kind is stored (no IP, no cookie, no id). A "tip click" is a tap on the tip button, not a
// confirmed payment. Stored in Netlify Blobs (store "traffic"), one key per UTC day: day/YYYY-MM-DD -> { "host|artist": { p, t } }.

export const MAX_KEYS_PER_DAY = 400; // a flood of made-up ids stops here
const ID = /^[a-z0-9][a-z0-9-]{0,39}$/;

export function validateEvent(b) {
  if (!b || typeof b !== 'object') return null;
  const t = b.t === 'play' || b.t === 'tip' ? b.t : null;
  const host = typeof b.host === 'string' ? b.host : '';
  const artist = typeof b.artist === 'string' ? b.artist : '';
  if (!t || !ID.test(host) || !ID.test(artist)) return null;
  return { t: t, host: host, artist: artist };
}

export function dayKey(ms) { return 'day/' + new Date(ms).toISOString().slice(0, 10); }

// store: { get(key) -> { data, etag } | null, set(key, data, etag|null) -> boolean (false = lost a race) }
export async function record(store, ev, now) {
  const key = dayKey(now), k = ev.host + '|' + ev.artist, f = ev.t === 'play' ? 'p' : 't';
  for (let i = 0; i < 6; i++) {
    const cur = await store.get(key);
    const data = cur ? cur.data : {};
    if (!data[k]) {
      if (Object.keys(data).length >= MAX_KEYS_PER_DAY) return { dropped: true };
      data[k] = { p: 0, t: 0 };
    }
    data[k][f] = (data[k][f] || 0) + 1;
    if (await store.set(key, data, cur ? cur.etag : null)) return { ok: true };
  }
  return { dropped: true };
}

// Totals for the last `days` days (1 to 366), newest day included. Returns { from, to, rows: [{host, artist, plays, tips}] }.
export async function summarise(store, days, now) {
  const n = Math.max(1, Math.min(366, Math.floor(days) || 30));
  const rows = {};
  let from = null;
  for (let i = 0; i < n; i++) {
    const key = dayKey(now - i * 86400000);
    const cur = await store.get(key);
    if (!cur) continue;
    from = key.slice(4);
    Object.keys(cur.data).forEach(function (k) {
      const parts = k.split('|');
      const r = rows[k] || (rows[k] = { host: parts[0], artist: parts[1], plays: 0, tips: 0 });
      r.plays += cur.data[k].p || 0;
      r.tips += cur.data[k].t || 0;
    });
  }
  return { from: from, to: dayKey(now).slice(4), days: n, rows: Object.keys(rows).map(function (k) { return rows[k]; }) };
}

export async function realTrafficStore() {
  const { getStore } = await import('@netlify/blobs');
  const s = getStore({ name: 'traffic', consistency: 'strong' });
  return {
    get: async function (k) {
      const r = await s.getWithMetadata(k, { type: 'json' });
      return r ? { data: r.data, etag: r.etag } : null;
    },
    set: async function (k, v, etag) {
      const r = await s.setJSON(k, v, etag ? { onlyIfMatch: etag } : { onlyIfNew: true });
      return !!(r && r.modified);
    }
  };
}
