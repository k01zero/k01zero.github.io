// 가짜 데이터 — 원본 앱의 디버그용 가짜 저장소(app/src/debug/.../data/Fake*.kt) 시드 사용자 '김야무'를 옮겼습니다.
// 화면끼리 같이 쓰는 것만 여기 둡니다. 한 기능만 쓰는 자세한 데이터는 js/data/<기능>.js에 둡니다.
// 값을 바꾼 뒤에는 core.bump()를 불러 아래 깔린 화면이 돌아올 때 다시 그려지게 합니다.
import { TODAY, addDays } from './fmt.js';

export const user = {
  name: '김야무', birth: '1999.03.14', phone: '010-1234-5678', email: 'yamu@example.com', joinedAt: '2026.11.01',
  pin: '135790',
};

/** 연결 계좌 — FakeUser · FakeBank */
export const accounts = [
  { id: 1, bank: 'KB국민은행', name: 'KB국민은행 입출금', last4: '1234', balance: 412_000, primary: true, color: '#FFBC00', short: 'KB' },
  { id: 2, bank: '신한은행', name: '신한 주거래 통장', last4: '5678', balance: 268_000, primary: false, color: '#0046FF', short: '신한' },
];
export const totalBalance = () => accounts.reduce((s, a) => s + a.balance, 0);

/**
 * 등록 카드 — userCardId = 순서 + 11. img는 img/cards/*.webp
 * nick 짧은 이름(목록), payDay 결제일, recognized 이번 달 인정 실적(data/perf.js 시드와 같게), check 체크카드
 */
export const cards = [
  { id: 11, nick: 'KB 톡톡', issuer: 'KB국민카드', short: 'KB국민', name: 'KB국민 청춘대로 톡톡카드', last4: '1021', payDay: 14, recognized: 270_000, color: '#FFBC00', ink: '#191F28', img: 'kb_toktok', check: false, account: 1 },
  { id: 12, nick: '현대 ZERO', issuer: '현대카드', short: '현대', name: '현대카드ZERO Edition3(포인트형)', last4: '3310', payDay: 14, recognized: 150_000, color: '#1A1A1A', img: 'hyundai_zero3', check: false, account: 1, isDefault: true },
  { id: 13, nick: '롯데 LIKIT', issuer: '롯데카드', short: '롯데', name: 'LOCA LIKIT Shop', last4: '7782', payDay: 14, recognized: 320_000, color: '#E60012', img: 'lotte_likit_shop', check: false, account: 1 },
  { id: 14, nick: '삼성 iD ON', issuer: '삼성카드', short: '삼성', name: '삼성 iD ON 카드', last4: '4410', payDay: 15, recognized: 180_000, color: '#1428A0', img: 'samsung_id_on', check: false, account: 1 },
  { id: 15, nick: '신한 Mr.Life', issuer: '신한카드', short: '신한', name: '신한카드 Mr.Life', last4: '5096', payDay: 20, recognized: 320_000, color: '#0046FF', img: 'shinhan_mrlife', check: false, account: 2 },
  { id: 16, nick: 'KB 노리2 KB Pay', issuer: 'KB국민카드', short: 'KB국민', name: 'KB국민 노리2 체크카드(KB Pay)', last4: '8823', payDay: null, recognized: 210_000, color: '#60584C', img: 'kb_nori2', check: true, account: 1 },
];
/** 카드 추가(C-11)에서 새로 찾는 카드 */
export const newCard = { id: 17, nick: '하나 트래블로그', issuer: '하나카드', short: '하나', name: '하나카드 트래블로그 체크카드', last4: '5527', payDay: null, recognized: 0, color: '#009490', img: 'hana_travelog', check: true, account: 1 };
export const cardById = id => cards.find(c => c.id === id) || (newCard.id === id ? newCard : null);

/** 이번 달 이용 혜택 — FakeHomeRepository.SEED_BENEFITS. kind: DISCOUNT | CASHBACK | POINT, done: 확정 */
export const benefits = [
  { card: 11, kind: 'DISCOUNT', amount: 9_800, done: true },
  { card: 15, kind: 'DISCOUNT', amount: 6_500, done: true },
  { card: 16, kind: 'DISCOUNT', amount: 3_000, done: true },
  { card: 11, kind: 'DISCOUNT', amount: 6_000, done: false },
  { card: 15, kind: 'CASHBACK', amount: 4_100, done: false },
  { card: 16, kind: 'POINT', amount: 3_000, done: false },
];
export const KIND_LABEL = { DISCOUNT: '할인', CASHBACK: '캐시백', POINT: '적립' };
export function benefitSummary() {
  const confirmed = benefits.filter(b => b.done).reduce((s, b) => s + b.amount, 0);
  const pending = benefits.filter(b => !b.done).reduce((s, b) => s + b.amount, 0);
  const byType = ['DISCOUNT', 'CASHBACK', 'POINT'].map(kind => {
    const list = benefits.filter(b => b.kind === kind);
    const done = list.filter(b => b.done).reduce((s, b) => s + b.amount, 0);
    const wait = list.filter(b => !b.done).reduce((s, b) => s + b.amount, 0);
    return { kind, label: KIND_LABEL[kind], done, wait, pendingOnly: done === 0 && wait > 0 };
  });
  return { month: TODAY.getMonth() + 1, from: '11/1', to: `${TODAY.getMonth() + 1}/${TODAY.getDate()}`, confirmed, pending, byType };
}

/**
 * 남은 혜택 한도 — FakeHomeRepository limits. left: 남은 금액(null이면 횟수형), status: NEAR_END(임박) | EXHAUSTED(소진)
 */
export const limits = [
  { card: 16, name: 'GS25·CU 5% 할인', left: 1_100, total: 5_000, status: 'NEAR_END' },
  { card: 15, name: 'TIME 서비스 10% 할인', left: 6_700, total: 10_000 },
  { card: 15, name: '통신비 할인(월 1회)', left: null, count: '1회 남음' },
  { card: 11, name: '스타벅스 50% 할인', left: 5_800, total: 13_300 },
  { card: 14, name: '생활 업종 공유 한도', left: 2_600, total: 10_000 },
  { card: 13, name: '쿠팡·편의점 공유 한도', left: 0, total: 10_000, status: 'EXHAUSTED' },
];
/** 홈 '놓치기 아까운 혜택' — 남은 금액이 있는 한도, 큰 순 */
export const missedLimits = () => limits.filter(l => l.left > 0 && l.status !== 'NEAR_END').sort((a, b) => b.left - a.left)
  .concat(limits.filter(l => l.status === 'NEAR_END'));
export const limitsLeftTotal = () => limits.reduce((s, l) => s + (l.left || 0), 0);   // 16,200원(H-05)

/** 오늘 쓰기 좋은 카드 · 할 일 */
export const todayCard = { card: 11, text: '스타벅스 50% · 버거 20% 할인' };
export const todos = [
  { card: 13, text: '롯데카드는 통신비만 옮기면 채워져요' },
  { card: 14, text: '삼성카드는 안 채우는 게 유리해요' },
];

/** 알림 — FakeReportAndMy.seedNotifications. at: 며칠 전 · 시각, target: 누르면 갈 화면 */
export const notifications = [
  { id: 9005, title: '롯데카드, 추가 지출 없이 채울 수 있어요', body: '통신비만 롯데카드로 옮기면 40만 원 실적을 채워요', read: false, daysAgo: 0, time: '08:30', go: 'cardPerf', params: { card: 13 } },
  { id: 9004, title: 'KB국민카드 스타벅스 할인 한도가 5,800원 남았어요', body: null, read: false, daysAgo: 1, time: '12:30', go: 'limits' },
  { id: 9003, title: '삼성카드는 실적을 채우지 않는 게 유리해요', body: null, read: false, daysAgo: 1, time: '08:30', go: 'cardPerf', params: { card: 14 } },
  { id: 9002, title: '월세 250,000원 출금 예정이에요', body: '잔고예보에서 월급 전 잔액을 확인해 보세요', read: true, daysAgo: 2, time: '08:30', go: 'forecast' },
  { id: 9001, title: '새 기기에서 로그인했어요', body: 'Chrome · Windows', read: true, daysAgo: 14, time: '21:14', go: null },
];
export const unreadCount = () => notifications.filter(n => !n.read).length;
export const notiDate = n => addDays(TODAY, -n.daysAgo);

/**
 * 이번 세션에 한 결제(P-07 영수증). 결제 기능이 addPayment로 넣고, 다른 기능은 onPayment로 따라 바뀝니다.
 * receipt: { id, merchant, amount, card, benefit, benefitName, kind: 'INSTANT'|'BILLING'|'CASHBACK'|'POINT', months, paidAt: Date }
 */
export const payments = [];
const paymentListeners = new Set();
/** 받침에 따라 '로' / '으로'(ㄹ 받침은 '로') */
const withRo = w => { const ch = w.trim().slice(-1); const j = /[가-힣]/.test(ch) ? (ch.charCodeAt(0) - 0xAC00) % 28 : 0; return w + (j === 0 || j === 8 ? '로' : '으로'); };
export const onPayment = f => paymentListeners.add(f);
export function addPayment(r) {
  payments.unshift(r);
  if (r.benefit > 0) benefits.push({ card: r.card, kind: r.kind === 'INSTANT' || r.kind === 'BILLING' ? 'DISCOUNT' : r.kind, amount: r.benefit, done: r.kind === 'INSTANT' });
  notifications.unshift({ id: r.id, title: '결제 승인', body: `${r.merchant} ${r.amount.toLocaleString('ko-KR')}원을 ${withRo(cardById(r.card)?.issuer || '카드')} 결제했어요`, read: false, daysAgo: 0, time: r.time || '09:41', go: 'paymentDetail', params: { id: r.id } });
  paymentListeners.forEach(f => f(r));
}

/** 다른 기능이 채워 넣는 계산 — 잔고예보 모듈이 홈 요약을 바꿔 끼웁니다 */
export const hooks = {
  /** 홈 '잔고예보' 카드: 지금 잔고 · 30일 안 가장 낮을 때 */
  forecastBrief: () => ({ now: totalBalance(), min: 25_000, minDate: addDays(TODAY, 9) }),
};

/** 가입 · 연결 상태(H-01d 가입 첫날 등) */
export const session = { signedUp: true, linked: true, firstDay: false };
