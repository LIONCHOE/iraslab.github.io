'use strict';

function demoLibrary() {
  // Sandbox only. These are public examples, not a server-side authorization boundary.
  let current = null;
  const people = [
    ['admin', 'owner', '교수'],
    ['manager', 'manager', '박사과정'],
    ['intern', 'member', '인턴'],
    ['masters', 'member', '석사과정'],
    ['phd', 'member', '박사과정'],
    ['professor', 'member', '교수'],
    ['staff', 'member', '행정직원'],
  ].map(([key, role, affiliation]) => ({
    key,
    email: key + '@example.org',
    role,
    affiliation,
    active: true,
    confirmed: true,
  }));
  const approved = (a) => a?.active && a.confirmed && affiliations.includes(a.affiliation);
  const canRead = (entry) => {
    if (!approved(current) || !minLevels.includes(entry?.minimum)) return false;
    if (current.role === 'manager' || current.role === 'owner') return true;
    return readingLevel[current.affiliation] >= minLevels.indexOf(entry.minimum);
  };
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
      in_kit: i < 4,
      updated_at: '2026-' + date.replace('.', '-'),
      minimum: minLevels[[0, 0, 1, 2, 1, 0, 1, 2][i]],
      is_public: false,
      object_name: i + '.txt',
      bytes: sample.size,
      sample,
    };
  });
  function requireAccess(accounts = false) {
    const explicit = current?.role === 'owner' || (!accounts && current?.role === 'manager');
    if (!approved(current) || current.pending || (!explicit && !seniorAffiliation(current.affiliation)))
      throw Error('denied');
  }
  const junior = (account) => account.role === 'member' && juniorAffiliations.includes(account.affiliation);
  return {
    canRead,
    profiles() {
      return people
        .filter(approved)
        .map(({ key, affiliation, role, email }) => ({ key, affiliation, role, email }));
    },
    async read() {
      const role = approved(current) ? current.role : null;
      return { role, badminton: !!role && !!current.badminton, affiliation: current?.affiliation, signedIn: !!role, rows: rows.filter(canRead) };
    },
    async login(key) {
      current = people.find((a) => a.key === key && approved(a)) || null;
      if (!current) fail('승인된 예시 계정을 선택하세요.');
    },
    async logout() {
      current = null;
    },
    async download(f) {
      if (!rows.includes(f) || !canRead(f)) throw Error('denied');
      return f.sample;
    },
    async save(old, fields, file) {
      requireAccess();
      if (!minLevels.includes(fields.minimum) || fields.is_public || (old && !rows.includes(old))) {
        fail('열람 등급을 확인하세요.');
      }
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
      requireAccess();
      if (!rows.includes(f)) throw Error('missing');
      rows.splice(rows.indexOf(f), 1);
      return true;
    },
    async accounts() {
      requireAccess(true);
      return people.filter(a => current.role === 'owner' || junior(a)).map(a => ({ ...a }));
    },
    async invite(email, affiliation) {
      requireAccess(true);
      if (!affiliations.includes(affiliation) ||
          (current.role !== 'owner' && !juniorAffiliations.includes(affiliation))) fail('소속을 확인하세요.');
      if (people.some(a => a.email.toLowerCase() === email.trim().toLowerCase())) fail('이미 등록된 계정입니다.');
      people.push({
        key: crypto.randomUUID(),
        email,
        role: 'member',
        affiliation,
        active: true,
        confirmed: false,
      });
    },
    async updatePermissions(a, level, affiliation, badminton) {
      requireAccess(true);
      const user = people.find((p) => p.key === a.key);
      if (current.role !== 'owner' || !user || user === current || user.role === 'owner' ||
          !!user.badminton !== !!a.badminton ||
          (badminton && !user.badminton && (!approved(user) || user.pending))) throw Error('denied');
      await this.setAccount(user.email, level, user.active, affiliation);
      user.badminton = badminton;
    },
    async setAccount(email, level, active, affiliation) {
      requireAccess(true);
      email = email.trim().toLowerCase();
      const user = people.find((a) => a.email.toLowerCase() === email);
      if (user === current || (current.role !== 'owner' &&
          ((user && !junior(user)) || level !== 'member' || !juniorAffiliations.includes(affiliation))))
        throw Error('denied');
      if (
        user?.role === 'owner' ||
        !['member', 'manager'].includes(level) ||
        !affiliations.includes(affiliation)
      )
        fail('소속과 권한을 확인하세요.');
      if (user) Object.assign(user, { active, role: level, affiliation });
      else
        people.push({ key: crypto.randomUUID(), email, active, role: level, affiliation, confirmed: true });
    },
  };
}
