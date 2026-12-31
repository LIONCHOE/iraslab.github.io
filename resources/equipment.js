'use strict';

// Example data and edits live only in the sandbox tab. No storage or live session.
function createEquipmentDemo({ photos: eqAssets, manuals: manualBytes, previews }) {
  if (!resourceDemo) throw Error('Demo only');
  const managing = () => view === 'eqadmin' && (role === 'owner' || role === 'manager');
  const data = [];
  let next = 14;
  const rooms = ['LG연구동 004호', 'LG연구동 100호', 'LG연구동 310호', '체인지업그라운드'];
  const groups = ['RF', 'Measurement', 'Radar', 'Power'];
  const ownership = ['보유', '미보유'];
  const peopleEq = ['김민준', '박서연', '이도윤', '정지우'];
  const sampleMail = ['minjun', 'seoyeon', 'doyun', 'jiwoo'].map((name) => name + '@example.org');
  const exampleNames = [
    '네트워크 분석기',
    '벡터 신호 발생기',
    '신호 분석기',
    '오실로스코프',
    '레이더 평가 보드',
    '직류 전원 공급기',
  ];
  const items = [
    [
      'Vector Network Analyzer',
      'Keysight E5063A',
      0,
      0,
      0,
      '2포트 S-파라미터 측정',
      '안테나와 필터의 반사·전송 특성 확인',
      '사용한 교정 키트와 케이블을 기록해 주세요.',
    ],
    [
      'Vector Signal Generator',
      'Keysight N5172B',
      0,
      0,
      1,
      '벡터 변조 신호 생성',
      '수신기 시험용 신호 생성',
      '신호 설정 파일은 개인 폴더에 보관해 주세요.',
    ],
    [
      'Signal Analyzer',
      'Keysight N9020B',
      1,
      1,
      1,
      '주파수 스펙트럼 분석',
      '측정 신호의 주파수 성분 비교',
      '측정 설정은 담당자에게 문의하세요.',
    ],
    [
      'Oscilloscope',
      'Keysight DSOX1204G',
      1,
      1,
      2,
      '4채널 파형 관찰',
      '실험 회로의 시간 영역 파형 확인',
      '사용한 프로브를 제자리에 정리해 주세요.',
    ],
    [
      'mmWave Radar Board',
      'Texas Instruments mmWave',
      2,
      2,
      3,
      '밀리미터파 레이더 평가 보드',
      '실내 거리 및 움직임 실험',
      '반출이 필요하면 담당자에게 먼저 문의해 주세요.',
    ],
    [
      'DC Power Supply',
      'Keysight E36311A',
      3,
      3,
      2,
      '3채널 직류 전원',
      '실험 장치용 전원 공급',
      '사용 후 전용 케이블을 제자리에 보관하세요.',
    ],
  ].map(([title, model, r, g, who, spec, use, note], i) => ({
    id: i + 1,
    title,
    model,
    alias: exampleNames[i],
    r,
    g,
    who: peopleEq[who],
    email: sampleMail[who],
    held: true,
    quantity: 1,
    minimum: minLevels[[0, 1, 2, 0, 2, 1][i]],
    spec,
    use,
    note,
    manual: i + 8,
  }));
  const readableItems = () => items.filter(backend.canRead);
  const eqManuals = items.map((e, i) => {
    const pdf = new Blob([Uint8Array.from(atob(manualBytes[i]), (c) => c.charCodeAt(0))], {
      type: 'application/pdf',
    });
    return {
      id: e.manual,
      minimum: e.minimum,
      title: exampleNames[i] + ' 사용 설명서 (예시)',
      cat: 'Manuals',
      type: 'PDF',
      size: sizeText(pdf.size),
      date: '2026.12.30',
      desc: e.model,
      pdf,
      sample: true,
    };
  });
  data.push(...eqManuals);
  // A link to a second device must never lower a document's original access level.
  const manualFor = (e) =>
    backend.canRead(e)
      ? data.find((file) => file.id === e.manual && file.pdf && backend.canRead(file))
      : undefined;
  const eqNo = (i) => String(i).padStart(2, '0');
  const heldText = (e) => ownership[e.held ? 0 : 1];
  const quantity = (e) => (e.held ? (e.quantity ?? 1) : 0);
  const total = (rows) => rows.reduce((sum, e) => sum + quantity(e), 0);
  const eqHeld = (e) => `<span class="eq-held" data-held="${e.held}">${heldText(e)} ${quantity(e)}대</span>`;
  const eqLoc = (e) => (e.held ? rooms[e.r] : '—');
  const {
    catalog,
    lookup,
    equipmentKey,
    matchesModel,
    links,
    officialUrl,
    classify,
    review,
    localSearch,
    examples,
    parseDevice,
    findDevice,
  } = documentRules;
  const deviceInfo = (e) => e.match || lookup(e.model);
  const credit = (photo, family = false) =>
    photo.origin === 'private'
      ? `<span class="photo-credit">제조사 사진 · 로컬 원본 · Courtesy of ${esc(photo.name)}</span>`
      : `<span class="photo-credit"><a class="credit" data-source target="_blank" rel="noopener noreferrer" href="${esc(photo.url)}">${photo.origin === 'manufacturer' ? '제조사 사진' : photo.license ? '공개 사진' : family ? '제품군 예시 사진 (IWR6843ISK)' : '예시 사진'} · ${esc(photo.name)} ↗</a>${photo.license ? ` · <a class="credit" href="${esc(photo.licenseUrl)}" target="_blank" rel="noopener noreferrer">${esc(photo.license)}</a>` : ''}</span>`;
  const samplePhoto = (e) => {
    const entry = deviceInfo(e);
    if (entry.source) return entry.source;
    // The original mmWave row only identifies a family. Label its example explicitly.
    return eqAssets[entry.family && e.id === 5 ? 4 : entry.photo];
  };
  const eqPhoto = (e) => e.image || samplePhoto(e)?.uri;
  function references(e) {
    const entry = deviceInfo(e);
    const html = links(entry, e.external);
    if (!html) return '';
    return `<section class="eq-references"><strong>${esc(entry.maker || '제조사')}${entry.code ? ' · ' + entry.code : ''}</strong>${html}</section>`;
  }
  const eqImage = (e) =>
    eqPhoto(e)
      ? `<img class="eq-img" referrerpolicy="no-referrer" alt="${esc(e.title)}${!e.image && lookup(e.model).family ? ' · IWR6843ISK 예시' : ''}" src="${eqPhoto(e)}">`
      : '<div class="meta">사진 미등록</div>';
  const eqOwner = (e) =>
    `<button type="button" class="eq-person" data-who="${e.id}" aria-label="${esc(e.who)} 담당자 연락처" title="담당자 연락처">${esc(e.who)}</button>`;
  let nextEq = 7,
    groupEq = -1;
  function equipmentPage() {
    const admin = managing();
    groupEq = -1;
    content.innerHTML = `<div id="eq">
 <div class="between eq-head">
   <h2 class="title">${admin ? '장비 관리' : 'All equipment'}<span class="eq-total" id="total-eq"></span></h2>
   <label class="search">${icon('search')}<input type="search" id="eq-search" placeholder="장비명, 모델명, 담당자 검색" aria-label="장비명, 모델명, 담당자 검색"></label>
   ${admin ? '<button class="action" data-new-eq>＋ 장비 등록</button>' : ''}
 </div>
 <div class="eq-tools"><div class="eq-choice">${['All', ...groups].map((v, i) => `<button data-group-eq="${i - 1}">${v}</button>`).join('')}</div>
 <div class="eq-choice">
 <select id="eq-room" aria-label="위치"><option value="">전체 위치</option>${rooms.map((r, i) => `<option value="${i}">${r}</option>`).join('')}</select>
 <select id="eq-owner" aria-label="담당자"><option value="">전체 담당자</option>${[
   ...new Set(readableItems().map((e) => e.who)),
 ]
   .sort()
   .map((w) => `<option>${esc(w)}</option>`)
   .join('')}</select>
 </div></div>
 <div id="eq-list"></div>
 <p id="eq-note">장비명이나 사진을 누르면 상세 정보가 열립니다. 장비 정보와 기본 제공 파일은 모두 예시입니다.</p></div>`;
    $('#eq-search').oninput = drawEquipment;
    for (const id of ['#eq-room', '#eq-owner']) $(id).onchange = drawEquipment;
    drawEquipment();
  }
  function manualLink(e, detail = false) {
    const f = manualFor(e);
    const button = f
      ? `<button type="button" class="manual-save" data-manual="${f.id}" aria-label="${esc(e.title)} 설명서 PDF 내려받기">${icon('download')} PDF 받기</button>`
      : '<span class="meta">설명서 미등록</span>';
    const tag = f ? `<small>${f.sample ? '예시 · ' : ''}${f.size}</small>` : '';
    if (detail)
      return `<section class="eq-manual"><div><h3>장비 사용 설명서</h3>${f ? `<p>${esc(f.title)}.pdf</p><p>${f.size}</p>` : ''}</div>${button}</section>`;
    const actions = managing()
      ? `<div class="eq-buttons"><button data-eqedit="${e.id}">수정</button><button data-eqdel="${e.id}">삭제</button></div>`
      : '';
    return `<div class="pdf-slot">${button}${tag}${actions}</div>`;
  }

  function equipmentFiles(e) {
    const manual = manualFor(e);
    const info = [
      'IRAS 장비 정보표 (예시)',
      e.title,
      e.model,
      '',
      '보유 여부  ' + heldText(e),
      '보유 수량  ' + quantity(e) + '대',
      ...(e.held ? ['위치  ' + eqLoc(e)] : []),
      '담당자  ' + e.who,
      ...(e.email ? ['이메일  ' + e.email] : []),
      '주요 사양  ' + e.spec,
      '용도  ' + e.use,
      '이용 안내  ' + e.note,
    ].join('\r\n');
    const columns = ['장비명', '모델', '사용일', '시작 시각', '종료 시각', '사용자', '사용 목적', '비고'];
    const safeCell = (value) =>
      '"' +
      String(value)
        .replace(/^[\s]*[=+@-]/, "'$&")
        .replaceAll('"', '""') +
      '"';
    const csv =
      columns.join(',') +
      '\r\n' +
      [e.title, e.model, '', '', '', '', '', ''].map(safeCell).join(',') +
      '\r\n';
    const textFile = (label, type, text) => ({
      label,
      type,
      text,
      blob: new Blob(['\ufeff', text], {
        type: (type === 'CSV' ? 'text/csv' : 'text/plain') + ';charset=utf-8',
      }),
    });
    const files = [textFile('장비 정보표', 'TXT', info), textFile('사용 기록 양식', 'CSV', csv)];
    if (manual)
      files.unshift({
        label: manual.sample ? '사용 설명서' : manual.title,
        type: 'PDF',
        blob: manual.pdf,
        title: manual.title,
        sample: manual.sample,
      });
    return files.map((f) => ({
      ...f,
      name: (f.title || e.model + ' ' + f.label).replace(/[\\/:*?"<>|]/g, '_') + '.' + f.type.toLowerCase(),
    }));
  }
  function saveResource(name, blob) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  function fileToggle(e) {
    const count = manualFor(e) ? 3 : 2;
    return `<div class="pdf-slot"><button type="button" class="file-toggle" data-files="${e.id}" aria-expanded="false" aria-controls="files-${e.id}" aria-label="${esc(e.model)} 다운로드 자료 ${count}개">다운로드 <span>${count}개</span>${icon('chevron')}</button></div>`;
  }
  function previewManual(file, e) {
    const sample = file.sample ? previews[e.manual - 8] : null;
    const url = sample ? null : URL.createObjectURL(new Blob([file.blob], { type: 'application/pdf' }));
    const viewer = document.createElement('dialog');
    viewer.className = 'pdf-reader';
    viewer.setAttribute('aria-labelledby', 'reader-title');
    viewer.innerHTML = `<div class="reader-bar">
   <h2 id="reader-title">${esc(file.name)}</h2>
   <button type="button" data-reader-save aria-label="PDF 다운로드" title="PDF 다운로드">${icon('download')}</button>
   <button type="button" data-reader-close aria-label="미리보기 닫기" title="닫기" autofocus>${icon('close')}</button>
  </div><div class="reader-body">${sample ? `<img src="data:image/png;base64,${sample}" alt="${esc(file.label)} 미리보기">` : `<iframe title="PDF 미리보기" src="${url}#view=FitH"></iframe>`}</div>`;
    viewer.querySelector('[data-reader-close]').onclick = () => viewer.close();
    viewer.querySelector('[data-reader-save]').onclick = () => {
      if (manualFor(e)?.pdf === file.blob) saveResource(file.name, file.blob);
    };
    viewer.onclose = () => {
      viewer.remove();
      if (url) URL.revokeObjectURL(url);
    };
    document.body.append(viewer);
    viewer.showModal();
  }
  function expandFiles(e) {
    const toggle = $('[data-files="' + e.id + '"]');
    const panel = $('#files-' + e.id);
    const open = panel.hidden;
    for (const btn of document.querySelectorAll('[data-files][aria-expanded="true"]')) {
      btn.setAttribute('aria-expanded', 'false');
      const previous = $('#' + btn.getAttribute('aria-controls'));
      previous.hidden = true;
      previous.replaceChildren();
    }
    if (!open) return;
    toggle.setAttribute('aria-expanded', 'true');
    const files = equipmentFiles(e);
    const size = (f) => (f.blob.size < 1024 ? f.blob.size + ' B' : sizeText(f.blob.size));
    panel.hidden = false;
    panel.innerHTML = `${references(e)}<div class="file-tools">
<label><input type="checkbox" data-all>전체 선택</label><button type="button" disabled data-bundle>선택 다운로드</button>
 </div>${files
   .map(
     (f, i) => `<div class="file-line">
<label><input type="checkbox" value="${i}" aria-label="${esc(f.label)} 선택"><span class="file-format" data-type="${f.type}">${f.type}</span></label>
  ${f.type === 'PDF' ? `<button type="button" data-read="${i}" title="PDF 미리보기" aria-label="${esc(f.label)} PDF 미리보기" aria-haspopup="dialog">${esc(f.label)}${icon('open')}</button>` : `<span class="file-name">${esc(f.label)}</span>`}
  <span class="file-size">${size(f)}</span>
  <button type="button" data-single="${i}" aria-label="${esc(f.label)} 다운로드" title="${esc(f.label)} 다운로드">${icon('download')}</button>
 </div>`,
   )
   .join('')}`;

    const checks = [...panel.querySelectorAll('.file-line input')];
    const all = panel.querySelector('[data-all]');
    const batch = panel.querySelector('[data-bundle]');
    const selected = () => checks.filter((c) => c.checked).map((c) => files[c.value]);
    panel.onchange = (event) => {
      if (event.target === all) checks.forEach((c) => (c.checked = all.checked));
      const n = selected().length;
      all.checked = n === files.length;
      all.indeterminate = n > 0 && !all.checked;
      batch.disabled = !n;
      batch.textContent = n > 1 ? n + '개 ZIP 다운로드' : n ? '1개 다운로드' : '선택 다운로드';
    };
    panel.onclick = async (event) => {
      if (!backend.canRead(e)) return;
      const button = event.target.closest('button');
      if (!button) return;
      if (button.hasAttribute('data-read')) {
        previewManual(files[button.dataset.read], e);
        return;
      }
      const chosen = button === batch ? selected() : [files[button.dataset.single]];
      if (chosen.length === 1) saveResource(chosen[0].name, chosen[0].blob);
      if (chosen.length > 1) {
        batch.disabled = true;
        try {
          saveResource(e.model.replace(/[\\/:*?"<>|]/g, '_') + ' 자료.zip', await archive(chosen));
        } catch {
          notice('파일을 묶지 못했습니다. 개별 다운로드를 이용해 주세요.');
        } finally {
          batch.disabled = !selected().length;
        }
      }
    };
  }

  function drawEquipment() {
    const admin = managing();
    const val = (s) => $(s).value;
    const term = val('#eq-search').toLowerCase().trim();
    const visible = readableItems();
    const shown = visible.filter(
      (e) =>
        (groupEq < 0 || groupEq === e.g) &&
        (!val('#eq-room') || (e.held && e.r === +val('#eq-room'))) &&
        (!val('#eq-owner') || e.who === val('#eq-owner')) &&
        (matchesModel(e.model, term) ||
          [e.title, e.model, eqLoc(e), e.who, eqNo(e.id), e.alias || '', heldText(e)]
            .join(' ')
            .toLowerCase()
            .includes(term)),
    );
    document
      .querySelectorAll('[data-group-eq]')
      .forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.groupEq === groupEq)));
    $('#total-eq').textContent =
      shown.length === visible.length ? `총 ${total(visible)}대` : `${total(shown)} / ${total(visible)}대`;
    $('#eq-list').innerHTML = shown.length
      ? `<div class="eq-row header ${admin ? 'manage' : ''}"><span>No.</span><span>장비명 / 모델</span><span>위치</span><span>담당자</span><span>보유 수량</span><span>${admin ? '사용 설명서' : '관련 자료'}</span></div>` +
        shown
          .map(
            (e) => `<article class="eq-row ${admin ? 'manage' : ''}">
 <span class="eq-id">${eqNo(e.id)}</span><button data-detail="${e.id}">${eqImage(e)}</button>
 <div class="eq-name"><button class="eq-name" data-detail="${e.id}"><h3>${esc(e.title)}</h3><p>${esc(e.model)}${admin ? ' · ' + esc(e.minimum) : ''}</p></button>${!e.image && e.match?.source ? credit(e.match.source) : ''}</div>
 <div class="eq-location">${eqLoc(e)}</div>
 ${eqOwner(e)}${eqHeld(e)}${admin ? manualLink(e) : fileToggle(e)}
 </article>${admin ? '' : `<section hidden class="file-panel" id="files-${e.id}" aria-label="${esc(e.model)} 다운로드 자료"></section>`}`,
          )
          .join('')
      : '<div class="empty">조건에 맞는 장비가 없습니다.<button data-clear>모든 장비 보기</button></div>';
  }

  function eqDialog(title, html, submit = '', save) {
    modal.innerHTML = `<form><h2 id="modalTitle">${title}</h2>${html}
   <div class="flow"><button type="button" class="action secondary" id="cancel">${submit ? '취소' : '닫기'}</button>
   ${submit ? `<button class="action">${submit}</button>` : ''}</div></form>`;
    modal.querySelector('#cancel').onclick = () => modal.close();
    modal.querySelector('form').onsubmit = (event) => {
      event.preventDefault();
      if (save && (!managing() || save(new FormData(event.target)) === false)) return;
      modal.close();
    };
    modal.showModal();
    modal.classList.add('eq-modal');
    modal.scrollTop = 0;
  }
  function eqDetails(e) {
    const source = samplePhoto(e);
    const fields = [
      ['모델', e.model],
      ...(e.held ? [['위치', eqLoc(e)]] : []),
      ['분류', groups[e.g]],
      ['주요 사양', e.spec],
      ['용도', e.use],
      ['이용 안내', e.note],
    ];
    eqDialog(
      esc(e.title),
      `<div class="eq-label">${eqNo(e.id)} ${eqHeld(e)}</div>
 ${eqImage(e)}
 ${source && !e.image ? credit(source, lookup(e.model).family) : ''}
 ${references(e)}
 <dl class="eq-info">${fields.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v || '미등록')}</dd></div>`).join('')}
 <div><dt>담당자</dt><dd>${eqOwner(e)}</dd></div></dl>
 ${manualLink(e, true)}
 <p class="hint">실제 보유 장비와 담당 정보를 확인하기 전의 예시입니다.</p>`,
    );
  }
  function eqEdit(e) {
    const originalKey = equipmentKey(e?.model || '');
    let photoChanged = false,
      linkChanged = false,
      manualChanged = false;
    let queued = false;
    const input = (key, title, required = false) =>
      `<label>${title}<input class="field" name="${key}" maxlength="${required ? 52 : 120}" ${required ? 'required' : ''} value="${esc(e?.[key] || '')}"></label>`;
    const choice = (key, title, values, index) =>
      `<label>${title}<select class="field" name="${key}">${values.map((v, i) => `<option value="${i}" ${i === index ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>`;
    let image = e?.image;
    let found = e?.match;
    let pending = false;
    let reading = false,
      checking = false,
      manualPdf = null;
    eqDialog(
      e ? '장비 정보 수정' : '장비 등록',
      `<p class="hint">체험용 정보만 입력하세요. 새로고침하면 초기화됩니다.</p>
 <div class="pair contact-fields">
 ${choice('held', '보유 여부', ownership, e?.held === false ? 1 : 0)}
 <label>보유 수량 (대)<input class="field" name="quantity" type="number" inputmode="numeric" min="1" step="1" required value="${e ? quantity(e) : 1}"></label>
 <div id="eq-location-fields">${choice('r', '위치', rooms, e?.r ?? 0)}</div>
 <label>담당자 이름<input class="field" name="who" list="eq-contacts" maxlength="52" required value="${esc(e?.who || '')}"></label>
 <label>연락 이메일 (선택)<input type="email" class="field" name="email" maxlength="150" placeholder="name@example.org" value="${esc(e?.email || '')}"></label></div>
 <datalist id="eq-contacts">${[...new Set(items.map((it) => it.who))]
   .sort()
   .map((name) => `<option value="${esc(name)}"></option>`)
   .join('')}</datalist>
 <div class="pair">${input('title', '장비명', true)}
 <label>제조사 / 모델명<input class="field" name="model" list="eq-models" required maxlength="52" autocomplete="off" placeholder="예: Keysight E5063A" value="${esc(e?.model || '')}"></label></div>
 <datalist id="eq-models">${[...catalog, ...examples].map(({ maker, code }) => `<option value="${maker} ${code}"></option>`).join('')}</datalist>
 <section id="eq-existing" aria-live="polite" hidden></section>
 <p class="lookup-mode">${localSearch ? '제조사 사진 우선 · 공개 검색에는 제조사와 모델명만 사용합니다.' : '개인 체험 · 공개 가능한 제조사 사진을 우선 표시합니다.'}</p>
 <div id="model-match" aria-live="polite"></div>
 <details class="eq-overrides" ${e?.external || image ? 'open' : ''}>
 <summary>사진 변경 · 공식 링크 추가</summary>
 <label>장비 사진 (선택)<input id="eq-photo" type="file" class="field" accept="image/jpeg,image/png,image/webp"></label>
 <button type="button" id="eq-reset-photo" hidden>직접 선택한 사진 지우기</button>
 <label>추가 기술자료 주소 (선택)<input type="url" class="field" name="external" maxlength="500" placeholder="https://" value="${esc(e?.external || '')}"></label>
 <p class="hint">지원하는 제조사의 공식 HTTPS 문서 주소만 입력하세요. 검색 매개변수는 제외하세요.</p>
 </details>
 ${levelField(e?.minimum)}
 ${choice('g', '분류', groups, e?.g)}
 <div class="pdf-field">
 <label>장비 설명서 연결<select name="manual" class="field"><option value="-1">미등록</option>${data
   .filter((f) => f.pdf)
   .map(
     (f) =>
       `<option value="${f.id}" ${e?.manual === f.id ? 'selected' : ''}>${esc(f.title)} · ${esc(f.minimum)}</option>`,
   )
   .join('')}</select></label>
 <p id="eq-access" class="hint" aria-live="polite"></p>
 <label>새 PDF 등록 또는 교체<input id="manual-file" type="file" class="field" accept=".pdf,application/pdf"></label>
 <p class="hint">새 설명서는 등록 시 장비 등급을 유지합니다. 장비와 설명서 양쪽의 열람 권한이 필요합니다. 재배포가 금지된 데이터시트는 올리지 마세요. 예시 PDF만 선택하세요. 최대 25 MB입니다.</p>
 </div>
 ${input('spec', '주요 사양')}${input('use', '용도')}${input('note', '이용 시 주의사항')}
 <p id="eq-saving" role="status" hidden>제품 조회가 끝나면 자동으로 저장합니다.</p>
 <p class="fail" role="alert"></p>`,
      '저장',
      (fd) => {
        const fail = (msg) => {
          const f = $('dialog .fail');
          f.textContent = msg;
          f.scrollIntoView({ block: 'nearest' });
          return false;
        };
        if (queued) return false;
        if (reading || checking) return fail('파일을 확인하는 중입니다.');
        if (!managing()) return false;
        const edited = Object.fromEntries(fd);
        edited.held = edited.held === '0';
        edited.quantity = edited.held ? Number(edited.quantity) : 0;
        if (
          edited.held &&
          (!/^\d+$/.test(fd.get('quantity')) || !Number.isSafeInteger(edited.quantity) || edited.quantity < 1)
        )
          return fail('보유 수량은 1 이상의 정수로 입력하세요.');
        for (const key of ['g', 'r', 'manual']) edited[key] = Number(edited[key]);
        for (const key of ['title', 'who', 'model'])
          if (!edited[key].trim()) return fail('장비명, 모델명, 담당자를 입력하세요.');
        if (!minLevels.includes(edited.minimum)) return fail('열람 등급을 선택하세요.');
        if (!rooms[edited.r]) return fail('위치를 선택하세요.');
        edited.model = edited.model.trim();
        const duplicate = duplicates().find(conflicts);
        if (duplicate && (e || !edited.held || !duplicate.held)) {
          confirmConflict(duplicate);
          return false;
        }
        if (!Number.isSafeInteger(total(items.filter((row) => row !== e)) + edited.quantity))
          return fail('전체 장비 수량이 너무 큽니다. 입력한 수량을 확인하세요.');
        if (duplicate) {
          confirmAddition(duplicate, edited.quantity);
          return false;
        }
        if (pending) {
          queued = true;
          saving.hidden = false;
          modal.querySelector('.fail').textContent = '';
          return false;
        }
        if (edited.external) {
          edited.external = officialUrl(
            edited.external,
            found?.maker || parseDevice(edited.model)?.maker || lookup(edited.model).maker,
          );
          if (!edited.external) return fail('모델 제조사와 일치하는 공식 HTTPS 문서 주소를 확인하세요.');
        }
        if (picker.files[0] && classify(picker.files[0].name).blocked)
          return fail('등록이 제한된 파일입니다. 파일 선택을 해제하고 공식 링크를 이용하세요.');
        if (manualPdf) {
          edited.manual = next++;
          const t = new Date();
          const date = [
            t.getFullYear(),
            String(t.getMonth() + 1).padStart(2, '0'),
            String(t.getDate()).padStart(2, '0'),
          ].join('.');
          data.unshift({
            id: edited.manual,
            minimum: edited.minimum,
            title: manualPdf.name.replace(/\.pdf$/i, ''),
            cat: 'Manuals',
            type: 'PDF',
            size: sizeText(manualPdf.size),
            date,
            desc: edited.model,
            pdf: manualPdf,
            scope: '구성원 전용',
          });
        }
        const value = { ...edited, who: edited.who.trim(), image, match: found };
        if (e && (e.title !== edited.title || originalKey !== equipmentKey(edited.model))) value.alias = '';
        if (e) Object.assign(e, value);
        else items.push({ ...value, id: nextEq++ });

        equipmentPage();
        notice('장비 정보를 체험 화면에 반영했습니다.');
      },
    );
    const form = modal.querySelector('form');
    const saving = form.querySelector('#eq-saving');
    const cancelQueue = () => {
      queued = false;
      saving.hidden = true;
    };
    form.addEventListener('input', cancelQueue, true);
    form.addEventListener('change', cancelQueue);
    const held = $('dialog [name=held]');
    const count = $('dialog [name=quantity]');
    const room = $('dialog [name=r]');
    const existing = $('#eq-existing');
    let lastCount = count.value;
    const updateLocation = () => {
      const absent = held.value === '1';
      if (absent && !count.disabled) lastCount = count.value;
      if (!absent && count.disabled) count.value = Number(lastCount) > 0 ? lastCount : '1';
      if (absent) count.value = '0';
      count.disabled = absent;
      $('#eq-location-fields').hidden = absent;
      showDuplicates();
    };
    held.onchange = updateLocation;
    room.onchange = showDuplicates;
    const who = $('dialog [name=who]'),
      email = $('dialog [name=email]');
    let lastWho = who.value.trim();
    who.oninput = () => {
      const name = who.value.trim();
      if (name === lastWho) return;
      lastWho = name;
      const addresses = new Set(items.filter((it) => it.who === name && it.email).map((it) => it.email));
      email.value = addresses.size === 1 ? [...addresses][0] : '';
    };
    const picker = $('#manual-file');
    const menu = $('dialog [name=manual]');
    const model = $('dialog [name=model]');
    const minimum = form.elements.minimum;
    const access = form.querySelector('#eq-access');
    function showAccess() {
      const level = data.find((file) => file.id === Number(menu.value))?.minimum;
      const restricted = !manualPdf && minLevels.indexOf(level) > minLevels.indexOf(minimum.value);
      access.hidden = !restricted;
      access.textContent = restricted
        ? `설명서는 ${level}만 볼 수 있습니다. 장비 열람 등급을 낮춰도 유지됩니다.`
        : '';
    }
    menu.onchange = () => {
      manualChanged = true;
      showAccess();
    };
    minimum.onchange = showAccess;
    showAccess();
    function duplicates() {
      const key = equipmentKey(model.value);
      return key && managing()
        ? readableItems().filter((item) => item !== e && equipmentKey(item.model) === key)
        : [];
    }
    function conflicts(item) {
      return !item.held || held.value === '1' || item.r === Number(room.value);
    }
    function showDuplicates() {
      const rows = duplicates();
      existing.hidden = !rows.length;
      if (!rows.length) return existing.replaceChildren();
      const blocked = rows.find(conflicts);
      const sameRoom = blocked?.held && held.value === '0';
      let message = '선택한 위치에 별도로 등록할 수 있습니다.';
      if (blocked && !sameRoom)
        message = blocked.held
          ? '보유 중인 모델은 미보유로 따로 등록할 수 없습니다.'
          : '기존 미보유 장비를 수정해 보유 상태를 변경하세요.';
      if (sameRoom)
        message = e
          ? '같은 위치에 이미 등록되어 있습니다. 다른 위치를 선택하세요.'
          : '저장하면 이 위치에 추가할 수량을 확인합니다.';
      existing.innerHTML = `<strong>이미 등록된 장비입니다 · 총 ${total(rows)}대</strong>
        ${rows
          .map(
            (
              item,
            ) => `<div><span>${item.held ? eqLoc(item) : '미보유'} · ${esc(item.who)} · ${quantity(item)}대</span>
        <button type="button" data-existing="${item.id}">기존 장비 수정</button></div>`,
          )
          .join('')}
        <p>${message}</p>
        ${sameRoom ? '<button type="button" data-choose-room>다른 위치 선택</button>' : ''}`;
    }
    function confirmConflict(item) {
      const sameRoom = item.held && held.value === '0';
      const dialog = document.createElement('dialog');
      dialog.id = 'eq-conflict';
      dialog.setAttribute('aria-labelledby', 'eq-conflict-title');
      dialog.innerHTML = `<h2 id="eq-conflict-title">${sameRoom ? '같은 위치에 이미 등록된 장비입니다' : '보유 상태를 확인하세요'}</h2>
        <p>${esc(item.model)} · ${item.held ? eqLoc(item) : '미보유'} · ${quantity(item)}대</p>
        <p class="hint">${
          sameRoom
            ? '수량과 위치는 변경되지 않았습니다. 다른 위치를 선택하거나 기존 장비를 확인하세요.'
            : item.held
              ? '다른 보유 항목이 남아 있어 미보유로 저장할 수 없습니다. 기존 장비의 위치와 수량을 확인하세요.'
              : '미보유로 등록된 항목이 있습니다. 해당 항목에서 보유 여부와 위치를 수정하세요.'
        }</p>
        <div class="eq-confirm-actions">
          <button class="action" type="button" data-return autofocus>${sameRoom ? '위치 다시 선택' : '입력으로 돌아가기'}</button>
          <button class="action secondary" type="button" data-open-existing>기존 장비 수정</button>
        </div>`;
      document.body.append(dialog);
      dialog.onclose = () => dialog.remove();
      dialog.onclick = (event) => {
        const button = event.target.closest('button');
        if (!button || !dialog.open) return;
        dialog.close();
        if (!modal.open || !model.isConnected || !managing()) return;
        if (button.hasAttribute('data-open-existing') && duplicates().includes(item)) editExisting(item);
        else (sameRoom ? room : held).focus();
      };
      dialog.showModal();
    }
    function editExisting(item) {
      stopLookup();
      modal.close();
      eqEdit(item);
    }
    function confirmAddition(item, amount) {
      if (document.querySelector('#eq-duplicate[open]')) return;
      const before = quantity(item);
      const after = before + amount;
      const dialog = document.createElement('dialog');
      dialog.id = 'eq-duplicate';
      dialog.setAttribute('aria-labelledby', 'eq-duplicate-title');
      dialog.setAttribute('aria-describedby', 'eq-duplicate-summary');
      dialog.innerHTML = `<h2 id="eq-duplicate-title">이미 등록된 장비입니다</h2>
        <div id="eq-duplicate-summary">
          <p>${esc(item.model)} · ${eqLoc(item)}</p>
          <div class="eq-count-change">
            <span>현재 보유<strong>${before}대</strong></span>
            <span class="eq-count-delta">${amount}대 추가 →</span>
            <span>추가 후<strong>${after}대</strong></span>
          </div>
          <p class="hint">수량만 늘어납니다. 기존 열람 등급(${esc(item.minimum)})과 담당자, 설명서는 유지됩니다.</p>
        </div>
        <div class="eq-confirm-actions">
          <button type="button" class="action" data-add-quantity>수량 추가</button>
          <button type="button" class="action secondary" data-edit-existing>기존 정보 수정</button>
          <button type="button" data-cancel-add autofocus>취소</button>
        </div>`;
      document.body.append(dialog);
      dialog.onclose = () => dialog.remove();
      dialog.onclick = (event) => {
        const button = event.target.closest('button');
        if (!button || !dialog.open) return;
        dialog.close();
        if (button.hasAttribute('data-cancel-add')) return;
        if (
          !modal.open ||
          !model.isConnected ||
          !managing() ||
          !duplicates().includes(item) ||
          !item.held ||
          held.value !== '0' ||
          !conflicts(item) ||
          quantity(item) !== before ||
          count.valueAsNumber !== amount
        )
          return;
        if (button.hasAttribute('data-edit-existing')) return editExisting(item);
        if (!button.hasAttribute('data-add-quantity')) return;
        stopLookup();
        item.quantity = after;
        modal.close();
        equipmentPage();
        notice(`${amount}대를 추가했습니다. 현재 ${after}대입니다.`);
      };
      dialog.showModal();
    }
    existing.onclick = (event) => {
      if (!managing()) return;
      if (event.target.hasAttribute('data-choose-room')) return room.focus();
      const item = duplicates().find((row) => row.id === Number(event.target.dataset.existing));
      if (item) editExisting(item);
    };
    updateLocation();
    const external = $('dialog [name=external]');
    const field = $('#eq-photo');
    const reset = $('#eq-reset-photo');
    external.oninput = () => {
      linkChanged = true;
    };
    const checkFile = review(picker, model);
    const match = $('#model-match');
    let timer,
      controller,
      status = '',
      candidates = [];
    function stopLookup() {
      clearTimeout(timer);
      controller?.abort();
      pending = false;
    }
    modal.addEventListener('close', function onClose() {
      // An earlier dialog may finish closing just after switching to an existing item.
      if (modal.open && match.isConnected) return;
      stopLookup();
      modal.removeEventListener('close', onClose);
    });
    function displayMatch() {
      const entry = found || lookup(model.value);
      const photo = samplePhoto({ id: e?.id, model: model.value, match: found });
      const src = image || photo?.uri;
      const caption = image
        ? '직접 선택한 사진'
        : photo
          ? credit(photo, entry.family)
          : pending
            ? '제품 정보와 사진을 확인하고 있습니다.'
            : !model.value.trim()
              ? '아래 모델로 시험해 보세요.'
              : entry.links?.length
                ? '표시할 사진이 없습니다. 제조사 자료를 확인하거나 사진을 추가하세요.'
                : '사진을 직접 추가할 수도 있습니다.';
      const choices = !model.value.trim() ? examples : catalog.filter((c) => c.maker === entry.maker);
      const heading = entry.code
        ? entry.maker + ' ' + entry.code
        : model.value.trim()
          ? status || '정확한 모델명을 확인하세요'
          : '모델을 입력하면 사진과 자료를 찾습니다';
      match.innerHTML = `${src ? `<img src="${src}" referrerpolicy="no-referrer" alt="장비 사진 미리보기">` : ''}
        <div><strong>${esc(heading)}</strong><small>${caption}</small>
        ${!pending && !entry.code && choices.length && !candidates.length ? `<div class="model-options">${choices.map(({ maker, code }) => `<button type="button" data-model="${code}">${entry.maker ? code : maker + ' ' + code}</button>`).join('')}</div>` : ''}
        ${candidates.length ? `<div class="model-options">${candidates.map((name) => `<button type="button" data-candidate="${esc(name)}">${esc(name)}</button>`).join('')}</div>` : ''}
        ${links(entry)}${found && !entry.links.length ? '<small>공식 주소 미확인 · 직접 추가할 수 있습니다.</small>' : ''}
        ${entry.code && pending ? '<small>제조사 자료 조회 중…</small>' : ''}
        ${entry.code && !pending && status && !photo ? `<small>${esc(status)}</small>` : ''}</div>`;
      reset.hidden = !image;
    }
    match.onclick = (event) => {
      const option = [...catalog, ...examples].find((c) => c.code === event.target.dataset.model);
      const label = event.target.dataset.candidate;
      if (!option && !candidates.includes(label)) return;
      model.value = option ? option.maker + ' ' + option.code : label;
      model.dispatchEvent(new Event('input'));
    };
    function startLookup() {
      stopLookup();
      status = '';
      candidates = [];
      const device = parseDevice(model.value);
      if (!device || (found?.source?.origin && found.links.length)) return;
      const active = new AbortController();
      controller = active;
      pending = true;
      status = '제품 조회 중…';
      timer = setTimeout(
        async () => {
          try {
            const result = await findDevice(
              device,
              AbortSignal.any([active.signal, AbortSignal.timeout(12000)]),
            );
            if (active.signal.aborted) return;
            if (result.entry) {
              const previous = found;
              found = result.entry;
              if (!found.source && previous?.source) found.source = previous.source;
              if (!found.links.length && previous?.links.length) found.links = previous.links;
            }
            candidates = result.candidates || [];
            status = result.entry
              ? result.failed
                ? '외부 조회 지연 · 기존 정보 유지'
                : ''
              : candidates.length
                ? '모델을 선택하세요'
                : localSearch
                  ? '일치하는 공식 자료를 찾지 못했습니다.'
                  : '체험 목록에 없는 모델입니다.';
          } catch {
            if (!active.signal.aborted) status = '조회에 실패했습니다. 직접 등록할 수 있습니다.';
          } finally {
            if (!active.signal.aborted && modal.open && match.isConnected) {
              pending = false;
              displayMatch();
              if (queued && managing()) {
                cancelQueue();
                form.requestSubmit();
              }
            }
          }
        },
        localSearch ? 650 : 0,
      );
    }
    let lastModel = model.value.trim();
    model.oninput = () => {
      showDuplicates();
      const text = model.value.trim();
      if (text !== lastModel) {
        // Keep newly selected files. Only inherited fields depend on the original model.
        const original = e && equipmentKey(text) === originalKey;
        found = original ? e.match : undefined;
        if (!photoChanged) image = original ? e.image : null;
        if (!linkChanged) external.value = original ? e.external || '' : '';
        if (!manualChanged) menu.value = original ? String(e.manual) : '-1';
        lastModel = text;
        showAccess();
        startLookup();
      }
      displayMatch();
    };
    reset.onclick = () => {
      cancelQueue();
      photoChanged = true;
      field.value = '';
      image = null;
      displayMatch();
    };
    startLookup();
    displayMatch();
    picker.onchange = async () => {
      const candidate = picker.files[0];
      const error = $('dialog .fail');
      const submit = $('dialog .action:not(.secondary)');
      error.textContent = '';
      manualPdf = null;
      menu.disabled = false;
      showAccess();
      if (!candidate || classify(candidate.name).blocked) return;
      picker.disabled = true;
      submit.disabled = true;
      checking = true;
      try {
        if (
          !/\.pdf$/i.test(candidate.name) ||
          candidate.size > 25 * 1024 * 1024 ||
          (await candidate.slice(0, 5).text()) !== '%PDF-' ||
          !(await candidate.slice(-2048).text()).includes('%%EOF')
        )
          throw Error();
        if (candidate !== picker.files[0]) return;
        manualPdf = candidate;
        showAccess();
        menu.disabled = true;
      } catch {
        picker.value = '';
        checkFile();
        error.textContent = '올바른 PDF 파일을 선택하세요. 최대 25 MB입니다.';
        error.scrollIntoView({ block: 'nearest' });
      } finally {
        picker.disabled = false;
        submit.disabled = false;
        checking = false;
      }
    };
    field.onchange = async () => {
      const file = field.files[0];
      const error = $('dialog .fail');
      error.textContent = '';
      if (!file) return;
      reading = true;
      field.disabled = true;
      try {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5242880)
          throw Error();
        const reader = new FileReader();
        const src = await new Promise((resolve, reject) => {
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        const img = new Image();
        img.src = src;
        await img.decode();
        if (file === field.files[0]) {
          image = src;
          photoChanged = true;
        }
      } catch {
        field.value = '';
        error.textContent = '5 MB 이하의 JPG, PNG, WebP 사진을 선택하세요.';
        error.scrollIntoView({ block: 'nearest' });
      } finally {
        reading = false;
        field.disabled = false;
        displayMatch();
      }
    };
  }
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b || !role || !['equipment', 'eqadmin'].includes(view) || !b.closest('#eq,dialog.eq-modal')) return;
    if ((b.hasAttribute('data-new-eq') || b.dataset.eqedit || b.dataset.eqdel) && !managing()) return;
    const d = b.dataset;
    const item = (id) => readableItems().find((e) => e.id === +id);
    const requested = d.detail || d.who || d.files || d.eqedit || d.eqdel;
    if (requested && !item(requested)) return;
    if (d.detail) {
      if (modal.open) modal.close();
      eqDetails(item(d.detail));
    } else if (d.who) {
      if (modal.open) modal.close();
      const entry = item(d.who);
      const mail = entry.email
        ? `<a class="eq-mail" data-source href="mailto:${encodeURIComponent(entry.email).replace('%40', '@')}">${esc(entry.email)} ${icon('open')}</a>`
        : '<p class="hint">등록된 이메일이 없습니다.</p>';
      eqDialog(
        esc(entry.who),
        `<p class="hint">장비 담당자 연락처 · 예시</p>${mail}<div class="eq-links">${readableItems()
          .filter((x) => x.who === entry.who && x.email === entry.email)
          .map(
            (x) =>
              `<button type="button" data-detail="${x.id}">${eqNo(x.id)} &nbsp; ${esc(x.title)}<br><span class="meta">${x.held ? eqLoc(x) : heldText(x)}</span></button>`,
          )
          .join('')}</div>`,
      );
    } else if (d.files) {
      expandFiles(item(d.files));
    } else if (d.manual) {
      const f = readableItems()
        .map(manualFor)
        .find((doc) => doc?.id === +d.manual);
      if (f) saveResource(f.title.replace(/[\\/:*?"<>|]/g, '_') + '.pdf', f.pdf);
    } else if (d.groupEq !== undefined) {
      groupEq = +d.groupEq;
      drawEquipment();
    } else if (d.clear !== undefined) {
      equipmentPage();
    } else if (d.newEq !== undefined || d.eqedit) eqEdit(item(d.eqedit));
    else if (d.eqdel) {
      const e = item(d.eqdel);
      eqDialog(
        '장비 삭제',
        `<p>${esc(e.title)} 장비를 목록에서 삭제할까요?</p><p class="hint">연결한 매뉴얼은 설명서 목록에 남습니다.</p>`,
        '삭제',
        () => {
          items.splice(items.indexOf(e), 1);
          equipmentPage();
          notice('체험 화면에서 장비를 삭제했습니다.');
        },
      );
    }
  });

  return equipmentPage;
}
