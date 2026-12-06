// 실적관리 — 실적 관리(R-01 · 전월 실적 R-01c) · 카드 실적(R-02) · 계산 근거(R-03)
// 원본 feature/performance(PerfOverview · CardPerformance · TierStepper). 결제가 승인되면 data/perf.js 값이 바뀌어 다시 그려집니다.
import { route, html, raw, cx, nav, ui } from '../core.js';
import { appbar, tag, cardImg, money, expand, icon } from '../ui.js';
import * as store from '../store.js';
import * as P from '../data/perf.js';
import { won, TODAY } from '../fmt.js';

const MONTH = TODAY.getMonth() + 1;

// ── 게이지 — 처음엔 0에서(화면 바뀜 0.2초 뒤 0.7초 동안), 값이 바뀌면 보이던 값에서 새 값으로 ──
/** 막대 하나(PerformanceGauge 6dp) */
function bar(s, key, p) {
  const frac = Math.min(1, p.recognized / p.target);
  return html`<div class="${cx('gauge perf-g', p.achieved && 'done')}"><i ${fillAttrs(s, key, frac)}></i></div>`;
}
/** 계단 게이지(TierStepper) — 단계마다 같은 폭, 단계 끝에 점. labels면 점 아래 '20만' */
function stepper(s, key, p, labels = false) {
  const n = p.thresholds.length;
  const progress = P.tierProgress(p.recognized, p.thresholds);
  const reached = p.thresholds.filter(t => t <= p.recognized).length;
  const done = reached >= n;
  const at = i => `${(i + 1) / n * 100}%`;
  return html`<div class="${cx('perf-step', done && 'done')}">
    <div class="perf-step-bar"><div class="in"><i class="tr"></i><i class="fill" ${fillAttrs(s, key, progress / n)}></i>
      ${p.thresholds.map((t, i) => html`<b class="${cx('node', i < reached && (ui.still || s.fills[key] >= (i + 1) / n) && 'on')}" data-at="${(i + 1) / n}" style="left:${at(i)}"></b>`)}
    </div></div>
    ${labels ? html`<div class="perf-step-lb"><div class="in">${p.thresholds.map((t, i) => html`<span class="${cx('t-body-s', i < reached ? 'on' : 'c3', i === n - 1 && 'end')}" style="left:${at(i)}">${P.shortMan(t)}</span>`)}</div></div>` : ''}
  </div>`;
}
function fillAttrs(s, key, frac) {
  const shown = ui.still ? frac : (s.fills[key] ?? 0);
  return raw(`data-k="${key}" data-w="${frac}" style="width:${shown * 100}%"`);
}
/** 그린 뒤 게이지를 목표 값까지 */
function runFills(s) {
  const first = !s.filledOnce;
  s.filledOnce = true;
  if (ui.still) { s.qa('[data-w]').forEach(e => { s.fills[e.dataset.k] = Number(e.dataset.w); }); return; }
  s.after(first ? 200 : 30, () => {
    s.qa('[data-w]').forEach(e => {
      const w = Number(e.dataset.w);
      const from = s.fills[e.dataset.k] ?? 0;
      s.fills[e.dataset.k] = w;
      e.style.width = `${w * 100}%`;
      // 계단 점은 막대가 지나갈 때 채움
      const step = e.closest('.perf-step');
      if (step) step.querySelectorAll('.node').forEach(nd => {
        const at = Number(nd.dataset.at);
        if (at <= w + 1e-6 && !nd.classList.contains('on')) {
          const t = w > from ? Math.max(0, (at - from) / (w - from)) : 0;
          nd.style.transitionDelay = `${Math.round(t * 700)}ms`;
          nd.classList.add('on');
        }
      });
    });
  });
}

/** 상태 태그 — 달성 · 'n만원 달성'은 초록, 미달성은 회색, 실적 조건 없음은 글자만 */
const stateTag = p => (p.noTarget
  ? html`<span class="t-body-m c3 perf-none">${P.stateLabel(p)}</span>`
  : tag(P.stateLabel(p), p.achieved || p.reachedThreshold ? 'success' : '', 'guide'));

// ───────────────────────── R-01 실적 관리 ─────────────────────────

const overviewDef = {
  id: 'R-01', label: '실적 관리', group: '실적관리', tab: 'perf', bar: true,
  setup(s) { s.fills = {}; s.state.lastOpen = false; },
  view(s) {
    const list = P.overview();
    return html`
      ${appbar({ title: '실적 관리', back: false, bell: store.unreadCount() })}
      <div class="body perf-ov">
        <section class="card perf-now">
          <h2 class="t-card-title">${MONTH}월 실적</h2>
          <div class="gap4"></div>
          ${list.map((p, i) => html`
            <div class="${cx('perf-row tap', i === list.length - 1 && 'last')}" data-act="open" data-card="${p.id}" role="button" aria-label="${p.name} ${P.amountLine(p)} ${P.stateLabel(p)}">
              <div class="perf-l1">${cardImg(store.cardById(p.id), 44)}<span class="t-title-m ellipsis perf-name">${p.name}</span>${stateTag(p)}${raw(icon('ChevronRight', 24, 'c3'))}</div>
              ${p.thresholds.length > 1 ? stepper(s, `r${p.id}`, p) : p.target ? bar(s, `r${p.id}`, p) : ''}
              <div class="t-body-m c2 perf-amt">${P.amountLine(p)}</div>
            </div>`)}
        </section>
        ${lastMonthCard(s)}
        <section class="card perf-link">
          <div class="list-row one tap" data-go="limits" role="button"><div class="main"><div class="ttl">남은 혜택 한도</div></div>${raw(icon('ChevronRight', 24, 'chev'))}</div>
        </section>
      </div>`;
  },
  rendered: runFills,
  act: {
    open(s, el) { nav.go('cardPerf', { card: Number(el.dataset.card) }); },
    last(s) { s.state.anim = true; s.set({ lastOpen: !s.state.lastOpen }); s.state.anim = false; },
  },
};
route('perf', overviewDef);

function lastMonthCard(s) {
  const open = s.state.lastOpen;
  const rows = open ? P.overview('last') : [];
  return html`<section class="card perf-link">
    <div class="list-row one tap" data-act="last" role="button" aria-expanded="${open}"><div class="main"><div class="ttl">전월 실적</div></div>${raw(icon(open ? 'ExpandLess' : 'ExpandMore', 24, 'chev'))}</div>
    ${open ? html`<div class="${cx('perf-last', s.state.anim && 'anim')}">${rows.map(p => html`
      <div class="perf-lrow">
        ${cardImg(store.cardById(p.id), 44)}
        <div class="perf-lmain"><div class="t-body-l c1 ellipsis">${p.name}</div><div class="t-body-m c3">${p.noRecord ? '기록 없음' : P.amountLine(p, false)}</div></div>
        ${p.noRecord ? '' : stateTag(p)}
      </div>`)}</div>` : ''}
  </section>`;
}

// 캡처 R-01-2 · R-01c — 목록 끝까지 내린 모습(전월 실적 접힘 · 펼침). 바로 가기용
route('perfEnd', {
  ...overviewDef, id: 'R-01-2', label: '실적 관리 아래',
  mounted(s) { const b = s.q('.body'); if (b) b.scrollTop = b.scrollHeight; },
});
route('perfLast', {
  ...overviewDef, id: 'R-01c', label: '전월 실적 펼침',
  mounted(s) {
    const b = s.q('.body');
    if (b) b.scrollTop = b.scrollHeight;
    s.state.lastOpen = true;
    s.render();
  },
});

// ───────────────────────── R-02 카드 실적 · R-03 계산 근거 ─────────────────────────

const detailDef = {
  id: 'R-02', label: '카드 실적 톡톡', group: '실적관리', bar: true, white: true, under: 'perf', demo: { card: 11 },
  setup(s) {
    s.fills = {};
    s.state.calc = s.def.name === 'perfBasis';
  },
  view(s) {
    const id = Number(s.params.card ?? 11);
    const c = P.perfCard(id);
    const name = P.displayName(id);
    if (!c) return html`${appbar({ title: '카드 실적' })}<div class="body"><div class="perf-empty t-body-m c3">실적을 불러오지 못했어요</div></div>`;
    const p = P.cardPerf(c);
    const a = P.analysis(c);
    return html`
      ${appbar({ title: `${name} 실적` })}
      <div class="body perf-dt">
        <div class="perf-top">
          <div class="perf-art">${cardImg(store.cardById(id), 'full')}</div>
          <div class="t-body-m c3">${MONTH}월 실적</div>
          <div class="perf-big">${money(p.recognized, 't-amount-l perf-amt42')}${p.target && p.thresholds.length <= 1 ? html`<span class="t-body-l c3">/ ${won(p.target)}원</span>` : ''}</div>
          ${p.noTarget ? html`<div class="t-body-m c2 perf-free">실적 조건 없이 쓴 만큼 혜택을 받아요</div>` : html`
            <div class="perf-gauge">${p.thresholds.length > 1 ? stepper(s, 'd', p, true) : bar(s, 'd', p)}</div>
            <div class="perf-state">
              <span class="${cx('t-title-s', p.achieved || p.reachedThreshold ? 'cs' : 'c2')}">${p.achieved ? '달성' : p.reachedThreshold ? `${P.manLabel(p.reachedThreshold)} 달성` : '미달성'}</span>
              ${!p.achieved ? html`<span class="t-body-m c2">${p.reachedThreshold ? `다음 단계까지 ${won(p.remaining)}원 남음` : `${won(p.remaining)}원 남음`}</span>` : ''}
            </div>`}
        </div>
        ${a ? verdictSection(s, c, p, a, name) : ''}
        ${ladderSection(c, p, a)}
      </div>`;
  },
  rendered: runFills,
  act: { calc(s) { s.set({ calc: !s.state.calc }); } },
};
route('cardPerf', detailDef);
route('cardPerfLotte', { ...detailDef, id: 'R-02b', label: '카드 실적 롯데', demo: { card: 13 } });
route('cardPerfDone', { ...detailDef, id: 'R-02c', label: '카드 실적 신한 달성', demo: { card: 15 } });
route('perfBasis', { ...detailDef, id: 'R-03', label: '계산 근거 톡톡' });

/** 더 써야 할까요? — 답 한 줄 + 이유 + '어떻게 계산했나요?' */
function verdictSection(s, c, p, a, name) {
  const expected = P.expectedThreshold(c, a.projected);
  const [title, body] = P.verdict(a, P.clipName(name), p.reachedThreshold);
  return html`<div class="section">
    <div class="sec-title">더 써야 할까요?</div>
    <div class="t-title-l">${title}</div>
    <div class="t-body-l c2 perf-why">${body}</div>
    <div class="perf-calc">${expand(s.state.calc, 'calc', '어떻게 계산했나요?', '접기')}</div>
    ${s.state.calc ? html`<div class="perf-calc-rows">
      <div class="kv sm"><div class="k"><div class="row" style="gap:6px">${a.month}월 예상 합계<span class="est" style="margin-left:0">예측</span></div></div><div class="v">${won(a.projected)}원</div></div>
      <div class="kv sm"><div class="k">혜택 조건</div><div class="v">${P.manLabel(expected ?? a.target)} 이상</div></div>
    </div>` : ''}
  </div>`;
}

/** 다음 달 혜택 — 단계마다 'n만 원 이상 쓰면 · 월 최대 n원'. 혜택 이름은 처음 생기는 단계에만 */
function ladderSection(c, p, a) {
  const tiers = P.tiers(c);
  if (p.noTarget || !tiers.length) return '';
  const expected = p.pending && a ? P.expectedThreshold(c, a.projected) : null;
  const next = tiers.find(t => t.threshold > p.recognized)?.threshold ?? null;
  let prev = null;
  const rows = tiers.map(t => {
    const r = { ...t, achieved: p.recognized >= t.threshold, next: t.threshold === next, newBenefit: t.benefit !== prev ? t.benefit : null };
    prev = t.benefit;
    return r;
  });
  const names = [...new Set(rows.map(r => r.newBenefit).filter(Boolean))];
  const onlyBenefit = names.length === 1 && rows.length > 1 ? names[0] : null;
  return html`<div class="section">
    <div class="sec-title">${MONTH % 12 + 1}월 혜택</div>
    ${onlyBenefit ? html`<div class="t-title-s c1 perf-only">${onlyBenefit}</div>` : ''}
    ${rows.map(r => {
      const keyTag = r.achieved ? tag('받아요', 'success')
        : r.threshold === expected ? tag('달성 예상', 'primary')
          : r.next && expected == null && rows.length > 1 ? tag('다음 단계', 'primary') : '';
      const strong = r.achieved || r.next || (expected != null && r.threshold <= expected);
      return html`<div class="kv perf-lad">
        <div class="k"><div class="row" style="gap:6px">${r.label} 쓰면${keyTag}</div>${r.newBenefit && !onlyBenefit ? html`<div class="ks">${r.newBenefit}</div>` : ''}</div>
        <div class="${cx('v', !strong && 'c3')}">${r.amount ? `월 최대 ${won(r.amount)}원` : ''}</div>
      </div>`;
    })}
  </div>`;
}
