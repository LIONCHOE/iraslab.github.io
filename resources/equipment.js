'use strict';

// Example data and edits live only in the sandbox tab. No storage or live session.
function createEquipmentDemo({ photos: eqAssets, manuals: manualBytes, previews }) {
  if (!resourceDemo) throw Error('Demo only');
  const managing = () => view === 'eqadmin' && (role === 'owner' || role === 'manager');
  const data = [];
  let next = 14;
  const rooms = ['RF 측정실', '신호 계측실', '레이더 실험실'];
  const spots = ['측정대 A', '측정대 B', '측정대 C', '측정대 D'];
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
      0,
      '2포트 S-파라미터 측정',
      '안테나와 필터의 반사·전송 특성 확인',
      '사용한 교정 키트와 케이블을 기록해 주세요.',
    ],
    [
      'Vector Signal Generator',
      'Keysight N5172B',
      0,
      3,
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
      2,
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
      0,
      2,
      3,
      '밀리미터파 레이더 평가 보드',
      '실내 거리 및 움직임 실험',
      '반출이 필요하면 담당자에게 먼저 문의해 주세요.',
    ],
    [
      'DC Power Supply',
      'Keysight E36311A',
      2,
      3,
      3,
      2,
      '3채널 직류 전원',
      '실험 장치용 전원 공급',
      '전용 케이블은 측정대 서랍에 보관합니다.',
    ],
  ].map(([title, model, r, s, g, who, spec, use, note], i) => ({
    id: i + 1,
    title,
    model,
    r,
    s,
    g,
    who: peopleEq[who],
    email: sampleMail[who],
    held: true,
    spec,
    use,
    note,
    photo: i,
    manual: i + 8,
  }));
  const eqManuals = items.map((e, i) => {
    const pdf = new Blob([Uint8Array.from(atob(manualBytes[i]), (c) => c.charCodeAt(0))], {
      type: 'application/pdf',
    });
    return {
      id: e.manual,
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
  const eqNo = (i) => String(i).padStart(2, '0');
  const heldText = (e) => ownership[e.held ? 0 : 1];
  const eqHeld = (e) => `<span class="eq-held" data-held="${e.held}">${heldText(e)}</span>`;
  const eqLoc = (e) => (e.held ? rooms[e.r] + ' ' + (301 + e.r) + '호 · ' + spots[e.s] : '—');
  const eqPhoto = (e) => e.image || eqAssets[e.photo]?.uri;
  const eqImage = (e) =>
    eqPhoto(e)
      ? `<img class="eq-img" alt="${esc(e.title)}" src="${eqPhoto(e)}">`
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
   ...new Set(items.map((e) => e.who)),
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
    const f = data.find((x) => x.id === e.manual && x.pdf);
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
    const manual = data.find((f) => f.id === e.manual && f.pdf);
    const info = [
      'IRAS 장비 정보표 (예시)',
      e.title,
      e.model,
      '',
      '보유 여부  ' + heldText(e),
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
    const count = data.some((f) => f.id === e.manual) ? 3 : 2;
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
    viewer.querySelector('[data-reader-save]').onclick = () => saveResource(file.name, file.blob);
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
    panel.innerHTML = `<div class="file-tools">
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
    const shown = items.filter(
      (e) =>
        (groupEq < 0 || groupEq === e.g) &&
        (!val('#eq-room') || (e.held && e.r === +val('#eq-room'))) &&
        (!val('#eq-owner') || e.who === val('#eq-owner')) &&
        [e.title, e.model, eqLoc(e), e.who, eqNo(e.id), exampleNames[e.id - 1] || '', heldText(e)]
          .join(' ')
          .toLowerCase()
          .includes(term),
    );
    document
      .querySelectorAll('[data-group-eq]')
      .forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.groupEq === groupEq)));
    $('#total-eq').textContent =
      shown.length === items.length ? items.length + '대' : shown.length + ' / ' + items.length + '대';
    $('#eq-list').innerHTML = shown.length
      ? `<div class="eq-row header ${admin ? 'manage' : ''}"><span>No.</span><span>장비명 / 모델</span><span>위치</span><span>담당자</span><span>보유 여부</span><span>${admin ? '사용 설명서' : '관련 자료'}</span></div>` +
        shown
          .map(
            (e) => `<article class="eq-row ${admin ? 'manage' : ''}">
 <span class="eq-id">${eqNo(e.id)}</span><button data-detail="${e.id}">${eqImage(e)}</button>
 <button class="eq-name" data-detail="${e.id}"><h3>${esc(e.title)}</h3><p>${esc(e.model)}</p></button>
 <div class="eq-location">${e.held ? `${rooms[e.r]}<small>${301 + e.r}호 · ${spots[e.s]}</small>` : '—'}</div>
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
    const source = eqAssets[e.photo];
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
 ${source && !e.image ? `<a class="credit" data-source href="${esc(source.url)}" rel="noopener noreferrer" target="_blank">사진 출처 · ${esc(source.name)} ↗</a>` : ''}
 <dl class="eq-info">${fields.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v || '미등록')}</dd></div>`).join('')}
 <div><dt>담당자</dt><dd>${eqOwner(e)}</dd></div></dl>
 ${manualLink(e, true)}
 <p class="hint">실제 보유 장비와 담당 정보를 확인하기 전의 예시입니다.</p>`,
    );
  }
  function eqEdit(e) {
    const input = (key, title, required = false) =>
      `<label>${title}<input class="field" name="${key}" maxlength="${required ? 52 : 120}" ${required ? 'required' : ''} value="${esc(e?.[key] || '')}"></label>`;
    const choice = (key, title, values, index) =>
      `<label>${title}<select class="field" name="${key}">${values.map((v, i) => `<option value="${i}" ${i === index ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>`;
    const empty = rooms
      .flatMap((room, r) => spots.map((spot, s) => ({ r, s })))
      .find((p) => !items.some((it) => it.held && it.r === p.r && it.s === p.s));
    const start = e || empty || { r: 0, s: 0 };
    let image = e?.image;
    let reading = false,
      checking = false,
      manualPdf = null;
    eqDialog(
      e ? '장비 정보 수정' : '장비 등록',
      `<p class="hint">체험용 정보만 입력하세요. 새로고침하면 초기화됩니다.</p>
 <div class="pair contact-fields">
 ${choice('held', '보유 여부', ownership, e?.held === false ? 1 : 0)}
 <label>담당자 이름<input class="field" name="who" list="eq-contacts" maxlength="52" required value="${esc(e?.who || '')}"></label>
 <label>연락 이메일 (선택)<input type="email" class="field" name="email" maxlength="150" placeholder="name@example.org" value="${esc(e?.email || '')}"></label></div>
 <datalist id="eq-contacts">${[...new Set(items.map((it) => it.who))]
   .sort()
   .map((name) => `<option value="${esc(name)}"></option>`)
   .join('')}</datalist>
 <div class="pair">${input('title', '장비명', true)}${input('model', '제조사 / 모델명', true)}</div>
 ${choice('g', '분류', groups, e?.g)}
 <div class="pair" id="eq-location-fields">${choice(
   'r',
   '위치',
   rooms.map((room, r) => 301 + r + '호 ' + room),
   start.r,
 )}${choice('s', '측정대', spots, start.s)}</div>
 <label>장비 사진 (선택)<input id="eq-photo" type="file" class="field" accept="image/jpeg,image/png,image/webp"></label>
 <div class="pdf-field">
 <label>장비 설명서 연결<select name="manual" class="field"><option value="-1">미등록</option>${data
   .filter((f) => f.pdf)
   .map((f) => `<option value="${f.id}" ${e?.manual === f.id ? 'selected' : ''}>${esc(f.title)}</option>`)
   .join('')}</select></label>
 <label>새 PDF 등록 또는 교체<input id="manual-file" type="file" class="field" accept=".pdf,application/pdf"></label>
 <p class="hint">새 파일을 선택하면 이 장비에 연결됩니다. 이전 파일은 설명서 목록에 남습니다. 최대 25 MB이며 창을 새로고침하면 초기화됩니다.</p>
 </div>
 ${input('spec', '주요 사양')}${input('use', '용도')}${input('note', '이용 시 주의사항')}
 <p class="fail" role="alert"></p>`,
      '저장',
      (fd) => {
        const fail = (msg) => {
          const f = $('dialog .fail');
          f.textContent = msg;
          f.scrollIntoView({ block: 'nearest' });
          return false;
        };
        if (reading || checking) return fail('파일을 확인하는 중입니다.');
        if (!managing()) return false;
        const edited = Object.fromEntries(fd);
        edited.held = edited.held === '0';
        for (const key of ['g', 'r', 's', 'manual']) edited[key] = Number(edited[key]);
        for (const key of ['title', 'who', 'model'])
          if (!edited[key].trim()) return fail('장비명, 모델명, 담당자를 입력하세요.');
        if (edited.held && items.some((v) => v !== e && v.held && v.r === edited.r && v.s === edited.s))
          return fail('해당 측정대에는 이미 장비가 있습니다. 다른 위치를 선택하세요.');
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
        const value = { ...edited, who: edited.who.trim(), image };
        if (e) Object.assign(e, value);
        else items.push({ ...value, id: nextEq++ });

        equipmentPage();
        notice('장비 정보를 체험 화면에 반영했습니다.');
      },
    );
    const held = $('dialog [name=held]');
    const updateLocation = () => {
      $('#eq-location-fields').hidden = held.value === '1';
    };
    held.onchange = updateLocation;
    updateLocation();
    const who = $('dialog [name=who]'),
      email = $('dialog [name=email]');
    let autoEmail = email.value;
    who.oninput = () => {
      if (email.value !== autoEmail) return;
      const contact = items.find((it) => it.who === who.value.trim() && it.email);
      autoEmail = email.value = contact?.email || '';
    };
    const picker = $('#manual-file');
    const menu = $('dialog [name=manual]');
    picker.onchange = async () => {
      const candidate = picker.files[0];
      const error = $('dialog .fail');
      const submit = $('dialog .action:not(.secondary)');
      error.textContent = '';
      manualPdf = null;
      menu.disabled = false;
      if (!candidate) return;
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
        manualPdf = candidate;
        menu.disabled = true;
      } catch {
        picker.value = '';
        error.textContent = '올바른 PDF 파일을 선택하세요. 최대 25 MB입니다.';
        error.scrollIntoView({ block: 'nearest' });
      } finally {
        picker.disabled = false;
        submit.disabled = false;
        checking = false;
      }
    };
    const field = $('#eq-photo');
    field.onchange = async () => {
      const file = field.files[0];
      const error = $('dialog .fail');
      error.textContent = '';
      image = e?.image;
      if (!file) return;
      reading = true;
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
        image = src;
      } catch {
        field.value = '';
        error.textContent = '5 MB 이하의 JPG, PNG, WebP 사진을 선택하세요.';
        error.scrollIntoView({ block: 'nearest' });
      } finally {
        reading = false;
      }
    };
  }
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b || !role || !['equipment', 'eqadmin'].includes(view) || !b.closest('#eq,dialog.eq-modal')) return;
    if ((b.hasAttribute('data-new-eq') || b.dataset.eqedit || b.dataset.eqdel) && !managing()) return;
    const d = b.dataset;
    const item = (id) => items.find((e) => e.id === +id);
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
        `<p class="hint">장비 담당자 연락처 · 예시</p>${mail}<div class="eq-links">${items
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
      const f = data.find((doc) => doc.id === +d.manual);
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
