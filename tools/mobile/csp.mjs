// The Content-Security-Policy of the packaged app (Mobile 1C, SECURITY_PRIVACY.md T2).
//
// The policy is added to the staged index.html only, as a <meta http-equiv> right after <meta charset>, so the web page
// on GitHub Pages is unchanged (ADR 0012 keeps the window.claude host bridge working there, and a page CSP would govern
// whatever that host injects). stage.mjs writes it and validate-stage.mjs recomputes it from the source bytes, so the
// staged index.html is still checked byte for byte: it must equal applyCsp(source), nothing else.
//
// Scripts: 'self' plus a SHA-256 hash of each inline <script> block in index.html (today the window.HAYATI_APP flag
// and the mixed-build guard). The hashes are computed from the source on every stage, so editing either block cannot
// leave a stale hash behind. No 'unsafe-inline' and no 'unsafe-eval' for scripts, ever. An inline event handler
// (onclick=...) or a javascript: URL in index.html cannot be allowed by a hash, so applyCsp refuses the file instead.
//
// Styles: 'unsafe-inline', because the app renders a few hundred style="..." attributes from js/ templates and a hash
// cannot cover an attribute. CSS cannot run script, so this is the usual trade.
//
// Every origin outside the package is listed with the code that needs it (owner decision 8: the packaged app keeps the
// online features it has today). A new online feature needs a line here, or the WebView blocks it; the smoke run
// (tools/mobile/smoke.mjs) reports any violation the app's own pages raise.
import crypto from 'node:crypto';

export const ORIGINS = [
  { origin: 'https://api.open-meteo.com', directives: ['connect-src'], why: 'js/weather.js: the current weather on Today' },
  { origin: 'https://everyayah.com', directives: ['connect-src', 'media-src'], why: 'js/app.js QR_BASE: Quran recitation, fetched into the hayati-quran-audio cache' },
  { origin: 'https://raw.githubusercontent.com', directives: ['connect-src', 'media-src'], why: 'js/app.js ADHKAR_AUDIO_BASE: adhkar audio, streamed or saved for offline' },
  { origin: 'https://i.ytimg.com', directives: ['img-src'], why: 'js/explore.js, js/pause.js: video posters' },
  { origin: 'https://www.youtube-nocookie.com', directives: ['frame-src'], why: 'js/explore.js watchSrc, js/pause.js: the clip player' }
];

const FIXED = {
  'default-src': ["'self'"],
  'script-src': ["'self'"],
  'style-src': ["'self'", "'unsafe-inline'"],
  'img-src': ["'self'", 'data:', 'blob:'],      // data: user photos (PHOTO_RE), blob: mushaf pages from the cache
  'media-src': ["'self'", 'blob:'],              // blob: recitation and adhkar audio played from the cache
  'connect-src': ["'self'"],
  'font-src': ["'self'"],
  'frame-src': [],
  'worker-src': ["'self'"],                      // sw.js
  'manifest-src': ["'self'"],
  'object-src': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'none'"]
};

const INLINE_SCRIPT = /<script\b(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi;

/* The text of every inline <script> block, exactly as the browser hashes it (the bytes between the tags). */
export function inlineScripts(html) {
  return [...html.matchAll(INLINE_SCRIPT)].map(m => m[1]);
}

export const hashOf = body => `'sha256-${crypto.createHash('sha256').update(body, 'utf8').digest('base64')}'`;

/* Problems a hash-based policy cannot cover. Empty means the page can carry the policy. */
export function cspProblems(html) {
  const out = [];
  if (/http-equiv\s*=\s*["']?content-security-policy/i.test(html)) out.push('index.html already declares a Content-Security-Policy; the staging tool owns it');
  const markup = html.replace(INLINE_SCRIPT, '<script></script>'); // script text is not markup
  const handler = markup.match(/<[a-z][^>]*\s(on[a-z]+)\s*=/i);
  if (handler) out.push(`index.html has an inline event handler (${handler[1]}=), which a script hash cannot allow`);
  if (/(?:href|src|action)\s*=\s*["']?\s*javascript:/i.test(markup)) out.push('index.html has a javascript: URL, which a script hash cannot allow');
  if (!/<head\b[^>]*>/i.test(html)) out.push('index.html has no <head>, so there is nowhere to put the policy before the first script');
  return out;
}

export function buildPolicy(html) {
  const d = Object.fromEntries(Object.entries(FIXED).map(([k, v]) => [k, [...v]]));
  for (const h of [...new Set(inlineScripts(html).map(hashOf))]) d['script-src'].push(h);
  for (const o of ORIGINS) for (const k of o.directives) if (!d[k].includes(o.origin)) d[k].push(o.origin);
  for (const k of Object.keys(d)) if (!d[k].length) d[k] = ["'none'"];
  return Object.entries(d).map(([k, v]) => `${k} ${v.join(' ')}`).join('; ');
}

/* The staged index.html: the source with the policy inserted before anything that could load or run. Deterministic:
   the same source always gives the same bytes. Throws if the page cannot carry the policy. */
export function applyCsp(html) {
  const problems = cspProblems(html);
  if (problems.length) throw new Error(problems.join('; '));
  const tag = `<meta http-equiv="Content-Security-Policy" content="${buildPolicy(html)}">`;
  const charset = html.match(/<meta\s+charset\s*=\s*["']?[^"'>\s]+["']?\s*\/?>/i);
  if (charset) { const at = charset.index + charset[0].length; return html.slice(0, at) + '\n' + tag + html.slice(at); }
  const head = html.match(/<head\b[^>]*>/i);
  const at = head.index + head[0].length;
  return html.slice(0, at) + tag + html.slice(at);
}

/* The staged bytes of a file: index.html carries the policy, every other file is copied as it is. */
export function stagedBytes(rel, buf) {
  return rel === 'index.html' ? Buffer.from(applyCsp(buf.toString('utf8')), 'utf8') : buf;
}
