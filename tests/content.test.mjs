import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  brandRelationship,
  getReportsByIds,
  historyEvidenceIds,
  nextAction,
  organization,
  organizationPlans,
  participationWays,
  reports,
  reportsById,
  timeline,
} from '../app/_data/content.js';
import { toIsoDate } from '../app/_lib/date.js';
import { officialThreadsUrl, openChatUrl } from '../app/_lib/site.js';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));

test('모든 회차에 대표 포스터가 최대 2장 연결된다', async () => {
  assert.equal(timeline.length, 27);
  assert.deepEqual(timeline.map((item) => item.session), ['1회차', '2회차', '3회차', '4회차', '5회차', '6회차', '7회차', '8회차', '9회차', '10회차', '11회차', '12회차', '13회차', '14회차', '15회차', '16회차', '17회차', '18회차', '19회차', '20회차', '21회차', '22회차', '23회차', '24회차', '25회차', '26회차', '27회차']);
  assert.deepEqual(timeline.map((item) => item.posters.length), [1, 2, 2, 2, 2, 1, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
  assert.equal(timeline.reduce((total, item) => total + item.posters.length, 0), 33);
  assert.deepEqual(timeline.slice(17).map((item) => [item.date, item.time, item.place]), [
    ['2026. 10. 10', '17:00 — 19:00', '인계동 나혜석거리'],
    ['2026. 10. 17', '17:00 — 19:00', '인계동 나혜석거리'],
    ['2026. 10. 24', '17:00 — 19:00', '인계동 나혜석거리'],
    ['2026. 10. 31', '17:00 집결', '수원역 10번 출구 집결'],
    ['2026. 11. 07', '15:00 집결', '서울 경복궁역(3호선) 1번 출구'],
    ['2026. 11. 14', '17:00', '인계동 나혜석거리'],
    ['2026. 11. 21', '17:00', '인계동 나혜석거리'],
    ['2026. 11. 28', '17:00', '인계동 나혜석거리'],
    ['2026. 12. 05', '17:00', '인계동 나혜석거리'],
    ['2026. 12. 12', '17:00', '인계동 나혜석거리'],
  ]);
  assert.equal(timeline[17].photos.length, 6);
  assert.equal(timeline[18].photos.length, 3);
  assert.equal(timeline[19].photos.length, 2);

  await Promise.all(timeline.flatMap((item) => item.posters.map((poster) => (
    access(`${projectRoot}public${poster.src}`)
  ))));
});

test('회차별 현장 사진이 중복 없이 연결된다', async () => {
  const photos = timeline.flatMap((item) => item.photos ?? []);

  assert.deepEqual(timeline.map((item) => item.photos.length), [2, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2, 3, 2, 2, 3, 5, 13, 6, 3, 2, 16, 2, 34, 15, 8, 4, 4]);
  assert.equal(photos.length, 143);
  assert.equal(new Set(photos.map((photo) => photo.src)).size, photos.length);
  photos.forEach((photo) => {
    assert.match(photo.src, /^\/images\/history\/session-\d{2}\/field-\d{2}\.webp$/);
    assert.ok(photo.alt);
    assert.ok(photo.label);
    assert.ok(photo.width > 0);
    assert.ok(photo.height > 0);
  });

  await Promise.all(photos.map((photo) => access(`${projectRoot}public${photo.src}`)));
});

test('언론 원문은 canonical 컬렉션에서 ID와 URL 중복 없이 관리된다', () => {
  const ids = reports.map((item) => item.id);
  const links = reports.map((item) => item.href);

  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(links).size, links.length);
  links.forEach((link) => assert.doesNotThrow(() => new URL(link)));
  reports.forEach((item) => {
    assert.ok(item.relation);
    assert.ok(['direct', 'related', 'interview', 'citizen'].includes(item.usage));
  });
});

test('발자취는 canonical 기사 ID만 참조한다', () => {
  assert.ok(historyEvidenceIds.every((id) => typeof id === 'string'));
  assert.deepEqual(getReportsByIds(historyEvidenceIds), historyEvidenceIds.map((id) => reportsById[id]));
  historyEvidenceIds.forEach((id) => assert.ok(reportsById[id]));

  timeline.flatMap((item) => item.reportIds ?? []).forEach((id) => {
    assert.ok(reportsById[id]);
  });
});

test('언론 필터 네 분류에는 각각 확인 가능한 기록이 있다', () => {
  ['direct', 'related', 'interview', 'citizen'].forEach((usage) => {
    assert.ok(reports.some((report) => report.usage === usage));
  });
});

test('기사 URL과 표시 매체명이 일치한다', () => {
  assert.equal(reportsById['tvchosun-suwon-20260613'].media, 'TV조선');
});

test('모든 언론 기록에 출처가 표시된 로컬 이미지가 연결된다', async () => {
  reports.forEach((item) => {
    assert.match(item.image, /^\/images\/news\//);
    assert.ok(item.imageAlt);
    assert.ok(item.imageCredit);
  });

  await Promise.all([...new Set(reports.map((item) => item.image))].map((image) => (
    access(`${projectRoot}public${image}`)
  )));
});

test('올공두컷을 직접 다룬 고유 언론 원문이 별도 분류된다', () => {
  const olgongReports = reports.filter((item) => item.project === 'olgong');

  assert.equal(olgongReports.length, 3);
  assert.deepEqual(
    olgongReports.map((item) => item.media).sort(),
    ['위키트리', '이데일리', '중앙일보'].sort(),
  );
});

test('브라우저와 모바일용 아이콘 파일이 준비된다', async () => {
  await Promise.all([
    'favicon.svg',
    'favicon.ico',
    'apple-touch-icon.png',
    'icon-192.png',
    'icon-512.png',
  ].map((icon) => access(`${projectRoot}public/${icon}`)));
});

test('창립 회의 자료의 임원진과 운영계획이 정확히 반영된다', () => {
  assert.deepEqual(organization, [
    ['01', '감사', '최문영'],
    ['02', '재무', '이철우'],
    ['03', '사무국장', '김민섭'],
    ['04', '특별위원장', '한동원'],
    ['05', '청년위원장', '박장훈'],
    ['06', '기획위원장', '장동재'],
  ]);
  assert.deepEqual(organizationPlans.map(([, plan]) => plan), [
    '고유번호증 발급 추진',
    '단체 명의 통장 개설',
    '회원 및 후원회원 모집',
  ]);
});

test('오픈 카톡 링크는 공식 초대 주소를 사용한다', () => {
  assert.equal(openChatUrl, 'https://invite.kakao.com/tc/MqzolmVhza');
});

test('메인 Threads CTA는 공식 계정 주소를 사용한다', () => {
  assert.equal(officialThreadsUrl, 'https://www.threads.com/@fairly_evenly?igshid=NTc4MTIwNjQ2YQ==');
});

test('브랜드 관계와 참여 상태가 한 데이터 원천에서 관리된다', () => {
  assert.equal(
    brandRelationship,
    '경기우파청년들은 상위 단체이며, 공정선거시민행동은 경기우파청년들의 첫 시민행동입니다.',
  );
  assert.equal(participationWays.length, 3);
  assert.deepEqual(participationWays.map((way) => way.title), ['현장 참여', '운영 지원', '소식 확인']);
  assert.equal(nextAction.status, 'preparing');
  assert.equal(nextAction.label, '다음 일정 준비 중');
});

test('메인 정체성 영역은 세 가지 행동 원칙을 강조한다', async () => {
  const home = await readFile(`${projectRoot}app/page.jsx`, 'utf8');

  assert.match(
    home,
    /좌우가 아닌 <em>원칙<\/em>을, 의혹이 아닌 <em>대안<\/em>을, 침묵이 아닌 <em>행동<\/em>을 향합니다\./,
  );
});

test('메인은 두 시민행동과 여정·참여 흐름을 함께 보여준다', async () => {
  const home = await readFile(`${projectRoot}app/page.jsx`, 'utf8');

  assert.match(home, /className="featured-news reveal"/);
  assert.match(home, /className="campaign-feature reveal"/);
  assert.match(home, /<h3>올공두컷<\/h3>/);
  assert.match(home, /className="journey-preview section-pad"/);
  assert.match(home, /<span \/> JOIN US/);
  assert.equal(reports.filter((report) => report.project === 'olgong').length, 3);
});

test('모든 주요 페이지에 참여 CTA가 하나 있고 join 라우트가 연결된다', async () => {
  const pages = [
    ['app/page.jsx', 'data-primary-cta'],
    ['app/about/page.jsx', '<PageActions'],
    ['app/activities/page.jsx', '<PageActions'],
    ['app/history/page.jsx', '<PageActions'],
    ['app/news/page.jsx', '<PageActions'],
    ['app/organization/page.jsx', '<PageActions'],
    ['app/join/page.jsx', '<PageActions'],
  ];

  await Promise.all(pages.map(async ([path, marker]) => {
    const source = await readFile(`${projectRoot}${path}`, 'utf8');
    assert.equal(source.split(marker).length - 1, 1, `${path}의 primary CTA`);
  }));

  const header = await readFile(`${projectRoot}app/_components/SiteHeader.jsx`, 'utf8');
  const sitemap = await readFile(`${projectRoot}app/sitemap.js`, 'utf8');
  assert.match(header, /href="\/join"/);
  assert.doesNotMatch(header, /openChatUrl/);
  assert.match(sitemap, /'\/join'/);
});

test('표시 날짜를 ISO 날짜로 변환한다', () => {
  assert.equal(toIsoDate('2026. 06. 13'), '2026-06-13');
  [...timeline, ...reports].forEach((item) => {
    assert.match(toIsoDate(item.date), /^\d{4}-\d{2}-\d{2}$/);
  });
});

test('12~27회차는 확인된 포스터 일정으로 등록된다', () => {
  assert.deepEqual(timeline.slice(11).map(({ date, time, place }) => ({ date, time, place })), [
    { date: '2026. 08. 29', time: '17:00 — 19:00', place: '인계동 나혜석거리' },
    { date: '2026. 09. 05', time: '17:00 — 19:00', place: '인계동 나혜석거리' },
    { date: '2026. 09. 12', time: '17:00 — 19:00', place: '인계동 나혜석거리' },
    { date: '2026. 09. 19', time: '17:00 — 19:00', place: '인계동 나혜석거리' },
    { date: '2026. 09. 26', time: '17:00 — 19:00', place: '인계동 나혜석거리' },
    { date: '2026. 10. 03', time: '17:00 — 19:00', place: '인계동 나혜석거리' },
    { date: '2026. 10. 10', time: '17:00 — 19:00', place: '인계동 나혜석거리' },
    { date: '2026. 10. 17', time: '17:00 — 19:00', place: '인계동 나혜석거리' },
    { date: '2026. 10. 24', time: '17:00 — 19:00', place: '인계동 나혜석거리' },
    { date: '2026. 10. 31', time: '17:00 집결', place: '수원역 10번 출구 집결' },
    { date: '2026. 11. 07', time: '15:00 집결', place: '서울 경복궁역(3호선) 1번 출구' },
    { date: '2026. 11. 14', time: '17:00', place: '인계동 나혜석거리' },
    { date: '2026. 11. 21', time: '17:00', place: '인계동 나혜석거리' },
    { date: '2026. 11. 28', time: '17:00', place: '인계동 나혜석거리' },
    { date: '2026. 12. 05', time: '17:00', place: '인계동 나혜석거리' },
    { date: '2026. 12. 12', time: '17:00', place: '인계동 나혜석거리' },
  ]);
  assert.ok(timeline.slice(17).every((item) => item.photos.length > 0));
  assert.doesNotMatch(timeline[17].body, /개최 여부는 확인되지 않았습니다/);
});

test('추석 현수막 기록은 문구와 사진 파일을 함께 가진다', async () => {
  const { chuseokBanner } = await import('../app/_data/content.js');

  assert.equal(chuseokBanner.slogans.length, 2);
  assert.equal(chuseokBanner.photos.length, 8);
  assert.equal(new Set(chuseokBanner.photos.map((photo) => photo.src)).size, 8);
  chuseokBanner.photos.forEach((photo) => {
    assert.ok(photo.alt);
    assert.ok(photo.label);
  });

  await Promise.all(chuseokBanner.photos.map((photo) => access(`${projectRoot}public${photo.src}`)));
});
