// 실적관리 가짜 장부 — 원본 FakePerformanceStore · FakePerformanceRepository(debug)
// 실적 숫자는 캡처(R-01 · R-03) 그대로. 결제(js/data/payment.js)가 승인되면 addPayment로 더해서 실적관리 값 · 판정이 바뀝니다.
import { TODAY, addDays, won } from '../fmt.js';

/** 노리2 실적 단계(20만 · 30만 · 40만 · 60만 · 80만)와 단계마다 한 달 최대 혜택 */
const NORI2 = [200_000, 300_000, 400_000, 600_000, 800_000];
const NORI2_MAX = [20_000, 20_000, 30_000, 40_000, 45_000];

/**
 * 카드별 이번 달 실적. kind = 서버 판정(달성 추천 · 자연 소비 유지 · 추가 소비 비추천), next = 다음 달 혜택 이름
 * 순서는 원본 시드 순서(목록은 채운 비율 순으로 다시 줄 세움)
 */
export const cards = [
  { id: 13, issuer: '롯데카드', name: 'LOCA LIKIT Shop', target: 400_000, recognized: 320_000, kind: 'ACHIEVE_RECOMMENDED', next: '쿠팡·편의점 60%' },
  { id: 11, issuer: 'KB국민카드', name: 'KB국민 청춘대로 톡톡카드', target: 300_000, recognized: 270_000, kind: 'KEEP_NATURAL', next: '스타벅스 50%' },
  { id: 14, issuer: '삼성카드', name: '삼성 iD ON 카드', target: 300_000, recognized: 180_000, kind: 'EXTRA_SPENDING_NOT_RECOMMENDED', next: '교통 10%', atRisk: true },
  { id: 15, issuer: '신한카드', name: '신한카드 Mr.Life', target: 300_000, recognized: 320_000, kind: null, next: '편의점·마트 10%' },
  { id: 16, issuer: 'KB국민카드', name: 'KB국민 노리2 체크카드(KB Pay)', target: 300_000, recognized: 210_000, kind: null, next: 'GS25·CU 5%', atRisk: true },
  { id: 12, issuer: '현대카드', name: '현대카드ZERO Edition3(포인트형)', target: null, recognized: 150_000, kind: null, next: null },
];
/** 전월 인정 실적 — 노리2는 기록 없음 */
const LAST_MONTH = { 13: 440_000, 11: 310_000, 15: 290_000, 14: 260_000, 12: 120_000 };

export const perfCard = id => cards.find(c => c.id === id) || null;
const thresholdsOf = c => (c.id === 16 ? NORI2 : c.target ? [c.target] : []);
/** 노리2는 '지금 실적보다 큰 가장 작은 단계'가 목표(다 넘기면 맨 위) */
const targetOf = c => (c.id === 16 ? NORI2.find(t => t > c.recognized) ?? NORI2[NORI2.length - 1] : c.target);

/** 승인된 결제를 실적에 더함(취소는 음수). 실적에서 빠지는 결제(즉시할인 체크카드)는 counted false */
export function addPayment(cardId, amount, counted) {
  const c = perfCard(cardId);
  if (!c) return;
  cards.forEach(x => { x.recent = null; });
  if (!counted) return;
  c.recognized += amount;
  c.recent = amount;
}

/** 단계 이름 — 200000 → '20만원', 215,000 → '215,000원' */
export const manLabel = n => (n % 10_000 === 0 ? `${won(n / 10_000)}만원` : `${won(n)}원`);
/** 계단 게이지 아래 짧은 이름 — 200000 → '20만' */
export const shortMan = v => {
  if (v < 10_000 || v % 1_000) return won(v);
  const m = v / 10_000;
  return `${Number.isInteger(m) ? m : m.toFixed(1).replace(/\.?0+$/, '')}만`;
};

/** 카드 한 장의 이번 달 실적 — 목록 · 상세가 같이 씀 */
export function cardPerf(c, month = 'this') {
  const thisMonth = month === 'this';
  const recognized = thisMonth ? c.recognized : LAST_MONTH[c.id] ?? null;
  const thresholds = thresholdsOf(c);
  let target = thisMonth ? targetOf(c) : (thresholds.find(t => t > (recognized ?? 0)) ?? thresholds[thresholds.length - 1] ?? null);
  const r = recognized ?? 0;
  const achieved = target != null && recognized != null && r >= target;
  const reached = thresholds.filter(t => t <= r);
  return {
    id: c.id, issuer: c.issuer, nickname: c.name, name: c.issuer,
    target, recognized: r, remaining: target ? Math.max(0, target - r) : 0,
    achieved, noTarget: target == null, noRecord: !thisMonth && target != null && recognized == null,
    thresholds, reachedThreshold: reached.length ? reached[reached.length - 1] : null,
    atRisk: !!c.atRisk && !achieved, kind: achieved ? 'ALREADY_ACHIEVED' : c.kind, next: c.next, recent: thisMonth ? c.recent : null,
    pending: !achieved && target != null,
  };
}

/** 목록 — 같은 카드사가 두 장이면 카드사 대신 상품명. 채운 비율이 높은 카드부터, 같으면 실적이 큰 카드부터, 조건 없는 카드는 맨 아래 */
export function overview(month = 'this') {
  const list = cards.map(c => cardPerf(c, month));
  const count = {};
  list.forEach(p => { count[p.name] = (count[p.name] || 0) + 1; });
  list.forEach(p => { if (count[p.name] > 1) p.name = p.nickname; });
  const fill = p => (p.target ? p.recognized / p.target : -1);
  return list.sort((a, b) => fill(b) - fill(a) || b.recognized - a.recognized);
}
/** 카드 이름(실적 화면 제목 · 결제 완료) — 목록과 같은 규칙 */
export const displayName = id => overview().find(p => p.id === id)?.name || perfCard(id)?.issuer || '카드';

/** 오른쪽 상태 — 달성 · '20만원 달성' · 미달성 · 실적 조건 없음 */
export const stateLabel = p => (p.noTarget ? '실적 조건 없음' : p.achieved ? '달성' : p.reachedThreshold ? `${manLabel(p.reachedThreshold)} 달성` : '미달성');
/** 게이지 아래 한 줄 */
export const amountLine = (p, thisMonth = true) => (p.target != null ? `${won(p.recognized)} / ${won(p.target)}원` : thisMonth ? `이번 달 ${won(p.recognized)}원 썼어요` : `${won(p.recognized)}원 썼어요`);

/** 계단 게이지 진행 — 넘긴 칸 수 + 지금 칸 안의 비율(0~n) */
export function tierProgress(current, thresholds) {
  const n = thresholds.length;
  const reached = thresholds.filter(t => t <= current).length;
  if (reached >= n) return n;
  const lo = reached === 0 ? 0 : thresholds[reached - 1];
  const hi = thresholds[reached];
  return reached + Math.min(1, Math.max(0, (current - lo) / Math.max(1, hi - lo)));
}

/** 다음 달 혜택 구간 — 금액은 그 실적일 때 한 달 최대 혜택 */
export function tiers(c) {
  if (c.id === 13) return [{ label: '40만 원 이상', benefit: '쿠팡·편의점·미용실 60% 할인', amount: 13_000, threshold: 400_000 }];
  if (c.id === 16) return NORI2.map((t, i) => ({ label: `${t / 10_000}만 원 이상`, benefit: c.next, amount: NORI2_MAX[i], threshold: t }));
  return c.target ? [{ label: `${c.target / 10_000}만 원 이상`, benefit: c.next, amount: null, threshold: c.target }] : [];
}

/**
 * 더 써야 할까요? — 가짜 분석. 기준 전이고 판정이 있는 카드만(노리2는 분석 없음 → 숨김).
 * projected = 지금 실적 + 월말까지 자연 소비 예측, movable = 옮길 수 있는 예정 지출(롯데 통신비)
 */
export function analysis(c) {
  const p = cardPerf(c);
  if (!p.pending || !c.kind) return null;
  const natural = c.kind === 'ACHIEVE_RECOMMENDED' ? 50_000 : c.kind === 'KEEP_NATURAL' ? 90_000 : 40_000;
  const projected = c.recognized + natural;
  const movable = c.kind === 'ACHIEVE_RECOMMENDED' ? { title: '통신비', amount: 35_000, deadline: addDays(TODAY, 2) } : null;
  return { month: TODAY.getMonth() + 1, target: p.target, projected, movable };
}

/** 받침(으로/로) */
const dirParticle = s => {
  const ch = s.trim().slice(-1);
  if (!/[가-힣]/.test(ch)) return '로';
  const jong = (ch.charCodeAt(0) - 0xAC00) % 28;
  return jong === 0 || jong === 8 ? '로' : '으로';
};
const objParticle = s => {
  const ch = s.trim().slice(-1);
  if (!/[가-힣]/.test(ch)) return '를';
  return (ch.charCodeAt(0) - 0xAC00) % 28 === 0 ? '를' : '을';
};
export const clipName = (s, max = 8) => (s.length <= max ? s : s.slice(0, max - 1).trimEnd() + '…');
export { dirParticle };

/** 예상 금액을 만원 단위로 — 363,000 → '36만원' */
const aboutMan = n => (n < 10_000 ? `${won(n)}원` : `${won(Math.floor(n / 10_000))}만원`);

/** 답 한 줄 + 이유 한 문장(원본 PerfAnalysis.verdict) */
export function verdict(a, card, secured) {
  const { projected, target, month } = a;
  const thisMonth = `${month}월`, next = `${month % 12 + 1}월`, goal = manLabel(target);
  const m = a.movable;
  if (projected >= target) return ['평소처럼만 쓰면 돼요', `평소처럼 쓰면 이번 달 실적은 약 ${aboutMan(projected)}으로 예상돼요.`];
  if (m && projected + m.amount >= target) {
    const dl = `${m.deadline.getMonth() + 1}/${m.deadline.getDate()}까지 `;
    return ['돈을 더 안 써도 ' + next + ' 혜택을 받을 수 있어요',
      `${m.title}(${won(m.amount)}원) 결제 카드만 ${card}${dirParticle(card)} 바꾸면 ${thisMonth}에 ${goal}을 넘겨요. ${dl}${m.title}${objParticle(m.title)} 내는 곳에서 바꿔야 해요.`];
  }
  if (secured) return ['이번 달은 다음 단계까지 어려워요', `평소처럼 쓰면 ${thisMonth}에 ${won(projected)}원쯤이라 ${goal}에 ${won(target - projected)}원 모자라요. ${manLabel(secured)} 단계 혜택은 그대로 받아요.`];
  return ['이번 달은 채우기 어려워요', `평소처럼 쓰면 ${thisMonth}에 ${won(projected)}원쯤이라 ${goal}에 ${won(target - projected)}원 모자라요. 필요한 결제가 아니면 억지로 채우지 않아도 돼요.`];
}

/** 월말 예상이 닿는 가장 높은(아직 못 넘긴) 단계 — '달성 예상' */
export function expectedThreshold(c, projected) {
  if (projected == null) return null;
  const hit = tiers(c).filter(t => c.recognized < t.threshold && t.threshold <= projected).map(t => t.threshold);
  return hit.length ? Math.max(...hit) : null;
}
