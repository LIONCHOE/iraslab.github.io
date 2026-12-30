'use strict';

function demoLibrary() {
  let role = null;
  const people = [
    { email: 'owner@example.org', role: 'owner', active: true, confirmed: true },
    { email: 'student@example.org', role: 'member', active: true, confirmed: true },
    { email: 'manager@example.org', role: 'manager', active: true, confirmed: true },
  ];
  const rows = [
    ['신입생 연구실 생활 안내서', 'Lab Guide', 'PDF', '2.4', '12.18', '입실 준비와 첫 주 일정'],
    ['연구 환경 설정 가이드', 'Software', 'PDF', '1.8', '12.16', 'Python과 MATLAB 설치'],
    ['세미나 발표 양식', 'Templates', 'PPTX', '3.2', '12.12', '연구 진행 상황 발표용 슬라이드'],
    ['Radar Fundamentals', 'Research', 'PDF', '5.0', '12.09', '레이더 신호의 송수신과 거리 추정'],
    ['신호처리 실습 예제', 'Research', 'ZIP', '4.6', '11.27', 'FFT와 거리 프로파일 실습'],
    ['연구실 시설 이용 안내', 'Lab Guide', 'PDF', '0.9', '11.14', '공용 장비 예약과 사용 절차'],
    ['논문 리뷰 작성 양식', 'Templates', 'DOCX', '0.4', '11.02', '핵심 아이디어와 실험 결과 정리'],
    ['MATLAB 실습 환경', 'Software', 'ZIP', '6.8', '10.15', '기본 설정과 예제 스크립트'],
  ].map(([title, category, , , date, description], i) => {
    const sample = new Blob(['IRAS Lab · 다운로드 시험용 예시 자료\n' + title + '\n' + description], {
      type: 'text/plain',
    });
    return {
      id: String(i),
      title,
      category,
      description,
      step: [1, 2, 4, 3, 3, 1, 4, 2][i],
      in_kit: i < 4,
      updated_at: '2026-' + date.replace('.', '-'),
      is_public: i === 5,
      object_name: i + '.txt',
      bytes: sample.size,
      sample,
    };
  });
  function requireRole(...roles) {
    if (!roles.includes(role)) throw Error('denied');
  }
  return {
    async read() {
      return { role, signedIn: !!role, rows: rows.filter((f) => role || f.is_public) };
    },
    async login(key) {
      role = key === 'admin' ? 'owner' : key === 'manager' ? 'manager' : 'member';
    },
    async logout() {
      role = null;
    },
    async download(f) {
      if (!f.is_public) requireRole('owner', 'member', 'manager');
      return f.sample;
    },
    async save(old, fields, file) {
      requireRole('owner', 'manager');
      const sample = file || old.sample;
      const obj = {
        ...fields,
        updated_at: new Date().toISOString(),
        sample,
        bytes: sample.size,
        object_name: sample.name || 'example.txt',
      };
      if (old) Object.assign(old, obj);
      else rows.unshift({ ...obj, id: crypto.randomUUID() });
      return true;
    },
    async remove(f) {
      requireRole('owner', 'manager');
      rows.splice(rows.indexOf(f), 1);
      return true;
    },
    async accounts() {
      requireRole('owner');
      return people;
    },
    async invite() {
      requireRole('owner');
      people.push({
        email: 'invite' + people.length + '@example.org',
        role: 'member',
        active: true,
        confirmed: false,
      });
    },
    async setAccount(email, level, active) {
      requireRole('owner');
      const user = people.find((a) => a.email === email);
      if (user) Object.assign(user, { active, role: level });
      else people.push({ email, active, role: level, confirmed: true });
    },
  };
}
