'use strict';

const $ = (s) => document.querySelector(s);
const content = $('#content'),
  modal = $('dialog'),
  menu = $('#mobile-menu');
const shortTitles = new Map([
  ['신입생 연구실 생활 안내서', '생활 안내서'],
  ['연구 환경 설정 가이드', '환경 설정'],
  ['세미나 발표 양식', '세미나 양식'],
  ['Radar Fundamentals', '레이더 기초'],
]);
const icons = {
  open: 'M6 18 18 6M7 6h11v11',
  close: 'M5 5l14 14M19 5 5 19',
  folder: 'M2 6a2 2 0 0 1 2-2h5l2.5 3H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2ZM2 10h20',
  chevron: 'm5 9 7 7 7-7',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  person: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 8 0 0 1 16 0',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  plus: 'M5 12h14M12 5v14',
};
const icon = (k) =>
  `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]}"/></svg>`;
const esc = (t) =>
  String(t)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const roleNames = { owner: '계정 관리자', manager: '자료실 관리자', member: '구성원' };
// Keep rules in the existing bundle. Personal Pages only publishes listed resource files.
// File checks always stay local. Only a parsed equipment model can trigger a product lookup.
const documentRules = (() => {
  const ks = 'Keysight';
  const ti = 'Texas Instruments';
  const domains = new Map([
    [ti, ['ti.com', 'www.ti.com']],
    [ks, ['keysight.com', 'www.keysight.com', 'helpfiles.keysight.com']],
    ['Arduino', ['docs.arduino.cc', 'www.arduino.cc', 'store.arduino.cc']],
    ['Raspberry Pi', ['www.raspberrypi.com', 'raspberrypi.com']],
    ['Tektronix', ['www.tek.com', 'www.tek.com.cn', 'download.tek.com']],
    ['Rigol', ['www.rigol.com', 'rigol.com', 'int.rigol.com', 'download.rigol.com']],
    ['Rohde & Schwarz', ['www.rohde-schwarz.com']],
    ['Anritsu', ['www.anritsu.com']],
    ['Analog Devices', ['www.analog.com', 'analog.com']],
    ['Fluke', ['www.fluke.com', 'fluke.com']],
  ]);
  const search = {
    [ks]: 'https://www.keysight.com/us/en/support.html',
    [ti]: 'https://www.ti.com/sitesearch/en-us/docs/universalsearch.tsp?searchTerm=',
  };
  // Photo numbers refer to the existing credited examples in equipment-samples.json.
  const keysight = (code, photo, slug) => ({
    maker: ks,
    code,
    photo,
    links: [
      ['데이터시트 · 기술지원', 'https://www.keysight.com/us/en/support/' + code + '/' + slug + '.html'],
      ...(code === 'E5063A'
        ? [
            [
              '사용 설명서',
              'https://helpfiles.keysight.com/csg/e5063a/product_information/documentations.htm',
            ],
          ]
        : []),
    ],
  });
  const board = (code, photo) => ({
    maker: ti,
    code,
    photo,
    links: [['제품 사진 · 기술문서', 'https://www.ti.com/tool/' + code]],
  });
  const catalog = [
    keysight('E5063A', 0, 'e5063a-ena-vector-network-analyzer'),
    keysight('N5172B', 1, 'exg-x-series-rf-vector-signal-generator-9-khz-6-ghz'),
    keysight('N9020B', 2, 'n9020b-mxa-signal-analyzer-multi-touch-10-hz-50-ghz'),
    keysight('DSOX1204G', 3, 'oscilloscope-70-100-200-mhz-4-analog-channels-waveform-generator'),
    keysight('E36311A', 5, '80w-triple-output-power-supply-6v-5a-25v-1a'),
    board('IWR6843ISK', 4),
    board('IWR1843BOOST'),
    board('AWR1843BOOST'),
    board('AWR2243BOOST'),
    keysight('N9000B', undefined, 'cxa-signal-analyzer-multi-touch-9-khz-26-5-ghz'),
  ];
  // Published product or series documentation. These links do not imply permission to embed images.
  const references = [
    ['Tektronix', 'TDS2024B', 'https://download.tek.com/manual/071181702web.pdf'],
    ['Tektronix', 'MSO44B', 'https://download.tek.com/datasheet/4SeriesBMSO-Datasheet-EN-48W740160.pdf'],
    ['Tektronix', 'TBS1052C', 'https://download.tek.com/datasheet/TBS1000C-Datasheet.pdf'],
    ['Rigol', 'DS1054Z', 'https://int.rigol.com/Images/DS1000ZDataSheetEN_tcm7-3026_tcm7-3026.pdf'],
    [
      'Rigol',
      'DHO804',
      'https://download.rigol.com/en/Manual/Digital%20Oscilloscope/DHO800/DHO800_DataSheet_EN.pdf',
    ],
    [
      'Rohde & Schwarz',
      'FPC1000',
      'https://www.rohde-schwarz.com/us/products/test-and-measurement/benchtop-analyzers/rs-fpc-spectrum-analyzer_63493-542324.html',
    ],
    [
      'Rohde & Schwarz',
      'RTB2004',
      'https://www.rohde-schwarz.com/us/products/test-and-measurement/oscilloscopes/rs-rtb2000-oscilloscope_63493-266306.html',
    ],
    ['Analog Devices', 'AD9361', 'https://www.analog.com/en/products/ad9361.html'],
    [
      'Analog Devices',
      'ADALM-PLUTO',
      'https://www.analog.com/en/resources/evaluation-hardware-and-software/evaluation-boards-kits/ADALM-PLUTO.html',
    ],
    ['Anritsu', 'MS2720T', 'https://www.anritsu.com/en-US/test-measurement/products/ms2720t'],
    ['Anritsu', 'MS2090A', 'https://www.anritsu.com/en-GB/test-measurement/products/ms2090a'],
    ...['87V', '117'].map((code) => [
      'Fluke',
      code,
      'https://www.fluke.com/en-us/product/electrical-testing/digital-multimeters/fluke-' +
        code.toLowerCase(),
    ]),
  ];
  for (const [maker, code, href] of references)
    catalog.push({
      maker,
      code,
      links: [
        [
          href.endsWith('.pdf')
            ? '제조사 시리즈 문서 (PDF)'
            : maker === 'Rohde & Schwarz'
              ? '공식 시리즈 정보'
              : '공식 제품 정보',
          href,
        ],
      ],
    });
  const normalized = (text) => text.normalize('NFKC').toUpperCase();
  function canonical(text) {
    return normalized(text)
      .trim()
      .replace(/\s+/g, ' ')
      .replace(/^TI(?=\s|[\/:-])/, 'TEXAS INSTRUMENTS')
      .replace(/^키사이트/, 'KEYSIGHT')
      .replace(/^텍사스\s*인스트루먼트/, 'TEXAS INSTRUMENTS')
      .replace(/^R\s*&\s*S(?=\s|[\/:-])/, 'ROHDE & SCHWARZ')
      .replace(/^ADI(?=\s)/, 'ANALOG DEVICES')
      .replace(/^아두이노/, 'ARDUINO')
      .replace(/^라즈베리\s*파이/, 'RASPBERRY PI')
      .replace(/^텍트로닉스/, 'TEKTRONIX')
      .replace(/^리골/, 'RIGOL')
      .replace(/^플루크/, 'FLUKE')
      .replace(/^(?:ARDUINO[ _-]*)?UNO[ _-]*R(?:EV)?[ _-]*3$/, 'ARDUINO UNO REV3');
  }
  const modelKey = (text) => canonical(text).replace(/[\s_\/-]+/g, '');
  function equipmentKey(text) {
    const { maker, code } = lookup(text);
    return code ? modelKey(maker + ' ' + code) : modelKey(text);
  }
  function matchesModel(text, term) {
    const key = equipmentKey(term);
    return !!key && equipmentKey(text).includes(key);
  }
  function fileProduct(text) {
    const words = canonical(text.replace(/[_-]+/g, ' '))
      .replace(/[^A-Z0-9가-힣]+/g, ' ')
      .trim();
    const contains = (s) =>
      (' ' + words + ' ').includes(
        ' ' +
          normalized(s)
            .replace(/[^A-Z0-9가-힣]+/g, ' ')
            .trim() +
          ' ',
      );
    const makers = [...domains.keys()].filter((name) => contains(name));
    if (contains('TI') && !makers.includes(ti)) makers.push(ti);
    if (contains('R S') && !makers.includes('Rohde & Schwarz')) makers.push('Rohde & Schwarz');
    if (contains('ADI') && !makers.includes('Analog Devices')) makers.push('Analog Devices');
    const hits = catalog.filter((item) => /[A-Z]/i.test(item.code) && contains(item.code));
    if (hits.length === 1 && (!makers.length || (makers.length === 1 && hits[0].maker === makers[0])))
      return hits[0];
    if (makers.length || hits.length)
      return { maker: makers.length === 1 ? makers[0] : '', restricted: true };
    return {};
  }
  function lookup(text, filename = false) {
    if (filename) return fileProduct(text);
    const key = modelKey(text);
    const known = catalog.find(
      (c) => modelKey(c.maker + ' ' + c.code) === key || (/[a-z]/i.test(c.code) && modelKey(c.code) === key),
    );
    if (known) return known;
    const input = normalized(text).replaceAll('_', ' ');
    const makers = [];
    if (/\bKEYSIGHT(?![A-Z])|키사이트/.test(input)) makers.push(ks);
    if (/(?:^|[^A-Z0-9])TI(?![A-Z0-9])|TEXAS[\s_-]*INSTRUMENTS|텍사스\s*인스트루먼트/.test(input))
      makers.push(ti);
    if (makers.length > 1) return {};
    const maker = makers[0];
    const tokens = input.split(/[^A-Z0-9]+/);
    const matches = catalog.filter(
      (entry) => (entry.maker === ks || entry.maker === ti) && tokens.includes(entry.code),
    );
    const match = matches[0];
    if (matches.length === 1 && (!maker || maker === match.maker)) {
      const compact = input.replace(/[\s_/()-]/g, '');
      const brands =
        match.maker === ks ? ['KEYSIGHT', '키사이트'] : ['TI', 'TEXASINSTRUMENTS', '텍사스인스트루먼트'];
      if (compact === match.code || brands.some((name) => compact === name + match.code)) return match;
    }
    if (!maker) return {};
    const family = maker === ti && /^(TI|TEXAS\s*INSTRUMENTS)\s+MMWAVE$/.test(input.trim());
    return { maker, family, links: [['제조사에서 찾기', search[maker] + (family ? 'mmWave' : '')]] };
  }
  function officialUrl(text, maker) {
    try {
      const url = new URL(text);
      const host = url.hostname;
      const domain = [...domains].find(([, hosts]) => hosts.includes(host))?.[0];
      if (
        !domain ||
        (maker && maker !== domain) ||
        url.protocol !== 'https:' ||
        url.username ||
        url.password ||
        url.port ||
        url.search ||
        url.pathname === '/'
      )
        return '';
      return url.href;
    } catch {
      return '';
    }
  }
  const link = ([label, url]) =>
    '<a data-source target="_blank" rel="noopener noreferrer" href="' +
    esc(url) +
    '">' +
    esc(label) +
    icon('open') +
    '</a>';
  function links(entry, extra = '') {
    const url = officialUrl(extra, entry.maker);
    const list = [...(entry.links || [])];
    if (url && !list.some(([, href]) => href === url)) list.push(['추가 기술자료', url]);
    return list.length ? '<div class="official-links">' + list.map(link).join('') + '</div>' : '';
  }
  function classify(name) {
    const upper = normalized(name);
    const compact = upper.replace(/[\s_.-]/g, '');
    if (
      /CONFIDENTIAL|NONDISCLOSURE|DONOTDISTRIBUTE|PROPRIETARY|RESTRICTED|대외비|기밀|배포금지|비공개|비밀유지/.test(
        compact,
      ) ||
      /(?:^|[^A-Z])NDA(?![A-Z])/.test(upper)
    )
      return { blocked: true, message: '기밀 표시가 있는 파일은 등록할 수 없습니다.' };
    const entry = lookup(name, true);
    const sheet = /DATASHEET|SPECSHEET|데이터시트|데이타시트|사양서/.test(compact);
    const manual = /MANUAL|USERGUIDE|설명서|매뉴얼|사용자가이드/.test(compact);
    if (sheet || entry.maker || entry.restricted) {
      const kind = sheet ? '데이터시트' : manual ? '제조사 설명서' : '제조사 자료';
      return { blocked: true, entry, message: kind + '로 추정됩니다. 파일 대신 제조사 링크를 이용하세요.' };
    }
    return {
      blocked: false,
      message: (manual ? '설명서로 추정됩니다. ' : '') + '파일명만으로 배포 권한을 확인할 수 없습니다.',
    };
  }
  function review(picker, model) {
    const box = document.createElement('div');
    const submit = picker.form.querySelector('button.action:not(.secondary)');
    box.className = 'file-review';
    box.setAttribute('aria-live', 'polite');
    picker.closest('label').after(box);
    const update = () => {
      const file = picker.files[0];
      box.replaceChildren();
      delete box.dataset.blocked;
      submit.disabled = false;
      if (!file) return;
      const result = classify(file.name);
      submit.disabled = result.blocked;
      const entry = result.entry;
      box.dataset.blocked = String(result.blocked);
      box.innerHTML =
        '<strong>파일명 검사</strong> ' +
        esc(result.message) +
        (entry ? links(entry.maker ? entry : lookup(model?.value || '')) : '') +
        (result.blocked
          ? ''
          : '<label><input type="checkbox" required> 직접 작성했거나 공유 허가를 받은 예시 파일입니다.</label>') +
        '<button type="button">선택 해제</button>';
      box.querySelector('button').onclick = () => {
        picker.value = '';
        picker.dispatchEvent(new Event('change'));
        picker.focus();
      };
    };
    picker.addEventListener('change', update);
    return update;
  }
  const localSearch = location.origin === 'http://127.0.0.1:18764';
  // Licensed fallback photos. Manufacturer documentation always takes precedence.
  const examples = [
    {
      maker: 'Raspberry Pi',
      code: '5',
      url: 'https://www.raspberrypi.com/products/raspberry-pi-5/',
      photo: {
        uri: 'https://upload.wikimedia.org/wikipedia/commons/7/7d/23551-raspberry-pi-5.jpg',
        url: 'https://commons.wikimedia.org/wiki/File:23551-raspberry-pi-5.jpg',
        name: 'SparkFun Electronics',
        license: 'CC BY 2.0',
        licenseUrl: 'https://creativecommons.org/licenses/by/2.0',
      },
    },
    {
      maker: 'Arduino',
      code: 'Uno R3',
      url: 'https://docs.arduino.cc/hardware/uno-rev3',
      photo: {
        uri: 'https://upload.wikimedia.org/wikipedia/commons/a/a6/Arduino_Uno_006.jpg',
        url: 'https://commons.wikimedia.org/wiki/File:Arduino_Uno_006.jpg',
        name: 'oomlout',
        license: 'CC BY-SA 2.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.0',
      },
    },
  ];
  // Offline index for Pages. Local lookup also discovers new boards from both manufacturers' live indexes.
  const boardGroups = {
    uno: 'uno-rev3.jpg uno-r4-minima.png uno-r4-wifi.png uno-q.png uno-mini-limited-edition.png',
    mega: 'due.png giga-r1-wifi.png',
    nano: 'nano-33-ble-rev2.jpg nano-33-ble-sense-rev2.jpg nano-33-ble-sense.jpg nano-33-ble.jpg nano-33-iot.jpg nano-esp32.png nano-every.jpg nano-r4.png nano-rp2040-connect.jpg',
    nicla: 'nicla-sense-env.png nicla-sense-me.png nicla-vision.png nicla-voice.png',
    pro: 'portenta-h7.png portenta-x8.png',
  };
  function manufacturerExample({ maker, code }) {
    const key = code
      .toLowerCase()
      .replace(/\+/g, ' plus ')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .replace(/^uno-r3$/, 'uno-rev3');
    let path, repo, url;
    if (maker === 'Arduino') {
      for (const [family, names] of Object.entries(boardGroups)) {
        const file = names.split(' ').find((f) => f.split('.')[0] === key);
        if (!file) continue;
        path =
          'content/hardware/' +
          family +
          '/boards/' +
          key +
          '/datasheet/assets/featured.' +
          file.split('.')[1];
        repo = 'arduino/docs-content/main';
        url = 'https://docs.arduino.cc/hardware/' + key;
      }
    }
    if (maker === 'Raspberry Pi') {
      const file =
        '5.jpg 4-model-b.jpg 3-model-b.jpg 3-model-b-plus.jpg 2-model-b.jpg zero.jpg zero-w.jpg zero-2-w.jpg zero-wh.jpg zero-2-wh.png pico.png pico-w.png pico-2.png pico-2-w.png'
          .split(' ')
          .find((f) => f.split('.')[0] === key);
      if (file) {
        path = 'documentation/asciidoc/computers/raspberry-pi/images/' + file;
        repo = 'raspberrypi/documentation/master';
        url = [
          '5',
          '4-model-b',
          'zero-2-w',
          'zero-w',
          'zero',
          '3-model-b',
          '3-model-b-plus',
          '2-model-b',
        ].includes(key)
          ? 'https://www.raspberrypi.com/products/raspberry-pi-' + key + '/'
          : key.startsWith('pico')
            ? 'https://www.raspberrypi.com/products/raspberry-pi-' + key.replace(/-w$/, '') + '/'
            : 'https://www.raspberrypi.com/documentation/computers/raspberry-pi.html';
      }
    }
    if (!path) return;
    return {
      maker,
      code,
      url,
      photo: {
        origin: 'manufacturer',
        uri: 'https://raw.githubusercontent.com/' + repo + '/' + path,
        name: maker,
        url: 'https://github.com/' + repo.replace(/\/([^/]+)$/, '/blob/$1') + '/' + path,
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      },
    };
  }
  function parseDevice(text) {
    const known = lookup(text);
    if (known.code) return { maker: known.maker, code: known.code };
    const clean = canonical(text);
    const maker = [...domains.keys()].find((name) => clean.startsWith(normalized(name) + ' '));
    if (!maker) return;
    const code = clean.slice(maker.length + 1).replace(/^[/:-]\s*/, '');
    if (
      !/^[a-z0-9][a-z0-9 .+-]{0,35}$/i.test(code) ||
      (!/\d/.test(code) && !['Arduino', 'Raspberry Pi'].includes(maker))
    )
      return;
    if (catalog.some((entry) => modelKey(entry.code) === modelKey(code) && entry.maker !== maker)) return;
    return { maker, code };
  }
  function trustedPhoto(p, device) {
    if (!p || typeof p.uri !== 'string' || typeof p.name !== 'string' || !p.name) return false;
    if (p.origin === 'private')
      return (
        localSearch &&
        p.name === device.maker &&
        /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(p.uri)
      );
    if (!p.license || !p.licenseUrl?.startsWith('https://creativecommons.org/') || !p.url) return false;
    if (p.origin === 'manufacturer') {
      const repo = {
        Arduino: 'arduino/docs-content/main/content/hardware/',
        'Raspberry Pi': 'raspberrypi/documentation/master/documentation/asciidoc/',
      }[device.maker];
      return (
        repo &&
        p.uri.startsWith('https://raw.githubusercontent.com/' + repo) &&
        !p.uri.includes('..') &&
        /\.(jpg|png)$/i.test(p.uri) &&
        p.url ===
          p.uri
            .replace('raw.githubusercontent.com', 'github.com')
            .replace('/main/', '/blob/main/')
            .replace('/master/', '/blob/master/')
      );
    }
    return (
      !p.origin &&
      /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/[\w%./()-]+\.(jpg|jpeg|png|webp)$/i.test(
        p.uri,
      ) &&
      p.url.startsWith('https://commons.wikimedia.org/wiki/File:')
    );
  }
  async function decodePhoto(photo, signal) {
    signal.throwIfAborted();
    const preview = new Image();
    preview.referrerPolicy = 'no-referrer';
    const cancel = () => preview.removeAttribute('src');
    signal.addEventListener('abort', cancel, { once: true });
    try {
      preview.src = photo.uri;
      await preview.decode();
      return true;
    } catch {
      return false;
    } finally {
      signal.removeEventListener('abort', cancel);
    }
  }
  async function findDevice(device, signal) {
    const same = (item) => item?.maker === device.maker && normalized(item.code) === normalized(device.code);
    const known = lookup(device.maker + ' ' + device.code);
    const manufacturer = manufacturerExample(device);
    const fallback = examples.find((item) => item.maker === device.maker &&
      equipmentKey(item.maker + ' ' + item.code) === equipmentKey(device.maker + ' ' + device.code));
    let value,
      failed = false;
    if (localSearch) {
      try {
        const response = await fetch('/functions/v1/equipment-lookup', {
          method: 'POST',
          credentials: 'omit',
          signal,
          redirect: 'error',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(device),
        });
        if (!response.ok) throw Error('provider');
        const hit = await response.json();
        if (same(hit)) {
          value = hit;
          failed = !!hit.incomplete;
        }
      } catch {
        signal.throwIfAborted();
        failed = true;
      }
    }
    const entry = { ...device, ...(known.code ? known : {}), links: known.code ? [...known.links] : [] };
    const sources = [manufacturer, value, fallback];
    for (const item of sources) {
      const url = officialUrl(item?.url, device.maker);
      if (url && !entry.links.length) entry.links.push(['공식 제품 정보', url]);
    }
    // Manual images stay on the equipment record. An automatic lookup never overwrites them.
    const photos = [value?.photo, manufacturer?.photo, fallback?.photo].filter((photo) =>
      trustedPhoto(photo, device),
    );
    const rank = (photo) => (photo.origin === 'private' ? 0 : photo.origin === 'manufacturer' ? 1 : 2);
    const seen = new Set();
    for (const photo of photos.sort((a, b) => rank(a) - rank(b))) {
      if (seen.has(photo.uri) || (entry.photo != null && !photo.origin)) continue;
      seen.add(photo.uri);
      if (await decodePhoto(photo, signal)) {
        entry.source = photo;
        break;
      }
    }
    if (!entry.source && !entry.links.length) {
      if (failed && !value?.candidates?.length) throw Error('조회 지연');
      return {
        candidates: (value?.candidates || [])
          .filter((c) => parseDevice(c)?.maker === device.maker)
          .slice(0, 3),
      };
    }
    return { entry, failed };
  }
  return {
    catalog,
    lookup,
    equipmentKey,
    matchesModel,
    officialUrl,
    links,
    classify,
    review,
    localSearch,
    examples,
    parseDevice,
    findDevice,
  };
})();

// Demo levels govern reading only. Editing is a separate account role.
const readingLevel = { 인턴: 0, 석사과정: 1, 박사과정: 2, 교수: 2, 행정직원: 2 };
const affiliations = Object.keys(readingLevel);
const minLevels = ['인턴 이상', '석사과정 이상', '박사과정 이상'];
function levelField(minimum) {
  return (
    select('minimum', '최소 열람 등급', minLevels, minimum ?? minLevels[2]) +
    '<p class="hint">석사과정은 인턴 자료까지, 박사과정·교수·행정직원은 모든 자료를 볼 수 있습니다.</p>'
  );
}
const juniorAffiliations = ['인턴', '석사과정'];
const seniorAffiliation = (value) => ['박사과정', '교수'].includes(value);
let accountAccess = false;
function affiliationField(value) {
  const options = value ? affiliations : ['소속 미지정', ...affiliations];
  return (
    select('affiliation', '소속', role === 'owner' ? options : juniorAffiliations, value) +
    '<p class="hint">박사과정·교수에게 자료 관리와 인턴·석사과정 계정 관리 권한이 자동으로 부여됩니다.</p>'
  );
}
let refreshId = 0;
let backend,
  role,
  view,
  noticeTimer,
  cat = 'All',
  data = [],
  users = [],
  busy = false;
function notice(t) {
  clearTimeout(noticeTimer);
  $('#toast').textContent = t;
  $('#toast').hidden = false;
  noticeTimer = setTimeout(() => ($('#toast').hidden = true), 4800);
}
function sizeText(bytes) {
  if (bytes < 1024) return bytes + ' B';
  return bytes < 1048576 ? Math.ceil(bytes / 1024) + ' KB' : (bytes / 1048576).toFixed(1) + ' MB';
}
function message(e) {
  if (e?.context?.status === 424)
    return '초대는 전송됐지만 권한 등록에 실패했습니다. 기존 계정 등록을 사용하세요.';
  if (e?.context?.status === 409) return '초대하지 못했습니다. 기존 계정 여부와 메일 전송 한도를 확인하세요.';
  if (e?.code === 'PGRST116') return '다른 곳에서 변경되었거나 권한이 없습니다. 새로고침 후 확인하세요.';
  return e?.hintText || '요청을 처리하지 못했습니다. 연결 상태와 접근 권한을 확인하세요.';
}
function fail(hintText) {
  throw { hintText };
}
async function run(fn) {
  if (busy) return;
  busy = true;
  document.body.setAttribute('aria-busy', 'true');
  try {
    await fn();
  } catch (e) {
    if (modal.open) $('dialog .error').textContent = message(e);
    else notice(message(e));
  } finally {
    busy = false;
    document.body.removeAttribute('aria-busy');
  }
}
function showModal(title, html, submit, save) {
  modal.classList.remove('eq-modal');
  modal.innerHTML = `<form><h2 id="modalTitle">${title}</h2>${html}<p class="error" role="alert"></p><div class="flow"><button type="button" class="action secondary" id="cancel">취소</button><button class="action">${submit}</button></div></form>`;
  $('#cancel').onclick = () => {
    if (!busy) modal.close();
  };
  modal.oncancel = (e) => {
    if (busy) e.preventDefault();
  };
  modal.querySelector('form').onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    run(async () => {
      const ok = await save(fd);
      modal.close();
      await refresh(view);
      if (ok === false) notice('목록 변경은 완료됐습니다. 이전 파일의 저장소 정리를 확인하세요.');
    });
  };
  modal.showModal();
}
function showMenu(open) {
  menu.classList.toggle('hidden', !open);
  $('#nav-toggle').setAttribute('aria-expanded', String(open));
}
$('#nav-toggle').onclick = () => showMenu(menu.classList.contains('hidden'));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') showMenu(false);
});
function demoSignIn() {
  const profiles = backend.profiles();
  const members = profiles.filter((a) => !['admin', 'manager'].includes(a.key));
  const manager = profiles.find((a) => a.key === 'manager');
  const options = members.map((a) => {
    const extra = a.role === 'manager' ? ' · 관리자' : '';
    return `<option value="${esc(a.key)}">${esc(a.affiliation + extra + ' · ' + a.email)}</option>`;
  });
  return `<p>예시 계정을 선택해 소속에 따라 보이는 자료와 장비를 확인하세요.</p>
    ${
      members.length
        ? `<label>구성원 계정<select class="field" id="demo-profile">${options.join('')}</select></label>
    <button class="action" data-login="student">구성원으로 체험</button>`
        : ''
    }
    <div class="demo-actions">
    ${manager ? `<button class="action secondary" data-login="manager">${manager.role === 'manager' ? '자료 관리 체험' : 'manager 계정 체험'}</button>` : ''}
    <button class="action secondary" data-login="admin">계정 관리 체험</button></div>`;
}
function signIn(signedIn) {
  const form = `<form id="login"><label>아이디 또는 이메일<input name="identifier" class="field" autocomplete="username" required></label>
    <label>비밀번호<input name="password" type="password" class="field" autocomplete="current-password" required></label>
    <button class="action">로그인</button><button type="button" class="link" id="forgot">비밀번호 찾기</button></form>`;
  content.innerHTML = `<section class="login">${icon('lock')}<h2>Members only</h2>
    ${
      signedIn
        ? '<p>자료실 권한이 없습니다. 관리자에게 등록을 요청하세요.</p><button class="action" id="logout">로그아웃</button>'
        : resourceDemo
          ? demoSignIn()
          : form
    }</section>`;
  if (!resourceDemo) {
    content.insertAdjacentHTML(
      'beforeend',
      `<div class="heading"><h2 class="title">Public resources</h2></div>
      <input type="hidden" id="q"><div id="rows"></div>`,
    );
    list();
  }
  if ($('#login'))
    $('#login').onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      run(async () => {
        try {
          await backend.login(fd.get('identifier').trim(), fd.get('password'));
        } catch {
          fail('로그인에 실패했습니다. 아이디 또는 이메일과 비밀번호를 확인하세요.');
        }
        await refresh('member');
      });
    };
}
// The equipment editor is available only alongside the in-memory demo backend.
let renderEquipment;
async function loadEquipment() {
  if (!resourceDemo || renderEquipment) return;
  if (typeof createEquipmentDemo !== 'function') await script('./equipment.js');
  const response = await fetch('./equipment-samples.json');
  if (!response.ok) throw Error('equipment samples');
  renderEquipment = createEquipmentDemo(await response.json());
}
function resourceTabs(canEdit, canEditEquipment, badminton) {
  const tabs = [['member', 'Documents']];
  if (resourceDemo) tabs.push(['equipment', 'Equipment']);
  if (canEdit) tabs.push(['manage', '자료 관리']);
  if (resourceDemo && canEditEquipment) tabs.push(['eqadmin', '장비 관리']);
  if (accountAccess) tabs.push(['accounts', '계정 관리']);
  content.insertAdjacentHTML(
    'beforebegin',
    `<nav id="subnav" aria-label="자료실 메뉴" class="container-page resource-tabs">
    ${tabs.map(([id, label]) => `<button data-view="${id}" ${view === id ? 'aria-current="page"' : ''} ${id === 'manage' ? 'class="eq-manage"' : ''}>${label}</button>`).join('')}
  ${badminton ? (resourceDemo
      ? '<button id="league-access">배드민턴 관리</button>'
      : '<a id="league-access" href="../badminton/?organize">배드민턴 관리 ↗</a>') : ''}
  </nav>`,
  );
}
async function refresh(target) {
  document.getElementById('subnav')?.remove();
  const request = ++refreshId;
  role = null;
  accountAccess = false;
  data = [];
  users = [];
  cat = 'All';
  $('.intro .user')?.remove();
  content.textContent = '자료실을 불러오는 중입니다.';
  try {
    const state = await backend.read();
    if (request !== refreshId) return;
    role = state.role;
    const canEditEquipment = role === 'manager' || role === 'owner';
    accountAccess = role === 'owner' || (!!role && seniorAffiliation(state.affiliation));
    const canEdit = canEditEquipment || accountAccess;
    view = !role
      ? 'login'
      : target === 'accounts' && accountAccess
        ? 'accounts'
        : target === 'manage' && canEdit
          ? 'manage'
          : 'member';
    if (resourceDemo && role && (target === 'equipment' || (target === 'eqadmin' && canEditEquipment))) {
      await loadEquipment();
      if (request !== refreshId) return;
      view = target;
    }
    if (view === 'accounts') {
      const accountsList = await backend.accounts(role);
      if (request !== refreshId) return;
      users = accountsList;
    }
    data = state.rows
      .filter((f) => (resourceDemo ? backend.canRead(f) : role || f.is_public))
      .map((f) =>
        Object.assign(f, {
          cat: f.category,
          desc: f.description,
          date: f.updated_at.slice(0, 10).replaceAll('-', '.'),
          size: sizeText(f.bytes),
          type: f.object_name.split('.').pop().toUpperCase(),
          scope: resourceDemo ? f.minimum : f.is_public ? '전체 공개' : '구성원 전용',
        }),
      );
    $('.intro h1').textContent = view === 'accounts' ? 'Members' : 'Resources';
    $('.intro p:last-of-type').textContent = {
      equipment: '장비 보유 여부와 위치를 확인하세요. 담당자 이름을 누르면 연락처가 열립니다.',
      eqadmin: '보유 여부와 담당자 연락처를 수정하고 설명서를 관리하세요.',
      member: '연구실 생활 안내부터 연구에 필요한 기술자료까지 한곳에서 확인하세요.',
      login: '연구실 계정으로 로그인하면 구성원 전용 자료를 볼 수 있습니다.',
      manage: resourceDemo
        ? '자료별 최소 열람 등급을 지정하세요. 박사과정·교수·행정직원은 전체 자료를 볼 수 있습니다.'
        : '자료와 공개 범위를 관리하세요. 저장한 변경 사항은 즉시 반영됩니다.',
      accounts: '연구실 구성원을 초대하고 자료실 접근 권한을 관리하세요.',
    }[view];
    if (role)
      $('.intro').insertAdjacentHTML(
        'beforeend',
        `<div class="user">${icon('person')} ${state.affiliation && role === 'member' ? esc(state.affiliation) : roleNames[role]}<button id="logout">로그아웃</button></div>`,
      );
    if (role && (resourceDemo || canEdit || state.badminton)) resourceTabs(canEdit, canEditEquipment, state.badminton);
    if (view === 'equipment' || view === 'eqadmin') renderEquipment();
    else if (view === 'login') signIn(state.signedIn);
    else if (view === 'accounts') accounts();
    else library();
    window.scrollTo(0, 0);
  } catch {
    if (request !== refreshId) return;
    content.innerHTML =
      '<p role="alert">자료실에 연결할 수 없습니다. 잠시 후 다시 시도하세요.</p><button class="link" id="retry">다시 시도</button>';
  }
}
async function download(id) {
  const group = id === '-1';
  const selected = data.filter((f) => (group ? f.in_kit : f.id === id));
  if (!selected.length) fail('자료가 없습니다.');
  if (group && (selected.length > 500 || selected.reduce((sum, f) => sum + f.bytes, 0) > maxKit))
    fail('묶음이 너무 큽니다. 개별 자료를 내려받아 주세요.');
  notice('다운로드 준비 중…');
  const entries = [];
  for (const f of selected) {
    const blob = await backend.download(f);
    if (blob.size !== f.bytes) fail('파일 크기가 변경되었습니다. 새로고침 후 다시 시도하세요.');
    if (!extensions.includes(f.type.toLowerCase()) && !(resourceDemo && f.type === 'TXT'))
      fail('허용되지 않은 파일입니다.');
    const name = f.title.replace(/[^가-힣a-zA-Z0-9 _-]/gu, '_') + '.' + f.type.toLowerCase();
    entries.push({ blob, name });
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(group ? await archive(entries) : entries[0].blob);
  a.download = group ? 'IRAS-Starter-Kit.zip' : entries[0].name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  notice('다운로드를 요청했습니다.');
}
function library() {
  const member = view === 'member',
    kit = data.filter((f) => f.in_kit);
  content.innerHTML = `${
    member && kit.length
      ? `<section class="kit" aria-labelledby="kit-heading">
 <div class="kit-info">
  <div class="kit-title"><h2 id="kit-heading">${icon('folder')} IRAS Starter Kit</h2>
  <span class="meta">${kit.length}개 파일 &nbsp;·&nbsp; ${sizeText(kit.reduce((a, f) => a + f.bytes, 0))}</span></div>
  <div class="kit-files">${kit.map((f) => `<button data-download="${f.id}" aria-label="${esc(f.title)} 다운로드" title="${esc(f.title)}">${esc(shortTitles.get(f.title) || f.title)}</button>`).join('')}</div>
 </div>
 <button class="action" data-download="-1">${icon('download')} ZIP 내려받기</button>
 </section>`
      : ''
  }
 <div class="heading between"><h2 class="title">${member ? 'All resources' : 'Manage resources'}</h2>
 ${member ? '' : `<div class="flow"><button class="action" id="add">${icon('plus')} 자료 등록</button></div>`}
 </div><div class="between" style="margin-bottom:20px"><div id="pub-type-filters" class="flex flex-wrap gap-2" style="margin:0"></div>
 <label class="search">${icon('search')}<input id="q" type="search" aria-label="자료 검색" placeholder="자료 검색"></label></div>
 <div id="rows" aria-live="polite"></div>`;
  $('#q').oninput = list;
  $('#pub-type-filters').innerHTML = categories
    .map(
      (c) =>
        `<button class="filter" data-cat="${c}">${c} (${data.filter((f) => c === 'All' || f.cat === c).length})</button>`,
    )
    .join('');
  list();
}
function list() {
  document.querySelectorAll('[data-cat]').forEach((b) => {
    b.toggleAttribute('data-active', b.dataset.cat === cat);
    b.setAttribute('aria-pressed', String(b.dataset.cat === cat));
  });
  const q = $('#q').value.trim().toLowerCase();
  $('#rows').innerHTML =
    data
      .filter(
        (f) =>
          (cat === 'All' || f.cat === cat) &&
          [f.title, f.cat, f.type, f.desc].join(' ').toLowerCase().includes(q),
      )
      .map(
        (f) => `<article class="row">
 <span class="file ${f.type.toLowerCase()}">${f.type}</span>
 <div><h3>${esc(f.title)}</h3><p class="meta">${f.cat} &nbsp;·&nbsp; ${esc(f.desc)}</p></div>
 <span class="meta">${view === 'manage' ? f.scope : f.date}</span><span class="meta">${f.size}</span>
 <div class="tools">${view === 'manage' ? `<button data-edit="${f.id}">수정</button><button data-delete="${f.id}">삭제</button>` : `<button class="download" data-download="${f.id}" aria-label="${esc(f.title)} 다운로드">${icon('download')} Download</button>`}</div></article>`,
      )
      .join('') ||
    (data.length
      ? '<div class="empty">조건에 맞는 자료가 없습니다.<br><button class="link" id="reset">필터와 검색어 지우기</button></div>'
      : '<div class="empty">등록된 자료가 없습니다.</div>');
}
function select(name, label, values, value) {
  return `<label>${label}<select class="field" name="${name}">${values.map((v) => `<option ${value === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`;
}

function edit(old) {
  showModal(
    old ? '자료 수정' : '자료 등록',
    `
    <label>자료명<input required maxlength="100" class="field" name="title" value="${esc(old?.title || '')}"></label>
    <label>설명<input required maxlength="180" class="field" name="description" value="${esc(old?.description || '')}"></label>
    ${select('category', '카테고리', categories.slice(1), old?.category)}
    ${resourceDemo ? levelField(old?.minimum) : select('scope', '공개 범위', ['구성원 전용', '전체 공개'], old?.scope)}
    <label><input type="checkbox" name="kit" ${old?.in_kit ? 'checked' : ''}> Starter Kit에 포함</label>
    <label>${old ? '파일 교체 (선택)' : '파일 선택'}<input name="file" type="file" accept=".pdf,.pptx,.docx,.zip" ${old ? '' : 'required'}></label>
    <p class="hint">PDF, PPTX, DOCX, ZIP · 최대 25 MB. ${resourceDemo ? '예시 파일만 선택하세요. 재배포가 금지된 데이터시트는 올리지 마세요.' : '전체 공개 자료는 누구나 내려받을 수 있습니다.'}</p>`,
    '저장',
    async (fd) => {
      const file = fd.get('file').name ? fd.get('file') : null;
      if (resourceDemo && file && documentRules.classify(file.name).blocked)
        fail('등록이 제한된 파일입니다. 선택을 해제하거나 다른 파일을 선택하세요.');
      if (
        file &&
        (!extensions.includes(file.name.split('.').pop().toLowerCase()) || !file.size || file.size > maxFile)
      )
        fail('지원하는 형식과 크기인지 확인하세요.');
      const fields = {
        title: fd.get('title').trim(),
        description: fd.get('description').trim(),
        category: fd.get('category'),
        is_public: !resourceDemo && fd.get('scope') === '전체 공개',
        ...(resourceDemo ? { minimum: fd.get('minimum') } : {}),
        in_kit: fd.has('kit'),
      };
      if (!fields.title || !fields.description) fail('자료명과 설명을 입력하세요.');
      if (
        fields.in_kit &&
        data
          .filter((f) => f !== old && f.in_kit)
          .reduce((sum, f) => sum + f.bytes, file?.size || old?.bytes || 0) > maxKit
      )
        fail('Starter Kit는 합계 64 MB까지 지원합니다.');
      return backend.save(old, fields, file);
    },
  );
  if (resourceDemo) documentRules.review(modal.querySelector('[name=file]'));
}
function leaguePermission(a) {
  if (role !== 'owner') return '';
  if (a.original_organizer) return '<p class="hint">기존 배드민턴 개설자의 권한은 별도로 유지됩니다.</p>';
  const unavailable = !a.badminton && (!a.active || !a.confirmed || a.pending);
  return `<label class="league-permission">
    <input type="checkbox" name="badminton" ${a.badminton ? 'checked' : ''} ${unavailable ? 'disabled' : ''}>
    <span>배드민턴 관리<small>${unavailable
      ? '계정이 활성화되고 인증이 끝나면 지정할 수 있습니다.'
      : '모임을 개설하고 본인 모임의 점수 입력, 마감, 취소를 관리합니다.'}</small></span>
  </label>`;
}
function accounts() {
  const scope = role === 'owner'
    ? '소속과 관리자 권한을 지정할 수 있습니다. 박사과정·교수는 자료 및 인턴·석사과정 계정을 관리합니다.'
    : '인턴과 석사과정 구성원의 등록, 소속 변경, 회수 및 복구가 가능합니다.';
  content.innerHTML = `<div class="heading between"><h2 class="title">Lab members</h2>
    <div class="flow">
    <button class="action" id="invite">구성원 초대</button></div></div>
    <p class="hint">${resourceDemo ? '체험 계정의 변경은 새로고침하면 초기화됩니다.' : '기존 연구실 계정은 초대 없이 등록할 수 있습니다.'}</p>
    <button class="link" id="register">기존 계정 등록</button>
    <p class="hint">${scope}</p>
    <div id="rows">${users
      .map(
        (a, i) => `<article class="row account">
    <div><h3>${esc(a.email)}</h3><p class="meta">${esc(a.affiliation || '소속 미지정')}</p>
    ${role === 'owner' && (a.badminton || a.original_organizer) ? `<span class="league-grant">${a.original_organizer ? '기존 배드민턴 개설자' : a.active ? '배드민턴 관리' : '배드민턴 관리 중지'}</span>` : ''}</div><span class="meta">${roleNames[a.role]}${a.role !== 'owner' && seniorAffiliation(a.affiliation) ? ' · 자료 및 계정 관리' : ''}</span>
    <span class="meta">${!a.active ? '회수됨' : a.confirmed ? '사용 중' : '초대 중'}</span>
    <div class="tools">${a.role === 'owner' ? '' : `<button data-role="${i}">권한 설정</button><button data-revoke="${i}">${a.active ? '회수' : '복구'}</button>`}</div></article>`,
      )
      .join('')}</div>`;
}
function accountModal(invite) {
  showModal(
    invite ? '구성원 초대' : '기존 계정 등록',
    `
    <p class="hint">${resourceDemo ? '예시 계정으로 체험합니다. 메일은 보내지 않습니다.' : invite ? '초대 메일을 보내고 구성원 권한을 부여합니다.' : '해당 이메일 계정의 자료실 권한을 구성원으로 설정합니다.'}</p>
    <label>이메일<input class="field" type="email" name="email" required ${resourceDemo ? `value="${invite ? 'invite' : 'new'}${users.length}@example.org" readonly` : ''}></label>
    ${affiliationField('인턴')}`,
    invite ? '초대' : '등록',
    (fd) =>
      invite
        ? backend.invite(fd.get('email'), fd.get('affiliation'))
        : backend.setAccount(fd.get('email'), 'member', true, fd.get('affiliation')),
  );
}
document.addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (!button || button.closest('dialog') || busy) return;
  const d = button.dataset;
  const file = data.find((f) => f.id === (d.edit || d.delete));
  if (resourceDemo && button.id === 'league-access')
    notice('배드민턴 관리 권한이 있습니다. 체험판에서는 실제 모임을 개설하지 않습니다.');
  else if (d.view) run(() => refresh(d.view));
  else if (d.login)
    run(async () => {
      await backend.login(d.login === 'student' ? $('#demo-profile').value : d.login);
      await refresh('member');
    });
  else if (d.cat) {
    cat = d.cat;
    list();
  } else if (d.download) run(() => download(d.download));
  else if (button.id === 'reset') {
    cat = 'All';
    $('#q').value = '';
    list();
    $('#q').focus();
  } else if (button.id === 'logout')
    run(async () => {
      await backend.logout();
      modal.replaceChildren();
      await refresh('login');
    });
  else if (button.id === 'forgot')
    showModal(
      '비밀번호 찾기',
      '<label>등록 이메일<input class="field" name="email" type="email" required></label>',
      '안내 요청',
      async (fd) => {
        await backend.recover(fd.get('email'));
        notice('등록된 계정이라면 이메일을 확인하세요.');
      },
    );
  else if (button.id === 'retry') location.reload();
  else if (button.id === 'add') edit();
  else if (accountAccess && (button.id === 'invite' || button.id === 'register')) accountModal(button.id === 'invite');
  else if (d.edit) edit(file);
  else if (d.delete)
    showModal('자료 삭제', `<p>${esc(file.title)} 자료와 파일을 삭제할까요?</p>`, '삭제', () =>
      backend.remove(file),
    );
  else if (d.role && accountAccess && users[d.role]) {
    const a = users[d.role];
    showModal(
      '권한 설정',
      `<p>${esc(a.email)}</p>${affiliationField(a.affiliation)}${role === 'owner' ? select('role', '자료실 권한', ['구성원', '자료실 관리자'], roleNames[a.role]) : ''}${leaguePermission(a)}`,
      '적용',
      (fd) => role === 'owner'
        ? backend.updatePermissions(a, fd.get('role') === '자료실 관리자' ? 'manager' : 'member',
            fd.get('affiliation') === '소속 미지정' ? null : fd.get('affiliation'), fd.has('badminton'))
        : backend.setAccount(a.email, 'member', a.active, fd.get('affiliation')),
    );
  } else if (d.revoke && accountAccess && users[d.revoke]) {
    const a = users[d.revoke];
    showModal('자료실 접근 권한 ' + button.textContent, `<p>${esc(a.email)}</p>`, button.textContent, () =>
      backend.setAccount(a.email, a.role, !a.active, a.affiliation),
    );
  }
});
$('#demo').hidden = !resourceDemo;
if (resourceDemo) {
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = './equipment.css';
  document.head.append(style);
}
run(async () => {
  try {
    backend = await resourceBackend();
    backend.observe?.(() => {
      modal.close();
      refresh('login');
    });
    await refresh('member');
    if (backend.reset)
      showModal(
        '새 비밀번호 설정',
        '<label>비밀번호<input type="password" name="password" autocomplete="new-password" minlength="10" required class="field"></label>',
        '저장',
        (fd) => backend.password(fd.get('password')),
      );
  } catch {
    content.textContent = '자료실을 사용할 수 없습니다. 공식 HTTPS 주소와 서비스 설정을 확인하세요.';
  }
});
