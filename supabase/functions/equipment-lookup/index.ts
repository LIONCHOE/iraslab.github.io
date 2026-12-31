// Run the isolated PC preview from the site root with Node 22.17 or newer:
// node --experimental-strip-types supabase/functions/equipment-lookup/index.ts --local [--photos <private directory>]
// In self-hosted Supabase, use the normal functions gateway, with the caller's session.
// Do not expose the unauthenticated loopback preview as a network service.
const production = 'https://iras.postech.ac.kr';
const local = 'http://127.0.0.1:18764';
const agent = 'IRAS-EquipmentLookup/1.0 (http://iras.postech.ac.kr/)';
const brands: Record<string, string[]> = {
  'Texas Instruments': ['www.ti.com', 'ti.com'],
  Keysight: ['www.keysight.com', 'helpfiles.keysight.com', 'keysight.com'],
  Arduino: ['docs.arduino.cc', 'www.arduino.cc', 'store.arduino.cc'],
  'Raspberry Pi': ['www.raspberrypi.com', 'raspberrypi.com'],
  Tektronix: ['www.tek.com', 'www.tek.com.cn', 'download.tek.com'],
  Rigol: ['www.rigol.com', 'rigol.com', 'int.rigol.com', 'download.rigol.com'],
  'Rohde & Schwarz': ['www.rohde-schwarz.com'],
  Anritsu: ['www.anritsu.com'],
  'Analog Devices': ['www.analog.com', 'analog.com'],
  Fluke: ['www.fluke.com', 'fluke.com'],
};
type Photo = {
  uri: string;
  url: string;
  name: string;
  license?: string;
  licenseUrl?: string;
  origin?: 'manufacturer' | 'private';
};
type Match = {
  maker: string;
  code: string;
  url: string;
  photo?: Photo;
  candidates?: string[];
  incomplete?: boolean;
};
type Hit = { id: string; label: string };
const cache = new Map<string, { until: number; value: Match }>();
const normalize = (s: string) => s.toUpperCase().replace(/\s+/g, ' ').trim();

// Only openly licensed manufacturer documentation. No scraping or arbitrary URL fetches.
const repos = new Map([
  ['Arduino', 'arduino/docs-content/main'],
  ['Raspberry Pi', 'raspberrypi/documentation/master'],
]);
type Catalog = Map<string, { path: string; url: string }>;
const indexes = new Map<string, { until: number; files: Promise<Catalog> }>();
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/\+/g, ' plus ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
async function loadIndex(repo: string): Promise<Catalog> {
  const [org, project, branch] = repo.split('/');
  const response = await fetch(
    'https://api.github.com/repos/' + org + '/' + project + '/git/trees/' + branch + '?recursive=1',
    { headers: { 'User-Agent': agent }, redirect: 'error', signal: AbortSignal.timeout(6000) },
  );
  if (!response.ok) throw Error('index');
  const data = await response.json();
  if (data.truncated || !/^[a-f0-9]{40}$/.test(data.sha)) throw Error('incomplete index');
  const files: Catalog = new Map();
  for (const { path, size } of data.tree) {
    if (!size || size > 8000000) continue;
    const board = path.match(
      /^content\/hardware\/[\w.-]+\/boards\/([a-z0-9-]+)\/datasheet\/assets\/featured\.(?:png|jpg)$/,
    );
    const pi = path.match(
      /^documentation\/asciidoc\/computers\/raspberry-pi\/images\/((?:zero|pico|[1-9]|cm[1-9])(?:-[a-z0-9]+)*)\.(?:jpg|png)$/,
    );
    if (org === 'arduino' && board)
      files.set(board[1], { path, url: 'https://docs.arduino.cc/hardware/' + board[1] });
    if (org === 'raspberrypi' && pi)
      files.set(pi[1], {
        path,
        url: 'https://www.raspberrypi.com/documentation/computers/raspberry-pi.html',
      });
  }
  return files;
}
async function manufacturer(maker: string, code: string): Promise<Match | undefined> {
  const repo = repos.get(maker);
  if (!repo) return;
  const key = slug(code).replace(/^uno-r3$/, 'uno-rev3');
  let index = indexes.get(repo);
  if (!index || index.until < Date.now()) {
    index = { until: Date.now() + 3600000, files: loadIndex(repo) };
    indexes.set(repo, index);
    index.files.catch(() => indexes.delete(repo));
  }
  const file = (await index.files).get(key);
  if (!file) return;
  const url = 'https://github.com/' + repo.replace(/\/([^/]+)$/, '/blob/$1') + '/' + file.path;
  return {
    maker,
    code,
    url: file.url,
    photo: {
      uri: 'https://raw.githubusercontent.com/' + repo + '/' + file.path,
      url,
      name: maker,
      origin: 'manufacturer',
      license: 'CC BY-SA 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    },
  };
}

// Optional, private preview collection. Read only an exact manufacturer/model image, never list the folder.
let localPhoto: ((maker: string, code: string) => Promise<Photo | undefined>) | undefined;

const retryAt = new Map<string, number>();
async function query(
  site: 'www.wikidata.org' | 'commons.wikimedia.org',
  params: Record<string, string>,
  signal: AbortSignal,
) {
  if ((retryAt.get(site) || 0) > Date.now()) throw Error('provider busy');
  const url = new URL('https://' + site + '/w/api.php');
  url.search = new URLSearchParams({ ...params, format: 'json', formatversion: '2' }).toString();
  const response = await fetch(url, { headers: { 'User-Agent': agent }, redirect: 'error', signal });
  if (response.status === 429 || response.status === 503) retryAt.set(site, Date.now() + 60000);
  if (!response.ok) throw new Error('provider');
  const data = await response.json();
  if (data.error?.code === 'cirrussearch-too-busy-error') retryAt.set(site, Date.now() + 30000);
  if (data.error) throw new Error('provider');
  return data;
}
async function imageInfo(file: string, signal: AbortSignal): Promise<Photo | undefined> {
  if (!/\.(jpe?g|png|webp)$/i.test(file) || file.includes('|')) return;
  const data = await query(
    'commons.wikimedia.org',
    {
      action: 'query',
      titles: 'File:' + file,
      prop: 'imageinfo',
      iiprop: 'url|extmetadata|mime|size',
      iiextmetadatafilter: 'Artist|Attribution|LicenseShortName|LicenseUrl|Restrictions',
    },
    signal,
  );
  const item = data.query?.pages?.[0]?.imageinfo?.[0];
  const meta = item?.extmetadata;
  if (
    !meta ||
    meta.Restrictions?.value ||
    item.size > 8000000 ||
    item.width * item.height > 36000000 ||
    !['image/jpeg', 'image/png', 'image/webp'].includes(item.mime)
  )
    return;
  const name = (meta.Attribution?.value || meta.Artist?.value || '').replace(/<[^>]+>/g, '').trim();
  const license = meta.LicenseShortName?.value;
  const licenseUrl = meta.LicenseUrl?.value;
  if (
    !name ||
    name.length > 140 ||
    !/^CC (BY(-SA)?|0) [1-4]\.0$/.test(license) ||
    !/^https:\/\/creativecommons\.org\/(licenses\/by(-sa)?|publicdomain\/zero)\/[1-4]\.0\/?$/.test(licenseUrl)
  )
    return;
  const photo = new URL(item.url);
  if (
    photo.origin !== 'https://upload.wikimedia.org' ||
    !photo.pathname.startsWith('/wikipedia/commons/') ||
    !item.descriptionurl.startsWith('https://commons.wikimedia.org/wiki/File:')
  )
    return;
  return { uri: photo.origin + photo.pathname, url: item.descriptionurl, name, license, licenseUrl };
}

// Normalize separators and photo suffixes without confusing a different model or revision.
async function exactPhoto(label: string, signal: AbortSignal) {
  const data = await query(
    'commons.wikimedia.org',
    {
      action: 'query',
      list: 'search',
      srnamespace: '6',
      srsearch: label,
      srlimit: '8',
      srprop: '',
    },
    signal,
  );
  const target = slug(label);
  const files: string[] = (data.query?.search || [])
    .map((item: { title: string }) => item.title.replace(/^File:/, ''))
    .filter((name: string) => {
      const base = slug(name.replace(/\.[^.]+$/, '')).replace(/^\d{4,}-/, '');
      return (
        base === target ||
        (base.startsWith(target + '-') &&
          /^(?:front|top|angled|board|photo|0[1-9])$/.test(base.slice(target.length + 1)))
      );
    });
  for (const file of files.slice(0, 3)) {
    const photo = await imageInfo(file, signal).catch(() => undefined);
    if (photo) return photo;
  }
}

async function find(maker: string, code: string): Promise<Match> {
  const label = maker + ' ' + code;
  const key = normalize(label);
  const privatePhoto = await localPhoto?.(maker, code);
  if (privatePhoto) return { maker, code, url: '', photo: privatePhoto };
  const cached = cache.get(key);
  if (cached && cached.until > Date.now()) return cached.value;
  const primary = await manufacturer(maker, code).catch(() => undefined);
  if (primary) return primary;
  const signal = AbortSignal.timeout(repos.has(maker) ? 4200 : 8500);
  const result: Match = { maker, code, url: '' };
  let incomplete = false;
  let fallback = true;
  try {
    const data = await query(
      'www.wikidata.org',
      { action: 'wbsearchentities', search: label, language: 'en', limit: '6' },
      signal,
    );
    const hits: Hit[] = (data.search || []).filter(
      (hit: Hit) => /^Q\d+$/.test(hit.id) && typeof hit.label === 'string',
    );
    const matches = hits.filter((h) => normalize(h.label) === key);
    fallback = matches.length <= 1;
    if (matches.length === 1) {
      const id = matches[0].id;
      const details = await query(
        'www.wikidata.org',
        { action: 'wbgetentities', ids: id, props: 'claims' },
        signal,
      );
      const claims = details.entities?.[id]?.claims || {};
      const statements = (prop: string): string[] =>
        (claims[prop] || [])
          .filter((s: { rank: string }) => s.rank !== 'deprecated')
          .map((s: { mainsnak: { datavalue?: { value: unknown } } }) => s.mainsnak.datavalue?.value)
          .filter((v: unknown) => typeof v === 'string');
      // Only use a manufacturer's product page. Never fetch URLs returned by search.
      for (const value of statements('P856')) {
        if (!URL.canParse(value)) continue;
        const page = new URL(value);
        if (
          page.protocol === 'https:' &&
          brands[maker].includes(page.hostname) &&
          !page.username &&
          !page.password &&
          !page.port &&
          !page.search &&
          page.pathname.length > new URL(result.url || production).pathname.length
        )
          result.url = page.href;
      }
      const file = statements('P18')[0];
      if (file) result.photo = await imageInfo(file, signal).catch(() => undefined);
    } else if (!matches.length) {
      result.candidates = hits
        .filter((h) => normalize(h.label).startsWith(key + ' ') && h.label.length <= 52)
        .map((h) => h.label)
        .slice(0, 3);
    }
  } catch {
    incomplete = true;
  }
  if (!result.photo && fallback && !result.candidates?.length)
    result.photo = await exactPhoto(label, signal).catch(() => {
      incomplete = true;
      return undefined;
    });
  // A busy image search must not discard links or model suggestions from the other provider.
  if (incomplete) {
    result.incomplete = true;
    return result;
  }
  if (cache.size >= 128) cache.delete(cache.keys().next().value!);
  cache.set(key, { value: result, until: Date.now() + (result.url && result.photo ? 3600000 : 60000) });
  return result;
}

const attempts = new Map<string, number[]>();
async function lookup(request: Request, origin: string, user: string) {
  const reply = (data: unknown, status = 200) =>
    Response.json(data, {
      status,
      headers: {
        'Access-Control-Allow-Origin': origin,
        'Cache-Control': 'no-store',
      },
    });
  if (
    request.method !== 'POST' ||
    request.headers.get('origin') !== origin ||
    request.headers.get('content-type') !== 'application/json'
  )
    return reply({}, 403);
  const reader = request.body?.getReader();
  if (!reader) return reply({}, 400);
  let length = 0;
  let raw = '';
  const decoder = new TextDecoder();
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    length += chunk.value.length;
    if (length > 512) {
      await reader.cancel();
      return reply({}, 413);
    }
    raw += decoder.decode(chunk.value, { stream: true });
  }
  let body;
  try {
    body = JSON.parse(raw + decoder.decode());
  } catch {
    return reply({}, 400);
  }
  if (
    !body ||
    typeof body.maker !== 'string' ||
    !Object.hasOwn(brands, body.maker) ||
    typeof body.code !== 'string' ||
    !/^[a-z0-9][a-z0-9 .+-]{0,35}$/i.test(body.code) ||
    (!/\d/.test(body.code) &&
      !['Arduino', 'Raspberry Pi'].includes(body.maker) &&
      !(body.maker === 'Analog Devices' && /^ADALM-[A-Z]+$/i.test(body.code))) ||
    Object.keys(body).length !== 2
  )
    return reply({}, 400);
  const now = Date.now();
  const recent = (attempts.get(user) || []).filter((t) => t > now - 60000);
  if (recent.length >= 24) return reply({}, 429);
  attempts.set(user, [...recent, now]);
  try {
    return reply(await find(body.maker, body.code));
  } catch {
    return reply({}, 503);
  }
}

// The edge runtime authenticates before using either the cache or the provider.
async function edge(request: Request) {
  const headers = {
    'Access-Control-Allow-Origin': production,
    'Access-Control-Allow-Methods': 'POST,OPTIONS',
    'Access-Control-Allow-Headers': 'authorization,apikey,content-type,x-client-info',
  };
  if (request.headers.get('origin') !== production) return new Response(null, { status: 403 });
  if (request.method === 'OPTIONS') return new Response(null, { headers });
  const authorization = request.headers.get('authorization');
  if (!authorization?.startsWith('Bearer ')) return new Response(null, { status: 401, headers });
  const base = Deno.env.get('SUPABASE_URL');
  const apikey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!base || !apikey) return new Response(null, { status: 503, headers });
  try {
    const options = { headers: { authorization, apikey }, signal: AbortSignal.timeout(4000) };
    const account = await fetch(base + '/auth/v1/user', options);
    if (!account.ok) return new Response(null, { status: 403, headers });
    const user = await account.json();
    if (!user.id || user.is_anonymous) return new Response(null, { status: 403, headers });
    const role = await fetch(base + '/rest/v1/rpc/resource_role', {
      ...options,
      method: 'POST',
      body: '{}',
      headers: { ...options.headers, 'Content-Type': 'application/json' },
    });
    if (!role.ok || !['manager', 'owner'].includes(await role.json()))
      return new Response(null, { status: 403, headers });
    return await lookup(request, production, user.id);
  } catch {
    return new Response(null, { status: 503, headers });
  }
}

// Local-only preview: serve just the resources app and its explicit public assets.
async function preview() {
  const { createServer } = await import('node:http');
  const { readFile } = await import('node:fs/promises');
  const root = new URL('../../../', import.meta.url);
  // Explicit opt-in. This collection is never included in the public Pages build or Edge responses.
  const option = process.argv.indexOf('--photos');
  if (option >= 0 && process.argv[option + 1]) {
    const { join } = await import('node:path');
    const { lstat } = await import('node:fs/promises');
    const directory = process.argv[option + 1];
    localPhoto = async (maker, code) => {
      const brand = maker === 'Texas Instruments' ? 'TI' : maker;
      const stem = brand + '-' + code.toUpperCase();
      if (!/^[A-Za-z0-9 &+-]{2,80}$/.test(stem)) return;
      for (const suffix of ['.png', '.jpg', '.webp', '-Angled.png', '-Front.jpg']) {
        const file = join(directory, stem + suffix);
        const meta = await lstat(file).catch(() => null);
        if (!meta?.isFile() || meta.size > 5000000) continue;
        const bytes = await readFile(file);
        const mime = suffix.endsWith('.jpg') ? 'jpeg' : suffix.endsWith('.webp') ? 'webp' : 'png';
        return {
          origin: 'private',
          uri: 'data:image/' + mime + ';base64,' + bytes.toString('base64'),
          name: maker,
          url: '',
        };
      }
    };
  }
  const types: Record<string, string> = {
    js: 'text/javascript',
    css: 'text/css',
    html: 'text/html',
    json: 'application/json',
    png: 'image/png',
    jpg: 'image/jpeg',
    svg: 'image/svg+xml',
    webp: 'image/webp',
    woff2: 'font/woff2',
  };
  const allowed =
    /^\/(resources\/(index\.html|equipment-samples\.json|(equipment|resources)\.(js|css)|(demo|library)\.js)|branding\.css|iras-logo\.svg|postech-(logo\.(svg|png)|wordmark\.jpg)|_astro\/(BaseLayout\.[\w-]+\.css|logo-source\.[\w-]+\.webp|[\w.-]+\.woff2))$/;
  const server = createServer(async (req, res) => {
    try {
      if (req.headers.host !== new URL(local).host) {
        res.writeHead(403).end();
        return;
      }
      const path = new URL(req.url || '/', local).pathname;
      if (req.method === 'GET') {
        if (path === '/') {
          res.writeHead(302, { location: '/resources/' }).end();
          return;
        }
        if (path === '/favicon.ico') {
          res.writeHead(204).end();
          return;
        }
        const file = path === '/resources/' ? path + 'index.html' : path;
        if (!allowed.test(file)) {
          res.writeHead(404).end();
          return;
        }
        const data = await readFile(new URL(file.slice(1), root));
        res
          .writeHead(200, { 'Content-Type': types[file.split('.').pop()!], 'Cache-Control': 'no-store' })
          .end(data);
        return;
      }
      if (path !== '/functions/v1/equipment-lookup' || req.method !== 'POST') {
        res.writeHead(404).end();
        return;
      }
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 512) {
          res.writeHead(413).end();
          return;
        }
      }
      const request = new Request(local + path, {
        method: 'POST',
        body,
        headers: {
          origin: req.headers.origin || '',
          'content-type': req.headers['content-type'] || '',
        },
      });
      const result = await lookup(request, local, 'preview');
      res
        .writeHead(result.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
        .end(await result.text());
    } catch {
      res.writeHead(500).end();
    }
  });
  server.listen(18764, '127.0.0.1', () => console.log('장비 조회 시험 주소', local + '/resources/'));
}
if (typeof Deno !== 'undefined') Deno.serve(edge);
else if (process.argv.includes('--local')) void preview();
