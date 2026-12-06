// 소비분석(S-01) · 혜택 리포트(S-04) · 결제 내역(S-05) — 원본 feature/report(ReportScreens · AssetFlowCard · MonthSwitcher)
import { route, html, raw, cx, nav, bump, snack, sheet, ui } from '../core.js';
import { appbar, btn, cta, money, issuer, icon } from '../ui.js';
import * as store from '../store.js';
import { won, TODAY, daysBetween } from '../fmt.js';
import * as R from '../data/report.js';

// 이번 세션 결제가 생기면 소비분석 화면들이 돌아올 때 다시 그려지게
store.onPayment(() => bump());

const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const koDate = d => `${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]})`;
const mdW = d => `${d.getMonth() + 1}/${d.getDate()} (${DOW[d.getDay()]})`;
const md = d => `${d.getMonth() + 1}/${d.getDate()}`;
/** 음수는 '−'(원본 toWon), plus면 '+' */
const wonS = (n, plus = false) => n < 0 ? `−${won(-n)}` : plus && n > 0 ? `+${won(n)}` : won(n);
const NOW_HM = '09:41';
const json = o => raw(JSON.stringify(o).replace(/'/g, '&#39;'));
/** 개발용 — 주소에 ?scroll=600이 있으면 처음 열 때 그만큼 내려 둠(캡처 비교) */
const DEV_SCROLL = +new URLSearchParams(location.search).get('scroll') || 0;
function devScroll(s) { if (DEV_SCROLL && !s.devScrolled) { s.devScrolled = true; requestAnimationFrame(() => { const b = s.q('.body'); if (b) b.scrollTop = DEV_SCROLL; }); } }

// ── 달 이동 '‹ 11월 ›' ──
function monthBar(ym, allowNext, pick) {
  const canPrev = ym > R.MIN_YM, canNext = ym < (allowNext ? R.THIS_YM + 1 : R.THIS_YM);
  const title = R.monthTitle(ym) + (ym > R.THIS_YM ? ' · 예보만' : '');
  const arrow = (back, on) => html`<button class="rep-arrow" data-act="${back ? 'prevMonth' : 'nextMonth'}" ${on ? '' : raw('disabled')}
    aria-label="${back ? (on ? `이전 달, ${R.monthTitle(ym - 1)}` : '이전 달 없음, 최근 12개월까지 볼 수 있어요') : (on ? `다음 달, ${R.monthTitle(ym + 1)}` : allowNext ? '다음 달 없음, 예보가 닿는 다음 달까지 볼 수 있어요' : '다음 달 없음, 이번 달까지 볼 수 있어요')}">
    <span class="box">${raw(icon(back ? 'ChevronLeft' : 'ChevronRight', 18))}</span></button>`;
  return html`<div class="rep-month">${arrow(true, canPrev)}
    ${pick ? html`<button class="rep-mtitle tap" data-act="pickMonth" aria-label="볼 달 고르기, ${title}">${title}${raw(icon('ExpandMore', 18))}</button>` : html`<div class="rep-mtitle">${title}</div>`}
    ${arrow(false, canNext)}</div>`;
}
/** 달 바꾸기 — 잠깐 불러오는 모양 뒤 그 달로 */
function changeMonth(s, ym) {
  ym = R.clampYm(ym, !!s.def.allowNext);
  if (ym === s.state.ym && !s.state.loading) return;
  R.shown.ym = ym;
  s.state.ym = ym;
  s.def.onMonth?.(s);
  s.state.loading = true;
  s.render();
  s.clear(s.loadT);
  s.loadT = s.after(380, () => { s.state.loading = false; s.render(); });
}
const monthActs = {
  prevMonth(s) { changeMonth(s, s.state.ym - 1); },
  nextMonth(s) { changeMonth(s, s.state.ym + 1); },
};
/** 그달이 비었을 때 — 이번 달이면 '지난달 보기' */
function monthEmpty(ym, thisMsg, pastMsg) {
  const here = ym === R.THIS_YM;
  return html`<div class="rep-empty"><div class="t-body-l c2">${here ? thisMsg : pastMsg}</div>${here ? html`<button class="chip" data-act="prevMonth" style="margin-top:12px">지난달 보기</button>` : ''}</div>`;
}
const skeletonCard = (rows = 0) => html`<section class="card"><div class="skeleton" style="height:20px;width:50%"></div><div class="skeleton" style="height:38px;width:60%;margin-top:8px"></div>${Array.from({ length: rows }, () => html`<div class="skeleton" style="height:44px;margin-top:12px"></div>`)}</section>`;
/** 탭 첫 화면 앱바 — 제목 · 종 */
const tabBar = title => appbar({ title, back: false, bell: store.unreadCount() });

// ── S-01 소비분석 ──
route('report', {
  id: 'S-01', label: '소비 분석', group: '소비분석', tab: 'report', bar: true, allowNext: true,
  setup(s) {
    s.state.ym = R.clampYm(R.shown.ym, true);
    s.state.revealed = {};
    resetDay(s);
  },
  onMonth(s) { resetDay(s); },
  view(s) {
    if (R.shown.ym !== s.state.ym) { s.state.ym = R.clampYm(R.shown.ym, true); resetDay(s); }
    const ym = s.state.ym;
    const sp = ym > R.THIS_YM ? null : R.spend(ym);
    const shownSpend = sp && !sp.empty && !s.state.loading;
    return html`
      ${tabBar('소비분석')}
      ${monthBar(ym, true, true)}
      <div class="body rep rep-s01">
        ${spendCard(s, ym, sp)}
        ${assetCard(s)}
        ${shownSpend ? html`
          <section class="card">
            <h2 class="t-card-title">많이 쓴 곳</h2>
            ${shareBar(sp.categories, sp.spent)}
            <div class="rep-cats">${sp.categories.map((c, i) => html`<div class="rep-cat"><i style="background:var(--rep-c${i + 1})"></i><span class="t-title-m grow">${c.name}</span><span class="t-body-m c3">${c.ratio}%</span><b class="t-value">${won(c.amount)}원</b></div>`)}</div>
          </section>
          <section class="card rep-links">
            <div class="list-row one tap" data-go="benefitReport"><div class="main"><div class="ttl">${R.ymMonth(ym)}월 이용 혜택</div></div><div class="trail"><div class="val"><div class="v cp">${won(sp.benefit)}원</div></div>${raw(icon('ChevronRight', 24, 'chev'))}</div></div>
            <div class="list-row one tap" data-go="payments"><div class="main"><div class="ttl">결제 내역</div></div><div class="trail"><div class="val"><div class="v">${sp.count}건</div></div>${raw(icon('ChevronRight', 24, 'chev'))}</div></div>
          </section>` : ''}
      </div>`;
  },
  parts: { panel: s => dayPanel(s) },
  // 자리를 재는 일은 화면이 붙은 뒤에(처음 그릴 때는 아직 문서 밖)
  rendered(s) { if (s.el.isConnected) afterAsset(s); devScroll(s); },
  mounted(s) { afterAsset(s); },
  act: {
    ...monthActs,
    pickMonth(s) { monthSheet(s); },
    jumpMonth(s, el) { changeMonth(s, +el.dataset.ym); },
    toToday(s) {
      if (s.state.ym !== R.THIS_YM) { changeMonth(s, R.THIS_YM); return; }
      selectDay(s, s.days.findIndex(d => d.kind === 'TODAY'), 'list');
    },
    pill(s, el) { selectDay(s, +el.dataset.i, 'pill'); },
  },
});

function spendCard(s, ym, sp) {
  if (ym > R.THIS_YM) return html`<section class="card"><div class="t-body-m c2">${R.monthTitle(ym)}</div><div class="t-card-title" style="margin-top:4px">아직 쓴 돈이 없는 달이에요</div><div class="t-body-s c3" style="margin-top:4px">아래 자산 흐름에서 예보만 볼 수 있어요</div></section>`;
  if (s.state.loading) return skeletonCard();
  if (sp.empty) return html`<section class="card">${monthEmpty(ym, '이번 달 결제가 아직 없어요', `${R.monthTitle(ym)}에는 결제가 없어요`)}</section>`;
  const [a, b, c] = R.diffSentence(sp.diff);
  return html`<section class="card rep-spend">
    <div class="t-body-m c2">${R.periodLabel(ym)} 생활 소비</div>
    ${money(sp.spent, 't-amount-l hang-l')}
    <div class="t-body-m c2">${a}<b class="c1">${b}</b>${c}</div>
  </section>`;
}

/** 비중 막대 — 상위 3곳 + 그 외(회색) */
function shareBar(cats, total) {
  const fr = cats.map(c => c.ratio != null ? c.ratio / 100 : total ? c.amount / total : 0);
  const rest = Math.max(0, 1 - fr.reduce((a, b) => a + b, 0));
  const label = cats.map((c, i) => `${c.name} ${Math.floor(fr[i] * 100)}%`).concat(`그 외 ${Math.round(rest * 100)}%`).join(', ');
  return html`<div class="rep-share" role="img" aria-label="카테고리 비중: ${label}">${fr.map((f, i) => f > 0 ? html`<i style="flex:${f};background:var(--rep-c${i + 1})"></i>` : '')}${rest > .001 ? html`<i class="rest" style="flex:${rest}"></i>` : ''}</div>`;
}

/** 연 · 월 고르기 시트 — 해마다 묶고 이번 달 · 다음 달(예보만)에 꼬리표 */
function monthSheet(s) {
  const all = [];
  for (let ym = R.MIN_YM; ym <= R.THIS_YM + 1; ym++) all.push(ym);
  const years = [...new Set(all.map(R.ymYear))];
  sheet({
    title: '볼 달 고르기',
    body: html`${years.map(y => {
      const list = all.filter(m => R.ymYear(m) === y);
      return html`<div class="t-title-s c2 rep-year">${y}년</div><div class="rep-mgrid">${list.map(m => {
        const t = m === R.THIS_YM ? '이번 달' : m > R.THIS_YM ? '예보만' : '';
        return html`<button class="${cx('rep-mcell', m === s.state.ym && 'on')}" data-act="pick" data-ym="${m}" role="radio" aria-checked="${m === s.state.ym}" aria-label="${R.ymYear(m)}년 ${R.ymMonth(m)}월${t ? `, ${t}` : ''}"><span class="t-title-s">${R.ymMonth(m)}월</span>${t ? html`<span class="t-label-s">${t}</span>` : ''}</button>`;
      })}</div>`;
    })}<div style="height:8px"></div>${btn('닫기', { neutral: true, act: 'close' })}`,
    acts: {
      pick(el, ev, h) { h.close(); changeMonth(s, +el.dataset.ym); },
      close(el, ev, h) { h.close(); },
    },
  });
}

// ── 자산 흐름 칸 ──
const CW = 340, CH = 184, TOP = 44, LEFT = 8, RIGHT = CW - 8, BOTTOM = CH - 20;
const AFTER = [7, 14, 30];
let uid = 0;
/** 그달 처음 고를 날 — 이번 달은 오늘, 지난 달은 말일, 다음 달은 1일 */
function resetDay(s) {
  const ym = s.state.ym;
  s.days = R.assetDays(ym);
  s.state.sel = ym === R.THIS_YM ? s.days.findIndex(d => d.kind === 'TODAY') : ym < R.THIS_YM ? s.days.length - 1 : 0;
  s.state.touched = false;
}
const hatched = k => k === 'NO_DATA' || k === 'OUT_OF_RANGE';
function chartRange(values) {
  if (!values.length) return { lo: 0, hi: 1 };
  const lo = Math.min(...values), hi = Math.max(...values);
  const span = Math.max(hi - lo, Math.abs(hi) * 0.1, 50_000);
  const extra = (span - (hi - lo)) / 2;
  let bottom = lo - extra - span * 0.12;
  const top = hi + extra + span * 0.08;
  if (lo >= 0) bottom = Math.max(bottom, 0);
  return { lo: bottom, hi: top };
}
function geom(days) {
  const n = days.length;
  const r = chartRange(days.map(d => d.value).filter(v => v != null));
  const x = i => LEFT + (RIGHT - LEFT) * (n <= 1 ? 0 : i / (n - 1));
  const y = v => BOTTOM - (v - r.lo) / (r.hi - r.lo) * (BOTTOM - TOP);
  return { n, x, y };
}
/** 끊긴 곳마다 나눈 선 — [[i, v], …] */
function runs(values) {
  const out = []; let cur = null;
  values.forEach((v, i) => { if (v == null) cur = null; else { if (!cur) out.push(cur = []); cur.push([i, v]); } });
  return out;
}
function chartSvg(s, days, g) {
  const id = `rep${++uid}`;
  const actual = days.map(d => d.kind === 'ACTUAL' || d.kind === 'TODAY' ? d.value : null);
  const expected = days.map(d => d.kind === 'TODAY' || d.kind === 'EXPECTED' ? d.value : null);
  const ride = days.map(d => d.value);
  const pathOf = list => list.map(([i, v], k) => `${k ? 'L' : 'M'}${g.x(i).toFixed(1)} ${g.y(v).toFixed(1)}`).join('');
  const half = (RIGHT - LEFT) / (g.n - 1) / 2;
  // 빗금 구간
  const hatch = [];
  let st = -1;
  days.forEach((d, i) => {
    if (st >= 0 && days[st].kind !== d.kind) { hatch.push([days[st].kind, st, i - 1]); st = -1; }
    if (st < 0 && hatched(d.kind)) st = i;
  });
  if (st >= 0) hatch.push([days[st].kind, st, days.length - 1]);
  const hatchSvg = hatch.map(([k, a, b]) => {
    const x0 = Math.max(0, g.x(a) - half), x1 = Math.min(CW, g.x(b) + half);
    if (x1 <= x0) return '';   // 그래프 밖으로 나간 구간은 그리지 않음
    return `<rect x="${x0}" y="${TOP - 4}" width="${x1 - x0}" height="${BOTTOM - TOP + 4}" fill="url(#${id}-${k === 'NO_DATA' ? 'h1' : 'h2'})"/>`;
  }).join('');
  const hatchLabels = hatch.map(([k, a, b]) => {
    const x0 = Math.max(0, g.x(a) - half), x1 = Math.min(CW, g.x(b) + half);
    return x1 - x0 >= 90 ? `<span class="rep-hlabel" style="left:${(x0 + x1) / 2}px;top:${TOP + 2}px">${R.HATCH_LABEL[k]}</span>` : '';
  }).join('');
  // 실선 아래 면
  const area = runs(actual).filter(r => r.length >= 2).map(r => `${pathOf(r)}L${g.x(r[r.length - 1][0]).toFixed(1)} ${BOTTOM}L${g.x(r[0][0]).toFixed(1)} ${BOTTOM}Z`).join('');
  const lineA = runs(actual).map(pathOf).join('');
  const lineE = runs(expected).map(pathOf).join('');
  const t = days.findIndex(d => d.kind === 'TODAY');
  const today = t >= 0 ? `<line class="rep-tline" x1="${g.x(t)}" y1="${TOP - 4}" x2="${g.x(t)}" y2="${BOTTOM}"/>` : '';
  const tdot = t >= 0 && ride[t] != null ? `<circle class="rep-tdot" cx="${g.x(t)}" cy="${g.y(ride[t])}" r="3.4"/>` : '';
  // 돈이 오가는 날 동전 · 급하게 빠지는 날 ▼
  const coins = days.map((d, i) => d.events.length && ride[i] != null ? coinSvg(g.x(i), g.y(ride[i]), 5) : '').join('');
  const drops = ride.map((b, i) => {
    const a = ride[i - 1];
    if (i === 0 || a == null || b == null || a - b <= 0) return '';
    if (!(a - b >= 200_000 || (a > 0 && a - b >= a * 0.3))) return '';
    const cx = g.x(i), ty = g.y(b) + 11;
    return `<path class="rep-drop" d="M${cx - 4.5} ${ty}L${cx + 4.5} ${ty}L${cx} ${ty + 6.5}Z"/>`;
  }).join('');
  const reveal = !s.state.revealed[s.state.ym];
  s.state.revealed[s.state.ym] = true;
  return raw(`<svg class="rep-svg" viewBox="0 0 ${CW} ${CH}" width="${CW}" height="${CH}" aria-hidden="true">
    <defs>
      <linearGradient id="${id}-g" x1="0" y1="${TOP}" x2="0" y2="${BOTTOM}" gradientUnits="userSpaceOnUse"><stop offset="0" class="rep-g0"/><stop offset="1" class="rep-g1"/></linearGradient>
      <pattern id="${id}-h1" width="4.243" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="10" class="rep-hatch strong"/></pattern>
      <pattern id="${id}-h2" width="4.243" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="10" class="rep-hatch"/></pattern>
    </defs>
    ${hatchSvg}
    <g class="${reveal ? 'rep-reveal' : ''}">
      ${area ? `<path d="${area}" fill="url(#${id}-g)"/>` : ''}
      ${lineA ? `<path class="rep-la" d="${lineA}"/>` : ''}
      ${lineE ? `<path class="rep-le" d="${lineE}"/>` : ''}
      ${coins}${drops}
    </g>
    ${today}${tdot}
  </svg>${hatchLabels}`);
}
const coinSvg = (cx, cy, r) => `<g class="rep-coin"><circle cx="${cx}" cy="${cy}" r="${r}" class="f"/><circle cx="${cx}" cy="${cy}" r="${(r * .62).toFixed(2)}" class="l"/></g>`;

function assetCard(s) {
  const ym = s.state.ym, days = s.days;
  const g = geom(days);
  const atToday = ym === R.THIS_YM && days[s.state.sel]?.kind === 'TODAY';
  const kinds = new Set(days.map(d => d.kind));
  const gap = R.gapLine(days);
  const beyond = R.beyondInMonth(ym);
  const n = days.length;
  const axis = [1, 8, 15, 22, 29].filter(d => d <= n);
  const t = days.findIndex(d => d.kind === 'TODAY');
  const canPrev = ym > R.MIN_YM, canNext = ym < R.THIS_YM + 1;
  return html`
    <section class="card rep-asset">
      <div class="rep-ahead">
        <h2 class="t-card-title">자산 흐름</h2>
        <span class="rep-acct t-label-m">계좌 ${store.accounts.length}개 전체</span>
        <span class="grow"></span>
        <button class="btn-text link rep-today" data-act="toToday" ${atToday ? raw('hidden') : ''}>오늘로</button>
      </div>
      <div class="rep-now"><span class="t-body-s c3 grow">오늘 ${NOW_HM} 기준</span><b class="t-value">${won(R.nowBalance())}원</b></div>
      <div class="rep-chart no-drag" role="slider" aria-label="${R.ymMonth(ym)}월 잔고 그래프, 가로로 밀어 날짜 고르기" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${s.state.sel + 1}" tabindex="0">
        ${chartSvg(s, days, g)}
        ${axis.map(d => html`<span class="rep-ax" data-x="${g.x(d - 1)}">${d}일</span>`)}
        ${t >= 0 ? html`<span class="rep-ax today" data-x="${g.x(t)}">오늘</span>` : ''}
        <i class="rep-hline"></i><i class="rep-halo"></i><i class="rep-hcoin"></i><i class="rep-hempty"></i>
        <div class="rep-bubble"><span class="l1"></span><b class="l2"></b></div>
      </div>
      <div class="rep-legend t-body-s c2">
        ${kinds.has('ACTUAL') ? html`<span><i class="sw solid"></i>과거 잔고</span>` : ''}
        <span><i class="sw dash"></i>예상(AI 생활비 반영)</span>
        ${['NO_DATA', 'OUT_OF_RANGE'].filter(k => kinds.has(k)).map(k => html`<span><i class="${cx('sw hatch', k === 'OUT_OF_RANGE' && 'light')}"></i>${R.HATCH_LABEL[k]}</span>`)}
      </div>
      <div class="hscroll rep-strip" aria-label="날짜 띠, 옆으로 밀어 날짜 바꾸기">
        <div class="rep-strip-in">
          ${canPrev ? html`<button class="rep-jump" data-act="jumpMonth" data-ym="${ym - 1}" aria-label="${R.monthTitle(ym - 1)} 보기">‹ ${R.monthTitle(ym - 1)} 보기</button>` : ''}
          ${days.map((d, i) => pill(d, i, s.state.sel))}
          ${canNext ? html`<button class="rep-jump" data-act="jumpMonth" data-ym="${ym + 1}" aria-label="${R.monthTitle(ym + 1)} 보기">${R.monthTitle(ym + 1)} 보기 ›</button>` : ''}
        </div>
      </div>
      ${s.part('panel', 'class="rep-panel-wrap"')}
      ${gap ? html`<div class="rep-note t-body-s">${gap}</div>` : ''}
      ${beyond.slice(0, 2).map(e => html`<div class="rep-note warn t-body-s">${md(e.date)} ${e.label} ${won(-e.amount)}원은 예보 범위 밖이라 그래프에 없어요</div>`)}
      <div class="rep-after">
        ${AFTER.map(nd => { const a = R.forecastAfter(nd); return html`<div class="rep-abox"><span class="t-body-s c3">${nd}일 뒤</span><span class="t-body-s c3">${mdW(a.date)}</span><b class="t-title-s ${a.value < 0 ? 'ce' : ''}">${wonS(a.value)}원</b></div>`; })}
      </div>
      ${btn('AI 잔고예보 자세히 보기', { go: 'forecast', style: 'margin-top:12px' })}
    </section>`;
}

/** 날짜 띠 알약 50×68 */
function pill(d, i, sel) {
  const net = d.events.reduce((a, e) => a + e.amount, 0);
  const a = R.pillAmount(net);
  const top = d.kind === 'TODAY' ? '오늘' : DOW[d.date.getDay()];
  return html`<button class="${cx('rep-pill', `k-${d.kind}`, i === sel && 'on', net > 0 && 'plus')}" data-act="pill" data-i="${i}" role="tab" aria-selected="${i === sel}" aria-label="${koDate(d.date)}, ${pillKind(d.kind)}${d.value != null ? `, ${won(d.value)}원` : ''}${a ? `, 입출금 ${wonS(net, true)}원` : ''}">
    <span class="w">${top}</span><b class="d">${d.date.getDate()}</b><span class="a">${a ? html`<i class="coin"></i>${a}` : ''}</span></button>`;
}
const pillKind = k => ({ ACTUAL: '실제 잔고', TODAY: '오늘', EXPECTED: '예상 잔고', NO_DATA: '잔고 데이터 없음', OUT_OF_RANGE: '예보 범위 밖' })[k];

/** 고른 날 칸 — 날짜 · 종류 꼬리표 · 잔고 · 주요 입출금 */
function dayPanel(s) {
  const d = s.days[s.state.sel];
  if (!d) return '';
  let main = null, key;
  switch (d.kind) {
    case 'ACTUAL': main = d.value; key = '그날 끝 실제 잔고'; break;
    case 'TODAY': main = R.nowBalance(); key = `오늘 ${NOW_HM} 기준`; break;
    case 'EXPECTED': main = d.value; key = '예상 잔고 · AI 생활비 반영'; break;
    case 'NO_DATA': key = daysBetween(TODAY, d.date) > 0 ? '예보를 불러오지 못해 비워 뒀어요.' : '거래 내역이 모두 오지 않아 지난 잔고를 확인하지 못했어요. 쓴 돈으로 잔고를 만들어 보여 드리지 않아요.'; break;
    default: key = `예보는 오늘부터 30일(${md(R.forecastEnd())})까지만 해요.`;
  }
  const events = d.kind === 'TODAY' || d.kind === 'EXPECTED';
  return html`<div class="rep-panel">
    <div class="row" style="gap:8px"><span class="t-title-s">${koDate(d.date)}</span>${raw(`<span class="tag ${d.kind === 'TODAY' ? 'primary' : ''}">${R.KIND_SHORT[d.kind]}</span>`)}</div>
    ${main != null ? html`<div class="t-amount-m ${main < 0 ? 'ce' : ''}" style="margin-top:4px">${wonS(main)}원</div>` : ''}
    <div class="t-body-s c3" style="${main == null ? 'margin-top:6px' : ''}">${key}</div>
    ${events ? html`<div style="height:8px"></div>${d.events.length ? d.events.map(e => html`
      <div class="rep-ev"><div class="grow"><div class="t-body-m ellipsis">${e.label}</div><div class="t-body-s c3 ellipsis">${R.eventSub(e, d.kind === 'TODAY')}</div></div><b class="t-value ${e.amount > 0 ? 'cp' : ''}">${wonS(e.amount, true)}원</b></div>`) : html`<div class="t-body-s c3">이날 주요 입출금은 없어요</div>`}` : ''}
  </div>`;
}

/** 말풍선 윗줄 — '12/8 (화) · 월세', 입출금이 없으면 '11월 29일 (일) · 지금' */
function dayLabel(d) {
  if (d.value == null) return koDate(d.date);
  if (!d.events.length) return `${koDate(d.date)} · ${R.KIND_SHORT[d.kind]}`;
  return `${mdW(d.date)} · ${d.events[0].label}${d.events.length > 1 ? ` 외 ${d.events.length - 1}건` : ''}`;
}

/** 그린 뒤 — 바닥 날짜 글자 자리, 손잡이 · 말풍선, 띠 가운데 맞추기, 그래프 끌기 */
function afterAsset(s) {
  const chart = s.q('.rep-chart');
  if (!chart) return;
  // 바닥 날짜 — 양 끝은 안으로, '오늘'과 겹치는 날짜는 숨김
  const labels = [...chart.querySelectorAll('.rep-ax')];
  const box = el => { const w = el.offsetWidth; const l = Math.min(Math.max(0, +el.dataset.x - w / 2), CW - w); el.style.left = l + 'px'; return [l, l + w]; };
  const todayEl = labels.find(l => l.classList.contains('today'));
  const tb = todayEl ? box(todayEl) : null;
  labels.filter(l => l !== todayEl).forEach(l => { const [a, b] = box(l); if (tb && !(b + 4 <= tb[0] || a >= tb[1] + 4)) l.hidden = true; });
  placeHandle(s, false);
  centerStrip(s, false);
  bindChart(s, chart);
  bindStrip(s);
}

function placeHandle(s, animate = true) {
  const chart = s.q('.rep-chart');
  if (!chart) return;
  const g = geom(s.days);
  const d = s.days[s.state.sel];
  const hx = g.x(s.state.sel);
  chart.classList.toggle('still', !animate);
  chart.style.setProperty('--hx', hx + 'px');
  const v = d.value;
  chart.classList.toggle('empty', v == null);
  if (v != null) chart.style.setProperty('--hy', g.y(v) + 'px');
  chart.setAttribute('aria-valuenow', s.state.sel + 1);
  chart.setAttribute('aria-valuetext', [koDate(d.date), R.KIND_SHORT[d.kind], v != null ? `${won(v)}원` : null].filter(Boolean).join(', '));
  const bub = chart.querySelector('.rep-bubble');
  bub.querySelector('.l1').textContent = s.state.touched ? dayLabel(d) : '‹ 밀어서 날짜 보기 ›';
  bub.querySelector('.l2').textContent = v != null ? `${wonS(v)}원` : R.KIND_SHORT[d.kind];
  const bw = bub.offsetWidth;
  bub.style.left = Math.round(Math.min(Math.max(0, hx - bw / 2), CW - bw)) + 'px';
  if (!animate) requestAnimationFrame(() => chart.classList.remove('still'));
}

/** 띠에서 고른 알약을 가운데로 */
function centerStrip(s, smooth) {
  const strip = s.q('.rep-strip');
  const p = strip?.querySelector(`.rep-pill[data-i="${s.state.sel}"]`);
  if (!p) return;
  const left = p.offsetLeft + p.offsetWidth / 2 - strip.clientWidth / 2;
  if (Math.abs(strip.scrollLeft - left) < 1) return;
  s.autoStrip = true;
  s.stripUserUntil = 0;
  clearTimeout(s.autoStripT);
  s.autoStripT = setTimeout(() => { s.autoStrip = false; }, smooth ? 700 : 80);
  strip.scrollTo({ left, behavior: smooth ? 'smooth' : 'auto' });
}

/** 같은 날을 그래프 · 띠 · 알약 · 오늘로가 같이 고른다 */
function selectDay(s, i, from) {
  if (i < 0 || i >= s.days.length) return;
  const changed = i !== s.state.sel;
  if (!changed && s.state.touched) return;
  s.state.sel = i;
  if (from !== 'init') s.state.touched = true;
  s.qa('.rep-pill').forEach(p => { const on = +p.dataset.i === i; p.classList.toggle('on', on); p.setAttribute('aria-selected', on); });
  placeHandle(s, from !== 'chart');
  if (from !== 'strip') centerStrip(s, from !== 'chart');
  s.refresh('panel');
  const t = s.q('.rep-today');
  if (t) t.hidden = s.state.ym === R.THIS_YM && s.days[i].kind === 'TODAY';
}

/** 그래프 누르기 · 가로로 끌기 → 가장 가까운 날 */
function bindChart(s, chart) {
  const at = e => {
    const r = chart.getBoundingClientRect();
    const x = (e.clientX - r.left) / ui.scale;
    return Math.round(Math.min(1, Math.max(0, (x - LEFT) / (RIGHT - LEFT))) * (s.days.length - 1));
  };
  if (chart.dataset.bound) return;
  chart.dataset.bound = '1';
  let down = false;
  chart.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    down = true;
    chart.setPointerCapture(e.pointerId);
    chart.classList.add('drag');
    selectDay(s, at(e), 'chart');
  });
  chart.addEventListener('pointermove', e => { if (down) selectDay(s, at(e), 'chart'); });
  const end = () => { if (!down) return; down = false; chart.classList.remove('drag'); centerStrip(s, true); };
  chart.addEventListener('pointerup', end);
  chart.addEventListener('pointercancel', end);
  chart.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); selectDay(s, s.state.sel + (e.key === 'ArrowLeft' ? -1 : 1), 'pill'); }
  });
}

/** 띠를 손으로 밀면 가운데 알약이 고른 날 — 손으로 만진 뒤의 스크롤만(코드가 굴린 것 · 붙을 때 맞춤은 빼고) */
function bindStrip(s) {
  const strip = s.q('.rep-strip');
  if (!strip || strip.dataset.bound) return;
  strip.dataset.bound = '1';
  const touch = () => { s.stripUserUntil = performance.now() + 1500; };
  strip.addEventListener('pointerdown', touch);
  strip.addEventListener('pointermove', e => { if (e.buttons) touch(); });
  strip.addEventListener('wheel', touch, { passive: true });
  strip.addEventListener('touchstart', touch, { passive: true });
  let raf = 0;
  strip.addEventListener('scroll', () => {
    if (s.autoStrip || raf || !(performance.now() < (s.stripUserUntil || 0))) return;
    touch();
    raf = requestAnimationFrame(() => {
      raf = 0;
      if (s.autoStrip || !s.alive) return;
      const mid = strip.scrollLeft + strip.clientWidth / 2;
      let best = null, bd = 1e9;
      strip.querySelectorAll('.rep-pill').forEach(p => { const dd = Math.abs(p.offsetLeft + p.offsetWidth / 2 - mid); if (dd < bd) { bd = dd; best = +p.dataset.i; } });
      if (best != null && best !== s.state.sel) selectDay(s, best, 'strip');
    });
  }, { passive: true });
}

// ── S-04 혜택 리포트 ──
route('benefitReport', {
  id: 'S-04', label: '혜택 리포트', group: '소비분석', bar: true, under: 'my',
  setup(s) { s.state.ym = R.clampYm(R.shown.ym, false); },
  view(s) {
    if (!s.state.loading) s.state.ym = R.clampYm(R.shown.ym, false);
    const ym = s.state.ym;
    const r = R.benefitReport(ym);
    const loading = s.state.loading;
    return html`
      ${appbar({ title: '혜택 리포트' })}
      ${monthBar(ym, false, false)}
      <div class="body rep rep-bene">
        ${loading ? html`${skeletonCard()}${skeletonCard(3)}` : r.empty ? html`<section class="card">${monthEmpty(ym, '이번 달 이용 혜택이 아직 없어요', `${R.monthTitle(ym)} 이용 혜택이 없어요`)}</section>` : html`
          <section class="card">
            <div class="t-body-m c2">${R.periodLabel(ym)} 이용 혜택</div>
            ${money(r.received, 't-amount-l hang-l')}
            ${r.unconverted > 0 ? html`<div class="t-body-s c3" style="margin-top:4px">원화로 바꾸지 못한 혜택 ${r.unconverted}건은 금액에 넣지 않았어요</div>` : ''}
            ${r.yamuExtra ? html`<div class="t-body-m c2" style="margin-top:4px">야무 추천으로 <b class="cp">${won(r.yamuExtra)}원 더</b> 받았어요</div>` : ''}
          </section>
          <section class="card rep-c16">
            <h2 class="t-card-title">종류별</h2>
            ${r.kinds.map(k => amountRow(k.label, k.confirmed + k.unconfirmed, R.amountSub(k.unconfirmed, k.unconverted)))}
          </section>
          <section class="card rep-c16">
            <h2 class="t-card-title">카드별</h2>
            ${r.cards.map(c => amountRow(c.name, c.confirmed + c.unconfirmed, R.amountSub(c.unconfirmed, c.unconverted)))}
          </section>
          ${r.missedTotal > 0 ? html`<section class="card rep-c16">
            <div class="row"><h2 class="t-card-title grow">놓친 혜택</h2><b class="t-card-title ce">${won(r.missedTotal)}원</b></div>
            ${r.missed.map(m => amountRow(m.merchant, null, `${md(m.date)} · ${m.reason}`, `−${won(m.amount)}원`))}
          </section>` : ''}
          <section class="card rep-c16">
            <h2 class="t-card-title">어디서 받았나요</h2>
            ${r.places.map(([name, amount]) => amountRow(name, amount, null))}
          </section>`}
      </div>
      ${!loading && !r.empty ? cta(btn('결제 내역 보기', { go: 'payments' }), { bg: true }) : ''}`;
  },
  rendered(s) { devScroll(s); },
  act: { ...monthActs },
});
/** 이름 / 금액, 밑에 예정 · 원화로 못 바꾼 건수 — 52dp */
const amountRow = (name, amount, sub, text) => html`<div class="rep-arow"><div class="grow"><div class="t-title-m ellipsis">${name}</div>${sub ? html`<div class="t-body-s c3" style="margin-top:2px">${sub}</div>` : ''}</div><b class="t-value">${text || `${won(amount)}원`}</b></div>`;

// ── S-05 결제 내역 ──
route('payments', {
  id: 'S-05', label: '결제 내역', group: '소비분석', bar: true, under: 'my',
  setup(s) { s.state.ym = R.clampYm(R.shown.ym, false); s.state.shown = R.PAGE_SIZE; },
  onMonth(s) { s.state.shown = R.PAGE_SIZE; s.state.more = false; s.q('.body')?.scrollTo(0, 0); },
  view(s) {
    if (!s.state.loading && R.shown.ym !== s.state.ym) { s.state.ym = R.clampYm(R.shown.ym, false); s.state.shown = R.PAGE_SIZE; }
    const ym = s.state.ym;
    const all = R.payments(ym);
    const items = all.items.slice(0, s.state.shown);
    const loading = s.state.loading;
    const days = [];
    items.forEach(p => { let d = days.find(x => x.key === +p.date); if (!d) days.push(d = { key: +p.date, date: p.date, rows: [] }); d.rows.push(p); });
    const exporting = s.state.exporting;
    return html`
      ${appbar({ title: '결제 내역', right: !loading && items.length ? html`<button class="action-text t-label-l cp rep-csv" data-act="csv">${exporting ? '저장하는 중…' : 'CSV 저장'}</button>` : '' })}
      ${monthBar(ym, false, false)}
      <div class="body rep rep-pay">
        ${loading ? html`${skeletonCard()}${skeletonCard(5)}` : !items.length ? html`<section class="card">${monthEmpty(ym, '이번 달 결제가 아직 없어요', `${R.monthTitle(ym)}에는 결제가 없어요`)}</section>` : html`
          <section class="card">
            <div class="t-body-m c2">${R.periodLabel(ym)} 카드 결제 · ${all.count}건</div>
            ${money(all.amount, 't-amount-l hang-l')}
          </section>
          ${days.map(d => html`
            <div class="rep-dayhd"><span class="t-title-s grow">${koDate(d.date).replace(')', daysBetween(TODAY, d.date) === 0 ? ', 오늘)' : ')')}</span><span class="t-label-m c2">${won(d.rows.filter(p => !p.canceled).reduce((a, p) => a + p.amount, 0))}원</span></div>
            <div class="rep-day">${d.rows.map(payRow)}</div>`)}
          <div class="rep-more">
            ${all.items.length > s.state.shown ? html`<button class="btn-text link" data-act="more">${s.state.more ? '불러오는 중…' : '이전 결제 더 보기'}</button>` : ''}
          </div>`}
      </div>`;
  },
  rendered(s) { devScroll(s); },
  act: {
    ...monthActs,
    more(s) {
      if (s.state.more) return;
      s.set({ more: true });
      s.after(500, () => s.set({ more: false, shown: s.state.shown + R.PAGE_SIZE }));
    },
    csv(s) {
      if (s.state.exporting) return;
      s.set({ exporting: true });
      s.after(600, () => { s.set({ exporting: false }); snack('CSV 파일을 저장했어요'); });
    },
    open(s, el) {
      const p = R.payments(s.state.ym).items.find(x => String(x.id) === el.dataset.id);
      if (!p) return;
      nav.go('paymentDetail', { id: p.id, merchant: p.merchant, amount: p.amount, card: p.card, benefit: p.benefit, benefitLabel: p.benefitLabel, category: p.category, date: +p.date, time: p.time, excluded: p.excluded, canceled: p.canceled });
    },
  },
});
/** 가맹점 · 카드사 · 업종 · 시각 / 금액 · 혜택 */
function payRow(p) {
  const c = store.cardById(p.card);
  return html`<div class="rep-prow tap" data-act="open" data-id="${p.id}" role="button" aria-label="${[p.merchant, c?.short, p.category, p.time, `${won(p.amount)}원`, p.benefit ? `${p.benefitLabel} ${won(p.benefit)}` : null, p.excluded ? '실적 제외' : null, p.canceled ? '취소' : null].filter(Boolean).join(', ')}">
    <div class="l"><div class="row" style="gap:6px"><span class="t-title-s ellipsis">${p.merchant}</span>${p.excluded ? raw('<span class="tag">실적 제외</span>') : ''}${p.canceled ? raw('<span class="tag">취소</span>') : ''}</div>
      <div class="row" style="gap:6px">${c ? issuer(c) : ''}<span class="t-body-s c3 ellipsis">${p.category}</span><span class="t-body-s c3" style="flex:none">· ${p.time}</span></div></div>
    <div class="r"><b class="${cx('t-title-s', p.canceled && 'c3 strike')}">${won(p.amount)}원</b>${p.benefit ? html`<span class="t-body-s cp">${p.benefitLabel} ${won(p.benefit)}</span>` : ''}</div>
  </div>`;
}
