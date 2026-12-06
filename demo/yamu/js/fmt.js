// 숫자 · 날짜 표기 — 원본 앱의 표기 규칙(천 단위 쉼표, '원' 단위, 요일 한 글자)
// 데모의 '오늘'은 캡처를 찍은 날(2026년 11월 29일 일요일 오전 9:41)에 고정합니다.

export const TODAY = new Date(2026, 10, 29);
export const NOW_LABEL = '9:41';

export const won = n => (n < 0 ? '-' : '') + Math.abs(Math.round(n)).toLocaleString('ko-KR');
export const wonU = n => `${won(n)}원`;

/** 금액 + 작은 '원'(AmountText: 단위는 0.6em SemiBold, 사이 얇은 띄움) */
export const amt = (n, cls = '') => `<span class="amount ${cls}">${won(n)}<span class="u">원</span></span>`;

/** 40만 원 · 1억 2,000만 원처럼 읽기 쉬운 한글 금액 */
export function koMoney(n) {
  if (!n) return '';
  const eok = Math.floor(n / 1e8), man = Math.floor((n % 1e8) / 1e4), rest = n % 1e4;
  const parts = [];
  if (eok) parts.push(`${eok.toLocaleString('ko-KR')}억`);
  if (man) parts.push(`${man.toLocaleString('ko-KR')}만`);
  if (rest) parts.push(rest.toLocaleString('ko-KR'));
  return parts.join(' ') + ' 원';
}

const DOW = ['일', '월', '화', '수', '목', '금', '토'];
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
export const daysBetween = (a, b) => Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
export const dow = d => DOW[d.getDay()];
export const md = d => `${d.getMonth() + 1}/${d.getDate()}`;
export const mdDow = d => `${d.getMonth() + 1}/${d.getDate()} (${dow(d)})`;
export const mKo = d => `${d.getMonth() + 1}월 ${d.getDate()}일`;
export const mKoDow = d => `${d.getMonth() + 1}월 ${d.getDate()}일 (${dow(d)})`;
export const ymd = d => `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
export const lastDay = d => new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
/** 그달 n일(말일을 넘으면 말일) */
export const dayOfMonth = (y, m, n) => new Date(y, m, Math.min(n, new Date(y, m + 1, 0).getDate()));
export const hm = (h, m) => `${h < 12 ? '오전' : '오후'} ${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')}`;
export const relDay = d => {
  const n = daysBetween(TODAY, d);
  return n === 0 ? '오늘' : n === 1 ? '내일' : n === -1 ? '어제' : n > 0 ? `${n}일 뒤` : `${-n}일 전`;
};
