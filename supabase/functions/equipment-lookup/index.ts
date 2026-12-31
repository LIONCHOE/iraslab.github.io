// Run the isolated PC preview from the site root with Node 22.17 or newer:
// node --experimental-strip-types supabase/functions/equipment-lookup/index.ts --local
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
  Tektronix: ['www.tek.com', 'www.tek.com.cn'],
  Rigol: ['www.rigol.com', 'rigol.com'],
  'Analog Devices': ['www.analog.com', 'analog.com'],
  Fluke: ['www.fluke.com', 'fluke.com'],
};
type Photo = { uri: string; url: string; name: string; license: string; licenseUrl: string };
type Match = { maker: string; code: string; url: string; photo?: Photo; candidates?: string[] };
type Hit = { id: string; label: string };
const cache = new Map<string, { until: number; value: Match }>();
const normalize = (s: string) => s.toUpperCase().replace(/\s+/g, ' ').trim();

async function query(
  site: 'www.wikidata.org' | 'commons.wikimedia.org',
  params: Record<string, string>,
  signal: AbortSignal,
) {
  const url = new URL('https://' + site + '/w/api.php');
  url.search = new URLSearchParams({ ...params, format: 'json', formatversion: '2' }).toString();
  const response = await fetch(url, { headers: { 'User-Agent': agent }, redirect: 'error', signal });
  if (!response.ok) throw new Error('provider');
  const data = await response.json();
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

// Some instruments have a Commons file but no Wikidata entity with a product image.
// Accept only a unique, exact filename. E.g. a teardown or another revision is not interchangeable.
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
  const files = (data.query?.search || [])
    .map((item: { title: string }) => item.title.replace(/^File:/, ''))
    .filter(
      (name: string) => normalize(name.replace(/\.[^.]+$/, '').replaceAll('_', ' ')) === normalize(label),
    );
  return files.length === 1 ? imageInfo(files[0], signal) : undefined;
}

async function find(maker: string, code: string): Promise<Match> {
  const label = maker + ' ' + code;
  const key = normalize(label);
  const cached = cache.get(key);
  if (cached && cached.until > Date.now()) return cached.value;
  const signal = AbortSignal.timeout(9000);
  const data = await query(
    'www.wikidata.org',
    { action: 'wbsearchentities', search: label, language: 'en', limit: '6' },
    signal,
  );
  const hits: Hit[] = (data.search || []).filter(
    (hit: Hit) => /^Q\d+$/.test(hit.id) && typeof hit.label === 'string',
  );
  const matches = hits.filter((h) => normalize(h.label) === key);
  const result: Match = { maker, code, url: '' };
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
  if (!result.photo && matches.length <= 1 && !result.candidates?.length)
    result.photo = await exactPhoto(label, signal).catch(() => undefined);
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
    !/\d/.test(body.code) ||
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
