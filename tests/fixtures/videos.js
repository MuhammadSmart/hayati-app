// Synthetic video records for the video-policy tests (policy v2). Not real clips: the ids are made up, and
// i.ytimg.com / youtube-nocookie requests are answered locally by blockYouTube(), so nothing leaves the machine.
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const POLICY = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/video-policy.json'), 'utf8'));
const CHECKS = Object.keys(POLICY.requiredChecks);
const CH = Object.fromEntries(POLICY.sources.map(s => [s.id, s.channels[0]]));
const vid = n => ('TstVid' + String(n).padStart(5, '0')).slice(0, 11);
function approved(n, speaker = 'amjad-samir', extra = {}){
  const c = CH[speaker], dur = 75 + (n % 5) * 30 /* inside the 1 to 10 minute default view, so a plain fixture shows without widening */, topics = extra.topics || [['self', 'family', 'parenting', 'islam', 'communication'][n % 5]];
  return {
    id: `vid-${vid(n)}`, type: 'video', category: 'video', language: 'ar', title: extra.title || `مقطع تجريبي ${n}`, summary: '', tags: ['video', speaker],
    source: `YouTube · ${c.name}`, author: speaker, license: 'test fixture', difficulty: 1, estimatedDuration: dur, offlineAvailable: false, relatedItems: [],
    createdAt: '2026-12-05', updatedAt: '2026-12-05', publishedAt: '2026-12-05', publicationStatus: 'published', verificationStatus: 'curated',
    video: Object.assign({ youtube: vid(n), channel: c.name, channelId: c.id, speaker, sourceChannel: c.handle, sourceUrl: `https://www.youtube.com/watch?v=${vid(n)}`,
      durationSeconds: dur, topic: topics[0], topics, reviewStatus: 'approved', reviewedAt: '2026-12-05', reviewedBy: 'test fixture', reviewMethod: 'review-page', endedSeen: true, checkedAt: '2026-12-05' },
      Object.fromEntries(CHECKS.map(k => [k, true])), extra.video || {})
  };
}
/* a clip still waiting for review: every check unknown */
function pending(n, speaker = 'yasser-alhazimi'){
  const it = approved(n, speaker, { title: `مقطع لسه ما اتراجعش ${n}` });
  Object.assign(it.video, Object.fromEntries(CHECKS.map(k => [k, null])), { reviewStatus: 'pending', reviewedAt: null, reviewedBy: null }); return it;
}
/* a clip in the 3.1 shape (no review fields at all), as an old cached package or last-known-good copy would have it */
function oldStyle(n){
  return { id: `vid-${vid(n)}`, type: 'video', category: 'video', language: 'ar', title: `مقطع من الكتالوج القديم ${n}`, summary: '', tags: ['science'], source: 'YouTube · Old channel',
    estimatedDuration: 60, verificationStatus: 'curated', publicationStatus: 'published', offlineAvailable: false, relatedItems: [], video: { youtube: vid(n), channel: 'Old channel', topic: 'science', checkedAt: '2026-12-05' } };
}
const h16 = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
/* serve the real manifest with the videos package replaced by `items` (hash recomputed so it verifies) */
async function serveVideos(page, items){
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/manifest.json'), 'utf8')), e = m.packages.find(x => x.id === 'videos');
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, e.file), 'utf8')); pkg.items = items; const raw = JSON.stringify(pkg); e.sha256 = h16(raw);
  await page.route('**/content/manifest.json*', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(m) }));
  await page.route(`**/${e.file}?*`, r => r.fulfill({ contentType: 'application/json', body: raw }));
}
const GIF = Buffer.from('R0lGODlhAQABAAAAACw=', 'base64');
async function blockYouTube(page){
  await page.route(/i\.ytimg\.com|youtube-nocookie\.com|youtube\.com/, r => r.request().resourceType() === 'image' ? r.fulfill({ contentType: 'image/gif', body: GIF }) : r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>player</title>' }));
}
module.exports = { POLICY, CHECKS, approved, pending, oldStyle, serveVideos, blockYouTube, vid };
