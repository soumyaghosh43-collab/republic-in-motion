// Fetches Indian politics headlines from public RSS feeds and writes data/headlines.json.
// Zero dependencies — runs on Node 18+ (global fetch). Used by the daily GitHub Action.
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const FEEDS = [
  { source: 'The Hindu', url: 'https://www.thehindu.com/news/national/feeder/default.rss' },
  { source: 'Indian Express', url: 'https://indianexpress.com/section/political-pulse/feed/' },
  { source: 'Hindustan Times', url: 'https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml' },
  { source: 'NDTV', url: 'https://feeds.feedburner.com/ndtvnews-india-news' },
];

const KEYWORDS = /\b(BJP|Congress|AAP|TMC|DMK|TVK|parliament|lok sabha|rajya sabha|election|poll|minister|chief minister|CM|PM Modi|cabinet|opposition|INDIA bloc|NDA|bill|delimitation|governor|assembly|supreme court|ECI|vote|party|MP|MLA)\b/i;

const MAX_ITEMS = 30;
const OUT = fileURLToPath(new URL('../data/headlines.json', import.meta.url));

const decode = (s) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .trim();

const tag = (xml, name) => {
  const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i'));
  return m ? decode(m[1]) : '';
};

async function readFeed({ source, url }) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; IndiaPoliticsTimeline/1.0)' },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`${source}: HTTP ${res.status}`);
  const xml = await res.text();
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].map(([item]) => ({
    title: tag(item, 'title'),
    link: tag(item, 'link'),
    source,
    date: new Date(tag(item, 'pubDate') || Date.now()).toISOString(),
  }));
}

const results = await Promise.allSettled(FEEDS.map(readFeed));
const seen = new Set();
const items = results
  .flatMap((r, i) => {
    if (r.status === 'rejected') console.warn(`skip ${FEEDS[i].source}: ${r.reason.message}`);
    return r.status === 'fulfilled' ? r.value : [];
  })
  .filter((it) => it.title && it.link.startsWith('http') && KEYWORDS.test(it.title))
  .filter((it) => {
    const key = it.title.toLowerCase().replace(/\W+/g, '').slice(0, 60);
    return seen.has(key) ? false : seen.add(key);
  })
  .sort((a, b) => b.date.localeCompare(a.date))
  .slice(0, MAX_ITEMS);

if (items.length === 0) {
  // Keep the previous file rather than publishing an empty feed.
  console.error('No headlines fetched; leaving existing headlines.json untouched.');
  process.exit(0);
}

await writeFile(OUT, JSON.stringify({ fetchedAt: new Date().toISOString(), items }, null, 2) + '\n');
console.log(`Wrote ${items.length} headlines to data/headlines.json`);
