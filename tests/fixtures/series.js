// Synthetic series records for the Phase B tests. Not real series: the ids are made up and no request leaves the machine.
// A series is long-form: it carries an ordered lesson list and links out, so there is no player to block.
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const POLICY = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/series-policy.json'), 'utf8'));
const VIDEOS = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/video-policy.json'), 'utf8'));
const CHECKS = POLICY.review.courseChecks.map(c => c.id);
const vid = n => ('TstSrs' + String(n).padStart(5, '0')).slice(0, 11);
const source = 'ahmad-abdelmoneim';
const channel = VIDEOS.sources.find(s => s.id === source).channels[0];
function lessons(n, count){
  return Array.from({ length: count }, (_, i) => ({ n: i + 1, title: `الدرس ${i + 1} من السلسلة ${n}`, youtube: vid(n * 100 + i), seconds: 1800 + i * 60, watchUrl: `https://www.youtube.com/watch?v=${vid(n * 100 + i)}` }));
}
/* an approved, published series: the owner approved it and every course-level check is recorded */
function published(n, extra = {}){
  const L = extra.lessons || lessons(n, extra.count || 3), total = L.reduce((a, l) => a + l.seconds, 0);
  return {
    id: `series-test-${n}`, type: 'series', category: 'islam', language: 'ar', title: extra.title || `سلسلة تجريبية ${n}`,
    summary: extra.summary || `سلسلة تجريبية رقم ${n} للاختبار: ثلاث محاضرات مرتبة.`, tags: ['video', 'series', source],
    source: `YouTube · ${channel.name}`, author: 'د. أحمد عبد المنعم', license: 'test fixture', difficulty: 1,
    estimatedDuration: total, offlineAvailable: false, relatedItems: [], createdAt: '2026-12-10', updatedAt: '2026-12-10',
    publishedAt: '2026-12-10', publicationStatus: 'published', verificationStatus: 'curated',
    series: {
      sourceId: source, channelId: channel.id, channelName: channel.name, playlistId: 'PLtest0000000000000000000000000000',
      playlistUrl: 'https://www.youtube.com/playlist?list=PLtest0000000000000000000000000000',
      playlistTitle: `سلسلة تجريبية ${n} | د. أحمد عبد المنعم`, track: extra.track || 'character', level: 'beginner',
      completeness: extra.completeness || 'complete', completenessNote: 'اللستة مرقّمة من الأول للآخر في قناة المصدر، ومافيش درس ناقص.',
      attribution: { basis: 'playlist-title', playlistTitle: `سلسلة تجريبية ${n} | د. أحمد عبد المنعم`, evidence: 'كل درس ردّ بسجل oEmbed الخاص به على نفس القناة، وعنوان قائمة التشغيل يسمّي المتحدث.' },
      lessonCount: L.length, totalSeconds: total, lessons: L,
      verification: { checkedAt: '2026-12-10', method: 'قراءة قائمة التشغيل من قناة المصدر ثم سؤال كل درس عن سجله الخاص', lessonsAnswered: L.length, playback: 'unverified', notVerified: 'مفيش درس اتشاف ومفيش وصف اتقرأ، فمافيش أهداف تعليمية مدعيّة.' },
      reviewStatus: 'approved', ownerApproval: { by: 'owner', at: '2026-12-10', checks: Object.fromEntries(CHECKS.map(k => [k, true])), note: 'راجعتها على قائمة التشغيل وهي كده بالترتيب', lessonsWatched: false }
    }
  };
}
/* still waiting for the owner: nothing approved, so the app must not list it anywhere */
function pending(n, extra = {}){
  const it = published(n, extra);
  it.publicationStatus = 'review'; it.verificationStatus = 'needs-review'; delete it.publishedAt;
  it.series.reviewStatus = 'pending'; it.series.ownerApproval = null;
  return it;
}
const h16 = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
/* serve the real manifest with the (empty) series package replaced by `items`, hash recomputed so it verifies */
async function serveSeries(page, items){
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/manifest.json'), 'utf8')), e = m.packages.find(x => x.id === 'series');
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, e.file), 'utf8')); pkg.items = items; const raw = JSON.stringify(pkg); e.sha256 = h16(raw);
  await page.route('**/content/manifest.json*', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(m) }));
  await page.route(`**/${e.file}?*`, r => r.fulfill({ contentType: 'application/json', body: raw }));
}
module.exports = { POLICY, CHECKS, published, pending, serveSeries, vid };
