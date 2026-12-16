// src/lib/debugTrace.js
import { api } from '../api/client';   // ← your axios instance

const ENABLED =
  import.meta.env.DEV &&
  (import.meta.env.VITE_DEBUG_TRACE ?? '1') !== '0';

const PREFIX = '%c[trace]';
const STYLE_BASE = 'color:#0af;font-weight:bold';
const STYLE_OK   = 'color:#0a0;font-weight:bold';
const STYLE_WARN = 'color:#e80;font-weight:bold';
const STYLE_ERR  = 'color:#c00;font-weight:bold';
const STYLE_DIM  = 'color:#888';

const PATH_RE = /\/appointments|\/availability|\/public\/lawyers\/[^/]+\/slots|\/ai\/|\/admin\/ai\//;

const APPT_KEY_ROOTS = new Set([
  'appointments',
  'appointment',
  'appointment-availability',
  'availability',
  'ai',
]);

let installed = false;

const now = () => new Date().toISOString().slice(11, 23);
const log = (style, ...args) => console.log(PREFIX, style, now(), ...args);

function clip(v, n = 1200) {
  try {
    const s = typeof v === 'string' ? v : JSON.stringify(v);
    return s.length <= n ? s : s.slice(0, n) + `…(+${s.length - n})`;
  } catch {
    return String(v);
  }
}

/* ─────────────── AXIOS INTERCEPTORS (primary) ─────────────── */

function installAxiosTracer() {
  if (!api || api.__traceInstalled) return;
  api.__traceInstalled = true;

  api.interceptors.request.use((config) => {
    const url = config.url || '';
    if (!PATH_RE.test(url)) return config;

    const rid = Math.random().toString(36).slice(2, 8);
    config.__traceRid = rid;
    config.__traceStart = performance.now();

    log(STYLE_BASE, `→ [${rid}] ${(config.method || 'GET').toUpperCase()} ${url}`);
    if (config.params) log(STYLE_DIM, `  params:`, config.params);
    if (config.data)   log(STYLE_DIM, `  data:  `, config.data);

    return config;
  });

  api.interceptors.response.use(
    (res) => {
      const cfg = res.config || {};
      const url = cfg.url || '';
      if (!PATH_RE.test(url)) return res;

      const rid = cfg.__traceRid || '-';
      const ms = cfg.__traceStart
        ? Math.round(performance.now() - cfg.__traceStart)
        : '-';

      log(STYLE_OK, `← [${rid}] ${res.status} ${res.statusText || 'OK'} (${ms}ms)`);
      log(STYLE_DIM, `  res: `, res.data);
      return res;
    },
    (err) => {
      const cfg = err.config || {};
      const url = cfg.url || '';
      if (!PATH_RE.test(url)) return Promise.reject(err);

      const rid = cfg.__traceRid || '-';
      const ms = cfg.__traceStart
        ? Math.round(performance.now() - cfg.__traceStart)
        : '-';

      log(STYLE_ERR, `✗ [${rid}] ${err.response?.status || 'network'} (${ms}ms) ${url}`);
      if (err.response?.data) log(STYLE_DIM, `  err body:`, err.response.data);
      else log(STYLE_DIM, `  err:`, String(err));

      return Promise.reject(err);
    }
  );

  log(STYLE_DIM, 'axios interceptor installed');
}

/* ─────────────── FETCH WRAPPER (secondary) ────────────────── */

function installFetchHook() {
  if (window.__traceFetch) return;
  window.__traceFetch = true;

  const orig = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url;
    if (!PATH_RE.test(url)) return orig(input, init);

    const method = (init.method || 'GET').toUpperCase();
    const rid = Math.random().toString(36).slice(2, 8);

    log(STYLE_BASE, `→ [${rid}] ${method} ${url} (fetch)`);
    if (init.body) log(STYLE_DIM, `  body:`, init.body);

    const start = performance.now();
    try {
      const res = await orig(input, init);
      const ms = Math.round(performance.now() - start);
      let body;
      try { body = await res.clone().json(); } catch { body = '<non-json>'; }
      log(res.ok ? STYLE_OK : STYLE_ERR, `← [${rid}] ${res.status} (${ms}ms)`);
      log(STYLE_DIM, `  res: `, body);
      return res;
    } catch (e) {
      const ms = Math.round(performance.now() - start);
      log(STYLE_ERR, `✗ [${rid}] network error (${ms}ms)`, String(e));
      throw e;
    }
  };
}

/* ─────────────── REACT QUERY CACHE HOOK ─────────────── */

const keyRoot = (k) =>
  Array.isArray(k) && typeof k[0] === 'string' ? k[0] : null;

function dataSummary(data) {
  if (data == null) return String(data);
  if (Array.isArray(data)) return `array[${data.length}]`;
  if (typeof data === 'object') {
    if (Array.isArray(data.items)) return `items[${data.items.length}]`;
    if (Array.isArray(data.slots)) return `slots[${data.slots.length}]`;
    return `keys=${Object.keys(data).slice(0, 6)}`;
  }
  return typeof data;
}

function installQueryClientHook(qc) {
  if (!qc || qc.__traceInstalled) return;
  qc.__traceInstalled = true;

  qc.getQueryCache().subscribe((event) => {
    const root = keyRoot(event?.query?.queryKey);
    if (!root || !APPT_KEY_ROOTS.has(root)) return;

    switch (event.type) {
      case 'added':
        log(STYLE_WARN, `rq query ADDED      ${clip(event.query.queryKey)}`);
        break;
      case 'removed':
        log(STYLE_DIM, `rq query REMOVED    ${clip(event.query.queryKey)}`);
        break;
      case 'updated':
        if (event.action?.type === 'success') {
          log(STYLE_OK, `rq query SUCCESS    ${clip(event.query.queryKey)}  → ${dataSummary(event.action.data)}`);
          log(STYLE_DIM, `  data:`, event.action.data);
        } else if (event.action?.type === 'error') {
          log(STYLE_ERR, `rq query ERROR      ${clip(event.query.queryKey)}`, event.action.error);
        } else if (event.action?.type === 'invalidate') {
          log(STYLE_WARN, `rq query INVALIDATE ${clip(event.query.queryKey)}`);
        } else if (event.action?.type === 'fetch') {
          log(STYLE_BASE, `rq query FETCH      ${clip(event.query.queryKey)}`);
        }
        break;
      default:
        break;
    }
  });

  qc.getMutationCache().subscribe((event) => {
    const root = keyRoot(event?.mutation?.options?.mutationKey);
    if (!root || !APPT_KEY_ROOTS.has(root)) return;

    switch (event.type) {
      case 'added':
        log(STYLE_WARN, `rq mutation ADDED   ${clip(event.mutation.options.mutationKey)}`);
        break;
      case 'updated':
        if (event.action?.type === 'success') {
          log(STYLE_OK, `rq mutation SUCCESS ${clip(event.mutation.options.mutationKey)}`, event.action.data);
        } else if (event.action?.type === 'error') {
          log(STYLE_ERR, `rq mutation ERROR   ${clip(event.mutation.options.mutationKey)}`, event.action.error);
        }
        break;
      default:
        break;
    }
  });

  window.dumpTrace = () => {
    const rows = qc.getQueryCache().getAll()
      .filter((q) => APPT_KEY_ROOTS.has(keyRoot(q.queryKey)))
      .map((q) => ({
        key: JSON.stringify(q.queryKey),
        status: q.state.status,
        fetch: q.state.fetchStatus,
        data: dataSummary(q.state.data),
        updated: q.state.dataUpdatedAt
          ? new Date(q.state.dataUpdatedAt).toISOString().slice(11, 23)
          : '—',
      }));
    console.table(rows);
    return rows;
  };

  log(STYLE_DIM, 'tip: window.dumpTrace() to inspect cache');
}

/* ─────────────── INSTALL ─────────────── */

export function installDebugTrace(queryClient) {
  if (!ENABLED || installed) return;
  installed = true;

  log(STYLE_BASE, 'debug tracer installed');
  log(STYLE_DIM, 'filters: /appointments, /availability, /public/lawyers/*/slots');

  installAxiosTracer();     // ← primary
  installFetchHook();       // ← fallback for any raw fetch
  installQueryClientHook(queryClient);
}