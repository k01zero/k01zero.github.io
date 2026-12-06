// 홈(H-01) · 알림(H-02) · 혜택 한도(H-05 / R-06) — 원본 feature/home · my/TabBell · performance/BenefitLimits
import { route, html, raw, cx, nav, bump, snack, ui } from '../core.js';
import { appbar, btn, cardImg, tag, money, expand, icon, logo } from '../ui.js';
import * as store from '../store.js';
import { won, TODAY, addDays, mdDow, daysBetween } from '../fmt.js';

// 동전 무더기는 따로 만든 모듈 — 아직 없으면 무더기 없이 그립니다
let coinsMod = null;
import('../coins.js').then(m => { coinsMod = m; }).catch(() => {});
const ready = () => coinsMod || import('../coins.js').then(m => (coinsMod = m)).catch(() => null);

// ── H-01 홈 ──
route('home', {
  id: 'H-01', label: '홈', group: '홈·알림', tab: 'home', bar: true,
  setup(s) { s.state.entered = false; },
  view(s) {
    const b = store.benefitSummary();
    const f = store.hooks.forecastBrief();
    const missed = store.missedLimits().filter(l => store.cardById(l.card));   // 해제한 카드는 빼고
    return html`
      ${appbar({ back: false, logo: true, bell: store.unreadCount() })}
      <div class="body pad-bottom home">
        <div class="greet">
          <h1 class="t-headline-s">${store.user.name}님, ${b.month}월 혜택을 모아 봤어요</h1>
          <div class="t-sub c3">${b.from}~${b.to}</div>
        </div>
        ${hero(s, b)}
        <section class="card fc">
          <h2 class="t-card-title">잔고예보</h2>
          <div class="fc-row"><span>지금 잔고</span><b class="fc-amt">${won(f.now)}원</b></div>
          <div class="fc-row"><span>30일 안 가장 낮을 때</span><b class="${cx('fc-amt', f.min < 0 ? 'ce' : 'cp')}">${won(f.min)}원</b></div>
          ${btn('잔고예보 보기', { hero: true, go: 'forecast', style: 'margin-top:11px' })}
        </section>
        <section class="card flush missed">
          <h2 class="t-card-title">놓치기 아까운 혜택</h2>
          <div class="hscroll tiles">
            ${missed.map(l => {
              const c = store.cardById(l.card);
              return html`<button class="tile" data-go="cardPerf" data-params='${raw(JSON.stringify({ card: c.id }))}'>
                ${cardImg(c, 'full')}
                <span class="t-sub c3 ellipsis">${c.name}</span>
                <span class="t-body-m ellipsis">${l.name}</span>
                <span class="t-value cp">${won(l.left)}원 남음</span>
              </button>`;
            })}
          </div>
          <div class="missed-cta">${btn('남은 혜택 모두 보기', { go: 'limits' })}</div>
        </section>
      </div>`;
  },
  rendered(s) { fitHero(s); document.fonts?.ready.then(() => s.alive && fitHero(s)); },   // 글꼴이 늦게 와도 다시 맞춤
  mounted(s) { startPile(s); },
  resume(s) {
    if (s.seen !== undefined) { s.render(); startPile(s, false); }
  },
  theme(s) { s.pile?.redraw?.(); },
  leave(s) { s.pile?.destroy?.(); },
});

function hero(s, b) {
  const pending = b.pending > 0;
  return html`
    <div class="bhero on-hero tap" data-go="benefitReport" role="button" aria-label="${b.month}월 이용 혜택 확정 ${won(b.confirmed)}원${pending ? `, ${won(b.pending)}원 혜택 예정` : ''}. 혜택 리포트 보기">
      <div class="hero-head"><span class="ttl">${b.month}월 이용 혜택</span><span class="more">자세히${raw(icon('ChevronRight', 20))}</span></div>
      <div class="hero-row">
        <div class="hero-left">
          <div class="hero-amt amount t-amount-hero" data-amount="${b.confirmed}"><span class="n">${won(s.state.entered ? b.confirmed : 0)}</span><span class="u">원</span></div>
          <div class="hero-chips"><span class="hchip">확정</span>${pending ? html`<span class="hchip dashed">${won(b.pending)}원 혜택 예정</span>` : ''}</div>
          <div class="hero-extra"></div>
        </div>
        <div class="pile"></div>
      </div>
      <div class="hero-cells">
        ${b.byType.map(t => html`<div class="hcell"><span class="t-body-s">${t.label}</span><span class="${cx('t-label-l', t.pendingOnly && 'muted')}">${t.done ? `${won(t.done)}원` : t.wait ? `${won(t.wait)}원 예정` : '0원'}</span></div>`)}
      </div>
      <i class="sheen"></i>
    </div>`;
}

/** 첫 화면에 '놓치기 아까운 혜택' 카드 머리가 48dp 보이도록 히어로를 늘림(최대 200) — 원본 heroExtra */
function fitHero(s) {
  const body = s.q('.body'), ex = s.q('.hero-extra'), missed = s.q('.missed');
  if (!body || !ex || !missed) return;
  ex.style.height = '0px';
  requestAnimationFrame(() => {
    const extra = Math.max(0, Math.min(200, body.clientHeight - 48 - missed.offsetTop));
    ex.style.height = extra + 'px';
  });
}

/** 동전이 떨어지며 금액이 0부터 오르고, 다 쌓이면 빛이 한 번 훑음 */
async function startPile(s, animate = !s.state.entered && !ui.still && !ui.noIntro) {
  const m = await ready();
  if (!s.alive) return;
  const host = s.q('.pile');
  const amt = s.q('.hero-amt .n');
  const b = store.benefitSummary();
  if (!m || !host) { if (amt) amt.textContent = won(b.confirmed); s.state.entered = true; return; }
  s.pile?.destroy?.();
  const coins = m.benefitCoins ? m.benefitCoins(b.confirmed) : m.coinCountFor(b.confirmed);   // 홈 히어로는 benefitCoins(5,000원부터 32개)
  host.style.display = coins ? '' : 'none';
  if (!coins) { amt.textContent = won(b.confirmed); s.state.entered = true; return; }
  s.pile = m.mountCoinPile(host, {
    coins, animate,
    onProgress: p => { const a = s.q('.hero-amt .n'); if (a) a.textContent = won(m.rollAmount(b.confirmed, p)); },
    onEntered: (info = {}) => {
      const first = !s.state.entered;
      s.state.entered = true;
      const a = s.q('.hero-amt .n'); if (a) a.textContent = won(b.confirmed);
      if (first && animate && info.sheen !== false) { const sh = s.q('.bhero .sheen'); sh?.classList.remove('go'); void sh?.offsetWidth; sh?.classList.add('go'); }
    },
  });
}

// ── H-02 알림 ──
const PAGE = 4;
route('notifications', {
  id: 'H-02', label: '알림', group: '홈·알림', bar: true, white: true,
  setup(s) { s.state.shown = PAGE; },
  view(s) {
    const list = store.notifications.slice(0, s.state.shown);
    const groups = [['오늘', n => n.daysAgo === 0], ['이번 주', n => n.daysAgo > 0 && n.daysAgo < 7], ['지난 알림', n => n.daysAgo >= 7]];
    const any = store.unreadCount() > 0;
    return html`
      ${appbar({ title: '알림', right: html`<button class="action-text t-label-l ${any ? 'cp' : 'c3'}" data-act="readAll" ${any ? '' : raw('aria-disabled="true"')}>모두 읽음 표시</button>` })}
      <div class="body pad-bottom noti">
        ${groups.map(([name, f]) => {
          const items = list.filter(f);
          if (!items.length) return '';
          return html`<div class="noti-group">${name}</div>${items.map((n, i) => html`
            <div class="${cx('noti-item', n.go && 'tap', i > 0 && 'line')}" data-act="open" data-id="${n.id}">
              <div class="noti-time">${!n.read ? html`<i class="dot"></i>` : ''}${when(n)}</div>
              <div class="noti-title">${n.title}</div>
              ${n.body ? html`<div class="noti-body">${n.body}</div>` : ''}
            </div>`)}`;
        })}
        ${store.notifications.length > s.state.shown ? html`<div class="center-text"><button class="btn-text link" data-act="more" style="margin-top:20px">더 보기</button></div>` : ''}
      </div>`;
  },
  act: {
    readAll(s) { if (!store.unreadCount()) return; store.notifications.forEach(n => { n.read = true; }); bump(); s.render(); snack('모든 알림을 읽음으로 표시했어요'); },
    more(s) { s.set({ shown: s.state.shown + PAGE }); },
    open(s, el) {
      const n = store.notifications.find(x => String(x.id) === el.dataset.id);
      if (!n) return;
      if (!n.read) { n.read = true; bump(); s.render(); }
      if (n.go) nav.go(n.go, n.params || {});
    },
  },
});
function when(n) {
  const d = store.notiDate(n);
  if (n.daysAgo === 0) return n.time;
  if (n.daysAgo === 1) return `어제 ${n.time}`;
  return `${mdDow(d)} ${n.time}`;
}

// ── H-05 / R-06 혜택 한도 ──
const limitsDef = {
  id: 'H-05', label: '혜택 한도', group: '홈·알림', bar: true, white: true,
  setup(s) { s.state.all = false; },
  view(s) {
    const total = store.limitsLeftTotal();
    // 카드마다 한 줄 — 남은 금액을 더하고, 임박 · 소진 태그
    const byCard = [];
    store.limits.forEach(l => {
      let r = byCard.find(x => x.card === l.card);
      if (!r) byCard.push(r = { card: l.card, left: null, status: null });
      if (l.left != null) r.left = (r.left || 0) + l.left;
      if (l.status) r.status = l.status;
    });
    const rows = s.state.all ? byCard : byCard.slice(0, 3);
    return html`
      ${appbar({ title: '혜택 한도' })}
      <div class="body pad-bottom">
        <div class="section first lim-head">
          <div class="t-body-m c2">${TODAY.getMonth() + 1}월에 아직 받을 수 있는 혜택</div>
          ${money(total, 't-amount-l cp hang-l')}
        </div>
        <div class="section">
          <div class="sec-title">카드별 남은 한도</div>
          ${rows.filter(r => store.cardById(r.card)).map(r => {
            const c = store.cardById(r.card);
            return html`<div class="list-row lim-row">${cardImg(c, 44)}<div class="main"><div class="ttl row" style="gap:6px">${c.nick}${r.status === 'NEAR_END' ? tag('임박', 'warning') : r.status === 'EXHAUSTED' ? tag('소진') : ''}</div></div><div class="val"><div class="v">${r.left == null ? '한도 없음' : `${won(r.left)}원`}</div></div></div>`;
          })}
          ${byCard.length > 3 ? expand(s.state.all, 'toggle', '모두 보기', '접기') : ''}
        </div>
      </div>`;
  },
  act: { toggle(s) { s.set({ all: !s.state.all }); } },
};
route('limits', limitsDef);
// 마이 탭에서 연 같은 화면(R-06) — 바로 가기용
route('limitsMy', { ...limitsDef, id: 'R-06', label: '남은 혜택 한도', group: '실적관리', under: 'my' });
