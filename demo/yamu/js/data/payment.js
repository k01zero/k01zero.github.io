// 결제 가짜 서버 — 원본 FakePaymentRepository(debug) · 결제 코드 그리기(PayCodeImage: ZXing Code128 · QR을 옮김)
// 코드 발급 → 3초 뒤 가짜 가맹점이 찍음 → 승인 · 거절. 승인하면 실적 장부(perf.js)와 공유 저장소(store.addPayment)에 반영합니다.
import * as store from '../store.js';
import * as perf from './perf.js';

// ── 데모 시계 — 상태 막대처럼 11월 29일 9:41에서 출발해 실제 시간만큼 흐름 ──
const T0 = Date.now();
const BASE = new Date(2026, 10, 29, 9, 41, 0).getTime();
export const demoNow = () => new Date(BASE + (Date.now() - T0));
const two = n => String(n).padStart(2, '0');
export const hhmm = d => `${two(d.getHours())}:${two(d.getMinutes())}`;
/** '11월 29일 09:41' */
export const paidAtLabel = d => `${d.getMonth() + 1}월 ${d.getDate()}일 ${hhmm(d)}`;

// ── 시나리오 — 같은 차례로 돌아감(카페 · 카페 · 마트 · 체크카드 거절). 승인해야 다음 차례 ──
const SEQ = ['CAFE', 'CAFE', 'MART', 'CHECK_DECLINED'];
/** 결제 카드 한 장(PayCard). kind는 대표 혜택의 반영 시점 — BILLING 청구할인 · INSTANT 즉시할인 · POINT 적립 */
const toktok = () => ({ card: 11, brand: 'KB국민카드', name: 'KB국민 청춘대로 톡톡카드', last4: '1021', check: false, benefit: 7_500, benefitName: '스타벅스 50% 청구할인', months: [2, 3, 6], kind: 'BILLING' });
const zero = () => ({ card: 12, brand: '현대카드', name: '현대카드ZERO Edition3(포인트형)', last4: '3310', check: false, benefit: 180, benefitName: '1.2% M포인트 적립', months: [], kind: 'POINT' });
const mrLife = b => ({ card: 15, brand: '신한카드', name: '신한카드 Mr.Life', last4: '5096', check: false, benefit: b, benefitName: '주말 마트 10% 할인', months: [2, 3, 6], kind: 'BILLING' });
const nori2 = (b, amount) => ({ card: 16, brand: 'KB국민카드', name: 'KB국민 노리2 체크카드(KB Pay)', last4: '8823', check: true, benefit: b, benefitName: 'GS25·CU 5% 할인', charged: amount - b, months: [], kind: 'INSTANT' });

/** 결제 한 판의 상태 — 화면이 바뀌어도(코드 → 확인 → 결제 중) 이어짐 */
export const pay = {
  seq: 0, nextId: 1001,
  fails: 0, lockUntil: 0,      // 간편 비밀번호 틀린 수 · 잠김(5번이면 30분)
  authAt: 0,                   // 처음 인증한 때 — 10분 안에는 인증 없이 새 코드
  code: null,                  // { token, expires, life }
  request: null,               // 지금 결제 요청
};
export const receipts = new Map();

export const scenarioNow = () => SEQ[pay.seq % SEQ.length];

// ── 간편 비밀번호 ──
export const LOCK_MS = 30 * 60 * 1000;
/** 맞으면 { ok }, 틀리면 { error } — 5번 틀리면 30분 잠김 */
export function verifyPin(pin) {
  if (isLocked()) return { error: lockMessage(), locked: true };
  if (pin === store.user.pin) { pay.fails = 0; return { ok: true }; }
  pay.fails++;
  if (pay.fails >= 5) { pay.lockUntil = Date.now() + LOCK_MS; return { error: lockMessage(), locked: true }; }
  return { error: `간편 비밀번호가 맞지 않아요 · ${5 - pay.fails}번 더 틀리면 30분 동안 잠겨요` };
}
export const isLocked = () => pay.lockUntil > Date.now();
export function lockMessage() {
  const at = new Date(demoNow().getTime() + (pay.lockUntil - Date.now()));
  return `5번 틀려서 잠겼어요 · ${hhmm(at)}에 풀려요`;
}
/** 잠김이 풀리면 틀린 수를 다시 0으로 */
export function unlockIfDue() { if (pay.lockUntil && !isLocked()) { pay.lockUntil = 0; pay.fails = 0; } }

// ── 결제 코드 ──
const LIFE = 180;
export function issueCode() {
  const token = 'YAMU' + Array.from({ length: 12 }, () => '0123456789ABCDEF'[Math.floor(Math.random() * 16)]).join('');
  if (!pay.authAt) pay.authAt = Date.now();
  return (pay.code = { token, expires: Date.now() + LIFE * 1000, life: LIFE });
}
/** 새 코드 — 처음 인증에서 10분 안이면 인증 없이, 아니면 null(다시 인증) */
export function reissueCode() {
  if (!pay.authAt || Date.now() - pay.authAt > 10 * 60 * 1000) { pay.authAt = 0; return null; }
  const authAt = pay.authAt;
  const c = issueCode();
  pay.authAt = authAt;
  return c;
}
/** 코드를 닫으면 다음엔 다시 인증 */
export function closeCode() { pay.code = null; pay.authAt = 0; }
/** '6214883027914821' → '6214 8830 2791 4821' */
export const groupCode = (v, size = 4) => v.match(new RegExp(`.{1,${size}}`, 'g')).join(' ');

// ── 결제 요청 — 코드가 찍히면 ──
export function scanRequest() {
  const sc = scenarioNow();
  let r;
  if (sc === 'MART') r = { merchant: '야무마트 강남점', category: '대형마트', amount: 90_000, cards: [mrLife(3_000), { ...zero(), benefit: 1_080, months: [2, 3, 6] }] };
  else if (sc === 'CHECK_DECLINED') r = { merchant: 'GS25 역삼역점', category: '편의점', amount: 15_000, cards: [nori2(750, 15_000), zero()] };
  else r = { merchant: '스타벅스 역삼점', category: '카페', amount: 15_000, cards: [toktok(), zero()] };
  r.cards.forEach((c, i) => { c.rank = i + 1; c.pick = i === 0 && c.benefit > 0; });
  pay.code = null;
  return (pay.request = {
    id: pay.nextId++, scenario: sc, ...r, life: 60, deadline: Date.now() + 60_000,
    selected: r.cards[0].card, months: null, declinedIds: [], declined: null, shake: 0, shakeCard: null, declines: 0, expired: false,
  });
}
/** 데모로 바로 열 때(P-06c) — 진행 중인 요청이 없으면 새로 */
export const requestOrDemo = () => pay.request || scanRequest();

/** 혜택 금액 문구 — '7,500원 할인' · '180원 적립' · '660원 돌려받아요' */
export function benefitHeadline(c) {
  if (!(c.benefit > 0)) return null;
  const w = `${c.benefit.toLocaleString('ko-KR')}원`;
  return c.kind === 'CASHBACK' ? `${w} 돌려받아요` : c.kind === 'POINT' ? `${w} 적립` : `${w} 할인`;
}
export const KIND_TAG = { INSTANT: '즉시할인', BILLING: '청구할인', CASHBACK: '환급할인', POINT: '적립' };
/** 결제 버튼 — 'KB국민카드로 15,000원 결제'. 즉시할인은 실제로 빠지는 금액만 */
export function payButtonLabel(c, amount) {
  if (c.kind === 'INSTANT' && c.charged != null && c.charged >= 0 && c.charged < amount) return `${c.charged.toLocaleString('ko-KR')}원 결제`;
  return `${c.brand}${perf.dirParticle(c.brand)} ${amount.toLocaleString('ko-KR')}원 결제`;
}
/** 야무픽과 고른 카드의 혜택 차이 — 없으면 null */
export function pickGap(req) {
  const pick = req.cards.find(c => c.pick);
  const sel = req.cards.find(c => c.card === req.selected);
  if (!pick || !sel || req.declinedIds.includes(pick.card)) return null;
  const pickSelected = sel.card === pick.card;
  const other = pickSelected ? req.cards.filter(c => c.card !== pick.card).sort((a, b) => b.benefit - a.benefit)[0] : sel;
  if (!other) return null;
  const gap = pick.benefit - other.benefit;
  return gap > 0 ? { won: gap, pickSelected } : null;
}

/** 승인 — 체크카드 거절 시나리오면 { declined }, 아니면 영수증을 만들고 실적 · 저장소에 반영해 { receipt } */
export function approve(req, cardId, months) {
  const c = req.cards.find(x => x.card === cardId);
  if (req.scenario === 'CHECK_DECLINED' && c.check) {
    req.declines++;
    return { declined: { message: '연결 계좌 잔액이 부족해요', left: 3 - req.declines, suggested: req.cards.find(x => !x.check)?.card } };
  }
  const before = perf.perfCard(c.card) ? perf.cardPerf(perf.perfCard(c.card)) : null;
  perf.addPayment(c.card, req.amount, !c.check);
  const after = perf.perfCard(c.card) ? perf.cardPerf(perf.perfCard(c.card)) : null;
  const now = demoNow();
  const sc = store.cardById(c.card);
  const acct = store.accounts.find(a => a.id === sc?.account);
  const charged = c.charged ?? req.amount;
  const stamp = `${now.getFullYear()}${two(now.getMonth() + 1)}${two(now.getDate())}${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}`;
  const r = {
    id: req.id, merchant: req.merchant, category: req.category, amount: req.amount,
    card: c.card, brand: c.brand, cardName: c.name, last4: c.last4, check: c.check,
    benefit: c.benefit, benefitName: c.benefitName, kind: c.kind, months: months || null,
    paidAt: now, time: hhmm(now),
    approvalNo: `Y${stamp}${String(req.id % 1000).padStart(3, '0')}`,
    charged, balanceAfter: c.check ? (acct?.balance ?? 0) - charged : null,
    billDate: c.check ? null : new Date(now.getFullYear(), now.getMonth() + 1, 14),
    billAmount: c.check ? null : Math.floor((req.amount - c.benefit) / (months || 1)),
    perfMonth: now.getMonth() + 1, perfCounted: !c.check, perfRecognized: c.check ? 0 : req.amount,
    perfBefore: before?.recognized ?? null, perfTotalAfter: after?.recognized ?? null, perfTarget: after?.target ?? null,
    rank: req.cards.indexOf(c) + 1, memo: null, canceled: null, session: true, justPaid: true,
  };
  receipts.set(r.id, r);
  pay.seq++;
  pay.request = null;
  if (!c.check && sc) sc.recognized += req.amount;   // 공유 카드의 이번 달 인정 실적도 같이
  store.addPayment(r);
  return { receipt: r };
}

/** 결제 내역 줄에서 연 지난 결제의 혜택 이름 — 원본 FakeReportAndMy CARDS.benefit */
const ROW_BENEFIT = { 11: '스타벅스 50% 청구할인', 12: '1.2% M포인트 적립', 13: '쿠팡·편의점 60% 할인', 14: '교통 10% 결제일할인', 15: '주말 마트 10% 할인', 16: 'GS25·CU 5% 할인' };

/**
 * 결제 내역(S-05) · 환급 줄이 넘긴 값으로 만든 거래 상세 — 원본 FakeReportAndMy.receipt.
 * row: { merchant, amount, card, benefit, benefitLabel, category, date(ms), time, excluded, canceled }
 */
function receiptFromRow(id, row) {
  const cardId = Number(row.card ?? 11);
  const sc = store.cardById(cardId) || store.cardById(11);
  const time = row.time || '12:00';
  const day = row.date != null ? new Date(Number(row.date)) : new Date(demoNow());
  const paidAt = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Number(time.slice(0, 2)), Number(time.slice(3, 5)));
  const benefit = Number(row.benefit) > 0 ? Number(row.benefit) : 0;
  const amount = Number(row.amount) || 0;
  const stamp = `${paidAt.getFullYear()}${two(paidAt.getMonth() + 1)}${two(paidAt.getDate())}${time.replace(':', '')}`;
  const excluded = !!row.excluded;
  const now = demoNow();
  return {
    id, merchant: row.merchant, category: row.category || '', amount,
    card: sc.id, brand: sc.issuer, cardName: sc.name, last4: sc.last4, check: !!sc.check,
    benefit, benefitName: benefit > 0 ? ROW_BENEFIT[sc.id] || `${row.category || ''} ${row.benefitLabel || '할인'}`.trim() : null, kind: null, months: null,
    paidAt, time, approvalNo: `Y${stamp}00${id}`,
    charged: amount, balanceAfter: null,
    billDate: sc.check ? null : new Date(now.getFullYear(), now.getMonth() + 1, 14),
    billAmount: sc.check ? null : (row.benefitLabel || '할인') === '할인' ? amount - benefit : amount,
    perfMonth: paidAt.getMonth() + 1, perfCounted: !excluded, perfRecognized: excluded ? 0 : amount,
    perfBefore: null, perfTotalAfter: id === 938 ? 285_000 : null, perfTarget: id === 938 ? 300_000 : null,
    // 넷 중 하나는 직접 고른 카드, 나머지는 1 · 2순위
    rank: id % 4 === 0 ? null : id % 4 === 1 ? 2 : 1, pickLabel: id % 4 === 0 ? '직접 고른 카드' : null,
    memo: null, canceled: row.canceled ? { at: paidAt } : null, session: false,
  };
}

/** 거래 상세 — 이번 실행의 결제, 내역 줄이 넘긴 결제, 아무것도 없으면(바로 가기) 예전 스타벅스 결제(원본 receiptOf) */
export function receiptOf(id, row) {
  if (receipts.has(id)) return receipts.get(id);
  if (row && row.merchant) {
    const r = receiptFromRow(id, row);
    receipts.set(id, r);
    return r;
  }
  const paidAt = new Date(demoNow().getTime() - 3600_000); paidAt.setSeconds(0, 0);
  const r = {
    id, merchant: '스타벅스 역삼점', category: '카페', amount: 15_000, card: 11, brand: 'KB국민카드', cardName: 'KB국민 청춘대로 톡톡카드', last4: '1021', check: false,
    benefit: 7_500, benefitName: '스타벅스 50% 청구할인', kind: 'BILLING', months: null, paidAt, time: hhmm(paidAt),
    approvalNo: 'Y20261026093800938', charged: 15_000, balanceAfter: null, billDate: new Date(2026, 11, 14), billAmount: 7_500,
    perfMonth: 11, perfCounted: true, perfRecognized: 15_000, perfBefore: null, perfTotalAfter: 285_000, perfTarget: 300_000,
    rank: 1, memo: null, canceled: null, session: false,
  };
  receipts.set(id, r);
  return r;
}

/** 매장 단말이 취소 코드를 찍어 취소 — 실적 · 혜택을 되돌림 */
export function cancelPayment(id) {
  const r = receiptOf(id);
  if (r.canceled) return r;
  r.canceled = { at: demoNow() };
  if (r.session) {
    perf.addPayment(r.card, -r.amount, r.perfCounted);
    const sc = store.cardById(r.card);
    if (r.perfCounted && sc) sc.recognized -= r.amount;
    for (let i = store.benefits.length - 1; i >= 0; i--) {
      const b = store.benefits[i];
      if (b.card === r.card && b.amount === r.benefit) { store.benefits.splice(i, 1); break; }
    }
  }
  return r;
}

// ── 바코드 Code128 — ZXing Code128Writer 그대로(코드 세트 자동 · 양옆 여백 5칸씩) ──
const C128 = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];
const isDigit = ch => ch >= '0' && ch <= '9';
function cType(v, i) {
  if (i >= v.length) return 'U';
  if (!isDigit(v[i])) return 'U';
  if (i + 1 >= v.length) return 'O';
  return isDigit(v[i + 1]) ? 'T' : 'O';
}
const A = 101, B = 100, C = 99;
function chooseCode(v, i, old) {
  let la = cType(v, i);
  if (la === 'O') return old === A ? A : B;
  if (la === 'U') { const ch = v.charCodeAt(i); return i < v.length && (ch < 32 || (old === A && ch < 96)) ? A : B; }
  if (old === C) return C;
  if (old === B) {
    la = cType(v, i + 2);
    if (la === 'U' || la === 'O') return B;
    let j = i + 4;
    while ((la = cType(v, j)) === 'T') j += 2;
    return la === 'O' ? B : C;
  }
  return la === 'T' ? C : B;
}
/** 막대 칸 배열(true = 검정) — 여백 포함 */
export function code128(v) {
  const codes = [];
  let set = 0, sum = 0, weight = 1, i = 0;
  while (i < v.length) {
    const next = chooseCode(v, i, set);
    let idx;
    if (next === set) {
      if (set === C) { idx = Number(v.slice(i, i + 2)); i += 2; }
      else { idx = v.charCodeAt(i) - 32; if (set === A && idx < 0) idx += 96; i += 1; }
    } else {
      idx = set === 0 ? (next === A ? 103 : next === B ? 104 : 105) : next;
      set = next;
    }
    codes.push(idx);
    sum += idx * weight;
    if (i !== 0) weight++;
  }
  codes.push(sum % 103, 106);
  const mods = Array(5).fill(false);
  codes.forEach(k => [...C128[k]].forEach((w, j) => { for (let n = 0; n < +w; n++) mods.push(j % 2 === 0); }));
  for (let n = 0; n < 5; n++) mods.push(false);
  return mods;
}

// ── QR — ZXing QRCodeWriter(바이트 모드 · 오류 정정 M · 버전 자동 · 마스크 고르기 · 여백 2칸) ──
const EXP = new Array(512), LOG = new Array(256);
(() => { let x = 1; for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11D; } for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; })();
const gmul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
function rsEc(data, n) {
  let g = [1];
  for (let i = 0; i < n; i++) {
    const ng = new Array(g.length + 1).fill(0);
    for (let j = 0; j < g.length; j++) { ng[j] ^= g[j]; ng[j + 1] ^= gmul(g[j], EXP[i]); }
    g = ng;
  }
  const res = new Array(n).fill(0);
  for (const b of data) {
    const f = b ^ res.shift(); res.push(0);
    if (f) for (let i = 0; i < n; i++) res[i] ^= gmul(g[i + 1], f);
  }
  return res;
}
// 버전별 [블록당 EC 수, [블록 수, 데이터 수], ...]
const EC_M = [null, [10, [1, 16]], [16, [1, 28]], [26, [1, 44]], [18, [2, 32]], [24, [2, 43]], [16, [4, 27]], [18, [4, 31]], [22, [2, 38], [2, 39]], [22, [3, 36], [2, 37]], [26, [4, 43], [1, 44]]];
const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const bch = (v, poly) => {
  const msb = p => 31 - Math.clz32(p);
  const pm = msb(poly);
  v <<= pm;
  while (msb(v) >= pm) v ^= poly << (msb(v) - pm);
  return v;
};
const MASK = [
  (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x * y) % 3) + ((x + y) % 2)) % 2 === 0,
];
function penalty(m) {
  const n = m.length;
  let p = 0;
  // 규칙 1 — 같은 색 5칸 이상
  for (const hz of [true, false]) {
    for (let i = 0; i < n; i++) {
      let run = 0, prev = -1;
      for (let j = 0; j < n; j++) {
        const b = hz ? m[i][j] : m[j][i];
        if (b === prev) run++; else { if (run >= 5) p += 3 + run - 5; run = 1; prev = b; }
      }
      if (run >= 5) p += 3 + run - 5;
    }
  }
  // 규칙 2 — 2×2 같은 색
  for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) { const v = m[y][x]; if (v === m[y][x + 1] && v === m[y + 1][x] && v === m[y + 1][x + 1]) p += 3; }
  // 규칙 3 — 1:1:3:1:1 무늬 옆 흰 4칸
  const whiteH = (row, a, b) => { if (a < 0 || row.length < b) return false; for (let i = a; i < b; i++) if (row[i] === 1) return false; return true; };
  const whiteV = (x, a, b) => { if (a < 0 || n < b) return false; for (let i = a; i < b; i++) if (m[i][x] === 1) return false; return true; };
  const pat = [1, 0, 1, 1, 1, 0, 1];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const row = m[y];
    if (x + 6 < n && pat.every((v, k) => row[x + k] === v) && (whiteH(row, x - 4, x) || whiteH(row, x + 7, x + 11))) p += 40;
    if (y + 6 < n && pat.every((v, k) => m[y + k][x] === v) && (whiteV(x, y - 4, y) || whiteV(x, y + 7, y + 11))) p += 40;
  }
  // 규칙 4 — 검정 비율
  let dark = 0; m.forEach(r => r.forEach(v => { dark += v; }));
  p += Math.floor(Math.abs(dark * 2 - n * n) * 10 / (n * n)) * 10;
  return p;
}
function build(ver, bits, mask) {
  const n = 17 + 4 * ver;
  const m = Array.from({ length: n }, () => new Array(n).fill(-1));
  const set = (x, y, v) => { m[y][x] = v; };
  // 위치 찾기 무늬 + 둘레 흰 줄
  const finder = (x0, y0) => {
    for (let y = -1; y <= 7; y++) for (let x = -1; x <= 7; x++) {
      const xx = x0 + x, yy = y0 + y;
      if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue;
      const on = x >= 0 && x <= 6 && y >= 0 && y <= 6 && (x === 0 || x === 6 || y === 0 || y === 6 || (x >= 2 && x <= 4 && y >= 2 && y <= 4));
      set(xx, yy, on ? 1 : 0);
    }
  };
  finder(0, 0); finder(n - 7, 0); finder(0, n - 7);
  set(8, n - 8, 1);
  for (const y of ALIGN[ver]) for (const x of ALIGN[ver]) {
    if (m[y][x] !== -1) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1 ? 1 : 0);
  }
  for (let i = 8; i < n - 8; i++) { const b = (i + 1) % 2; if (m[6][i] === -1) set(i, 6, b); if (m[i][6] === -1) set(6, i, b); }
  // 형식 정보(오류 정정 M = 00)
  const info = ((0 << 3 | mask) << 10 | bch(0 << 3 | mask, 0x537)) ^ 0x5412;
  const TI = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
  for (let i = 0; i < 15; i++) {
    const b = (info >> i) & 1;
    set(TI[i][0], TI[i][1], b);
    if (i < 8) set(n - i - 1, 8, b); else set(8, n - 7 + (i - 8), b);
  }
  if (ver >= 7) {
    const vi = ver << 12 | bch(ver, 0x1F25);
    let k = 0;
    for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { const b = (vi >> k++) & 1; set(i, n - 11 + j, b); set(n - 11 + j, i, b); }
  }
  // 데이터 — 오른쪽 아래부터 두 칸씩 지그재그
  let bi = 0, dir = -1, x = n - 1, y = n - 1;
  while (x > 0) {
    if (x === 6) x--;
    while (y >= 0 && y < n) {
      for (let i = 0; i < 2; i++) {
        const xx = x - i;
        if (m[y][xx] !== -1) continue;
        let b = bi < bits.length ? bits[bi++] : 0;
        if (MASK[mask](xx, y)) b ^= 1;
        m[y][xx] = b;
      }
      y += dir;
    }
    dir = -dir; y += dir; x -= 2;
  }
  return m;
}
/** QR 칸 배열(1 = 검정, 여백 2칸 포함) */
export function qrMatrix(text) {
  const data = [...new TextEncoder().encode(text)];
  let ver = 1, total = 0;
  for (; ver <= 10; ver++) {
    total = EC_M[ver].slice(1).reduce((s, [b, k]) => s + b * k, 0);
    if (4 + (ver < 10 ? 8 : 16) + data.length * 8 <= total * 8) break;
  }
  const bits = [];
  const put = (v, len) => { for (let i = len - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
  put(0b0100, 4); put(data.length, ver < 10 ? 8 : 16); data.forEach(b => put(b, 8));
  for (let i = 0; i < 4 && bits.length < total * 8; i++) bits.push(0);
  while (bits.length % 8) bits.push(0);
  const bytes = [];
  for (let i = 0; i < bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let k = 0; bytes.length < total; k++) bytes.push(k % 2 ? 0x11 : 0xEC);
  // 블록으로 나눠 오류 정정을 붙이고 섞기
  const [ecn, ...groups] = EC_M[ver];
  const blocks = [];
  let off = 0;
  groups.forEach(([b, k]) => { for (let i = 0; i < b; i++) { const d = bytes.slice(off, off + k); off += k; blocks.push({ d, e: rsEc(d, ecn) }); } });
  const out = [];
  const maxK = Math.max(...blocks.map(b => b.d.length));
  for (let i = 0; i < maxK; i++) blocks.forEach(b => { if (i < b.d.length) out.push(b.d[i]); });
  for (let i = 0; i < ecn; i++) blocks.forEach(b => out.push(b.e[i]));
  const all = [];
  out.forEach(b => { for (let i = 7; i >= 0; i--) all.push((b >> i) & 1); });
  // 벌점이 가장 낮은 마스크
  let best = null, bestP = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const m = build(ver, all, mask);
    const p = penalty(m);
    if (p < bestP) { bestP = p; best = m; }
  }
  const q = 2, n = best.length + q * 2;
  return Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => (y >= q && x >= q && y < n - q && x < n - q ? best[y - q][x - q] : 0)));
}
