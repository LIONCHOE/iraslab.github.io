'use strict';

// Public sandbox catalog. Never send search terms, filenames or file contents to a lookup service.
const documentRules = (() => {
  const ks = 'Keysight';
  const ti = 'Texas Instruments';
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
  ];
  const normalized = (text) => text.normalize('NFKC').toUpperCase();
  function lookup(text, filename = false) {
    const input = normalized(text).replaceAll('_', ' ');
    const makers = [];
    if (/\bKEYSIGHT(?![A-Z])|키사이트/.test(input)) makers.push(ks);
    if (/(?:^|[^A-Z0-9])TI(?![A-Z0-9])|TEXAS[\s_-]*INSTRUMENTS|텍사스\s*인스트루먼트/.test(input))
      makers.push(ti);
    if (makers.length > 1) return {};
    const maker = makers[0];
    const tokens = input.split(/[^A-Z0-9]+/);
    const matches = catalog.filter((entry) => tokens.includes(entry.code));
    const match = matches[0];
    if (matches.length === 1 && (!maker || maker === match.maker)) {
      const compact = input.replace(/[\s_/()-]/g, '');
      const brands =
        match.maker === ks ? ['KEYSIGHT', '키사이트'] : ['TI', 'TEXASINSTRUMENTS', '텍사스인스트루먼트'];
      if (filename || compact === match.code || brands.some((name) => compact === name + match.code))
        return match;
    }
    if (!maker) return {};
    const family = maker === ti && /^(TI|TEXAS\s*INSTRUMENTS)\s+MMWAVE$/.test(input.trim());
    return { maker, family, links: [['제조사에서 찾기', search[maker] + (family ? 'mmWave' : '')]] };
  }
  function officialUrl(text, maker) {
    try {
      const url = new URL(text);
      const host = url.hostname;
      const domain =
        host === 'www.ti.com' || host === 'ti.com'
          ? ti
          : ['www.keysight.com', 'helpfiles.keysight.com', 'keysight.com'].includes(host)
            ? ks
            : '';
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
    if (sheet || entry.maker) {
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
  return { catalog, lookup, officialUrl, links, classify, review };
})();
