// 마이 영역 가짜 데이터 — 원본 FakeReportAndMy(설정 · 기기) · FakeBank(계좌 이름 · 자동 선택) · FakeBilling(청구서 · 환급) 시드
// 카드 · 계좌 목록 자체는 store.js 것을 그대로 고칩니다(별칭 · 자동 선택 포함 · 기본 카드 · 순서).
import * as store from '../store.js';
import { TODAY, addDays } from '../fmt.js';

// ── 설정 ──
export const my = {
  autoSelect: true,                                     // 결제 카드 자동 선택
  noti: { app: false, performance: true, balance: true, threshold: 100_000, payment: true },
  security: { biometricAvailable: false, biometricOn: false, autoLock: 60, pinOnly: true },
  pinFails: 0, pinLockUntil: 0,                         // 본인 확인 간편 비밀번호 틀린 횟수 · 잠김
  demoCapture: false,                                   // 숨은 시연 모드 '화면 캡처 허용'
  removing: null,                                       // 방금 해제한 카드 { card, index } — 카드 관리에서 제자리에서 사라짐
};
export const AUTO_LOCK_CHOICES = [[0, '바로'], [60, '1분'], [300, '5분']];
export const autoLockLabel = s => (AUTO_LOCK_CHOICES.find(([v]) => v === s) || [, `${s}초`])[1];
export const CODE_AUTH_BIOMETRIC = '지문 또는 간편 비밀번호';
export const CODE_AUTH_PIN_ONLY = '간편 비밀번호만';
/** 결제 코드를 열 때 실제로 간편 비밀번호만 쓰나 — 지문이 꺼진 기기는 항상 그렇다 */
export const codeAuthPinOnly = () => my.security.pinOnly || !my.security.biometricOn;
/** 마이 '보안 · 인증' 줄 글자 */
export const securityRowLabel = () => codeAuthPinOnly() ? '간편 비밀번호' : '지문';
/** 알림 설정 줄 — 알림 종류가 하나라도 켜져 있으면 '켜짐' */
export const notiOn = () => my.noti.performance || my.noti.balance || my.noti.payment;
/** 10만 원 */
export const manWon = n => n >= 10_000 && n % 10_000 === 0 ? `${(n / 10_000).toLocaleString('ko-KR')}만 원` : `${n.toLocaleString('ko-KR')}원`;

// ── 로그인한 기기(M-06) ──
export const devices = [
  { id: 1, name: 'sdk_gphone64_x86_64', current: true },
  { id: 2, name: 'Chrome · Windows', sub: '11월 15일 (일) 21:14 접속' },
];

// ── 계좌(M-01b) — 별칭이 없으면 상품 이름 ──
const BASE_NAME = { 1: '입출금', 2: '신한 주거래 통장' };
export const accountName = a => a.alias || BASE_NAME[a.id] || a.name;
export const numberLabel = a => `${a.bank} ·${a.last4}`;
export const accountCards = a => store.cards.filter(c => c.account === a.id).length;
export const accountSub = a => [numberLabel(a), accountCards(a) ? `카드 ${accountCards(a)}장` : null].filter(Boolean).join(' · ');

// ── 카드 ──
export const cardName = c => c.alias || c.name;                     // displayName — 별칭이 없으면 상품 이름
export const isRec = c => c.recommended !== false;                   // 자동 선택에 포함
export const defaultCard = () => store.cards.find(c => c.isDefault) || null;
export const NICK_MAX = 12;
export const nickCount = v => `${v.length}/${NICK_MAX}자`;
export const nickError = (v, overflowed) => v.trim().length > NICK_MAX ? `${NICK_MAX}자까지 쓸 수 있어요 · ${v.trim().length - NICK_MAX}자를 줄여 주세요` : overflowed ? `${NICK_MAX}자까지 쓸 수 있어요` : null;

// ── 조사 ──
const lastCh = s => String(s).trimEnd().replace(/[)\]}」』〉》"'.]+$/, '').slice(-1);
const jong = ch => { const k = ch.charCodeAt(0) - 0xAC00; return k >= 0 && k <= 11171 ? k % 28 : -1; };
/** 을/를 — 한글 받침만 본다(원본 objectParticle) */
export const obj = s => { const j = jong(String(s).trimEnd().slice(-1)); return j > 0 ? '을' : '를'; };
/** 로/으로 — ㄹ 받침은 '로' */
export const dir = s => { const j = jong(String(s).trimEnd().slice(-1)); return j > 0 && j !== 8 ? '으로' : '로'; };
/** 이에요/예요 — 숫자 0 1 3 6 7 8 · 영문 L M N R은 받침으로(원본 copula) */
export const cop = s => { const ch = lastCh(s); const j = jong(ch); const b = j >= 0 ? j > 0 : '013678LMNRlmnr'.includes(ch); return b ? '이에요' : '예요'; };

// ── 청구서(M-09) — 오늘(11/29) 기준으로 원본 시드를 풀어 적었습니다 ──
const d = (m, day) => new Date(2026, m - 1, day);
export const BILL_STATE = {
  ACCUMULATING: ['쌓이는 중', 'primary'], CONFIRMED: ['출금 예정', 'primary'], PAID: ['출금 완료', 'success'],
  UNPAID: ['미납', 'error'], CANCELED: ['정산 끝', ''],
};
/**
 * month 청구 월, from~to 이용기간, pay 결제일, out 출금일(휴일이면 다음 영업일), discount 청구할인, unpaid 남은 미납액
 * items: [가맹점, 날짜, 금액, 상태(EXCLUDED · REFUND_PENDING · REFUNDED), 할부]
 */
export const bills = [
  { id: 202, card: 11, state: 'ACCUMULATING', month: 12, from: d(11, 1), to: d(11, 30), pay: d(12, 14), out: d(12, 14), discount: 5_500,
    items: [['스타벅스 역삼점', d(11, 28), 15_000], ['GS25 역삼점', d(11, 26), 4_500, 'EXCLUDED'], ['올리브영 강남점', d(11, 25), 47_000], ['롯데하이마트 강남점', d(10, 20), 120_000, null, '할부 2/3회차']] },
  { id: 201, card: 13, state: 'CONFIRMED', month: 12, from: d(10, 27), to: d(11, 25), pay: d(12, 9), out: d(12, 9), discount: 6_000,
    items: [['쿠팡', d(11, 19), 12_000, 'REFUND_PENDING'], ['롯데백화점 본점', d(11, 15), 214_000], ['롯데마트 잠실점', d(11, 9), 100_000]],
    refunds: [['쿠팡', 12_000, 'PENDING']] },
  { id: 205, card: 12, state: 'CANCELED', month: 11, from: d(9, 28), to: d(10, 31), pay: d(11, 14), out: d(11, 16), discount: 0, unpaid: 0, original: 12_000,
    items: [['쿠팡이츠', d(10, 26), 12_000]] },
  { id: 204, card: 11, state: 'PAID', month: 11, from: d(9, 28), to: d(10, 31), pay: d(11, 14), out: d(11, 16), discount: 3_000,
    items: [['스타벅스 역삼점', d(10, 27), 30_000, 'REFUND_PENDING'], ['배달의민족', d(10, 23), 25_000], ['교보문고 광화문점', d(10, 18), 35_000]],
    refunds: [['스타벅스 역삼점', 30_000, 'PENDING']] },
  { id: 203, card: 13, state: 'UNPAID', month: 11, from: d(9, 28), to: d(10, 31), pay: d(11, 14), out: d(11, 16), discount: 0, unpaid: 30_000, original: 42_000,
    items: [['무신사', d(10, 25), 12_000], ['이마트 성수점', d(10, 20), 30_000]],
    refunds: [['무신사', 12_000, 'CANCELED']] },
  { id: 206, card: 11, state: 'PAID', month: 10, from: d(8, 31), to: d(9, 30), pay: d(10, 14), out: d(10, 14), discount: 0,
    items: [['다이소 역삼점', d(9, 27), 8_000, 'REFUNDED'], ['이마트 역삼점', d(9, 23), 23_000, 'REFUND_PENDING'], ['CGV 강남', d(9, 18), 33_300]],
    refunds: [['다이소 역삼점', 8_000, 'COMPLETED'], ['이마트 역삼점', 23_000, 'FAILED']] },
];
/** 이용 금액(청구 제외 빼고) · 청구액 · 목록에 보일 금액 */
export const billItemAmount = b => b.items.filter(i => i[3] !== 'EXCLUDED').reduce((s, i) => s + i[2], 0);
export const billAmount = b => b.unpaid != null ? b.unpaid : billItemAmount(b) - b.discount;
export const billEstimate = b => b.state === 'ACCUMULATING';
const mdS = x => `${x.getMonth() + 1}/${x.getDate()}`;
const DOW = ['일', '월', '화', '수', '목', '금', '토'];
export const koreanDay = x => `${x.getMonth() + 1}월 ${x.getDate()}일(${DOW[x.getDay()]})`;
/** 목록 둘째 줄 */
export const billLine = b => ({
  ACCUMULATING: `이용 ${mdS(b.from)}~${mdS(b.to)}`, CONFIRMED: `${mdS(b.out)} 출금 예정`, PAID: `${mdS(b.out)} 출금`,
  UNPAID: `${mdS(b.out)} 출금 못 함`, CANCELED: '결제 취소로 낼 돈 없음',
})[b.state];
/** 금액 아래 작은 줄 */
export const billNote = b => billEstimate(b) ? '예상' : b.original ? `청구 ${b.original.toLocaleString('ko-KR')}원` : null;
/** 상세 상태 문장 */
export const billStatusLine = b => ({
  ACCUMULATING: `${koreanDay(b.to)}에 마감하면 금액이 정해져요`, CONFIRMED: `${koreanDay(b.out)}에 출금해요`, PAID: `${koreanDay(b.out)}에 출금했어요`,
  UNPAID: '출금하지 못했어요 · 다시 출금하지 않아요', CANCELED: '결제를 취소해 낼 돈이 없어요',
})[b.state];
export const USAGE_TAG = { EXCLUDED: '청구 제외', REFUND_PENDING: '환급 대기', REFUNDED: '환급 완료' };
/** 지금 등록한 카드의 청구서만(해제한 카드는 빠짐) */
export const billsOf = card => bills.filter(b => store.cards.some(c => c.id === b.card) && (card == null || b.card === card));
/** 다음 출금 — 쌓이는 중 · 출금 예정 가운데 가장 먼저 */
export const nextBill = list => list.filter(b => b.state === 'ACCUMULATING' || b.state === 'CONFIRMED').sort((a, b) => a.out - b.out)[0] || null;
/** 카드 상세 '다음 출금' — 금액이 정해진(출금 예정) 청구만 */
export const cardNextWithdrawal = id => bills.find(b => b.card === id && b.state === 'CONFIRMED') || null;
/** 해제해도 결제일에 그대로 출금되는 청구(확정 · 미납) */
export const hasOpenBill = id => bills.some(b => b.card === id && (b.state === 'CONFIRMED' || b.state === 'UNPAID'));

// ── 환급(M-09 환급 탭) — 만든 최신순 ──
const CARD_NAME = { 11: 'KB국민 청춘대로 톡톡카드', 13: 'LOCA LIKIT Shop' };
export const refunds = [
  { id: 301, bill: 201, card: CARD_NAME[13], merchant: '쿠팡', amount: 12_000, status: 'PENDING', estimated: true, after: d(12, 9) },
  { id: 302, bill: 204, card: CARD_NAME[11], merchant: '스타벅스 역삼점', amount: 30_000, status: 'PENDING', due: addDays(TODAY, 2) },
  { id: 303, payment: 9701, cardId: 16, card: 'KB국민 노리2 체크카드(KB Pay)', merchant: '올리브영 강남점', amount: 14_250, status: 'COMPLETED', check: true, done: addDays(TODAY, -5) },
  { id: 304, bill: 203, card: CARD_NAME[13], merchant: '무신사', amount: 0, status: 'CANCELED' },
  { id: 305, bill: 206, card: CARD_NAME[11], merchant: '다이소 역삼점', amount: 8_000, status: 'COMPLETED', done: addDays(TODAY, -36) },
  { id: 306, bill: 206, card: CARD_NAME[11], merchant: '이마트 역삼점', amount: 23_000, status: 'FAILED' },
];
export const REFUND_PAGE = 4;
export const refundTag = r => ({
  PENDING: r.estimated ? ['예상', ''] : ['입금 예정', 'primary'], COMPLETED: [r.check ? '환불 완료' : '입금 완료', 'success'],
  FAILED: ['입금 실패', 'error'], CANCELED: ['무효', ''],
})[r.status];
export function refundLine(r) {
  const tail = r.status === 'PENDING' ? (r.estimated ? `${mdS(r.after)} 출금 뒤 금액이 정해져요` : `${mdS(r.due)}까지 입금`)
    : r.status === 'COMPLETED' ? `${mdS(r.done)} ${r.check ? '환불' : '입금'}`
    : r.status === 'FAILED' ? '환급 계좌가 없어 입금하지 못했어요' : '미납으로 끝나 돌려줄 돈이 없어요';
  return `${r.card} · ${tail}`;
}
export const REFUND_STATE_LABEL = { PENDING: ['입금 예정', 'primary'], COMPLETED: ['입금 완료', 'success'], FAILED: ['입금 실패', 'error'], CANCELED: ['무효', ''] };
/** 입금 전 환급 합계 — 기간과 상관없이 */
export function refundSummary() {
  const p = refunds.filter(r => r.status === 'PENDING');
  return { count: p.length, amount: p.reduce((s, r) => s + r.amount, 0), estimated: p.filter(r => r.estimated).reduce((s, r) => s + r.amount, 0) };
}
