/* 포트폴리오 향해 페이지 맨 위에 바다를 끼워 넣을 때만 켜지는 덧붙임 (주소에 ?embed).
   팀 저장소의 코드가 아니라 포트폴리오 쪽에서 더한 파일이다. ?embed 가 없으면 아무 일도 하지 않아서
   라이브 데모(지도 화면)는 그대로다.
   - 자리표시 헤더 · 검색창 · 하단 조작 안내를 숨기고 바다 · 배 · 부표 · 카드 · 미니맵만 남긴다
     (조작 안내는 바깥 페이지의 캡션이 맡는다). 미니맵의 [확대]로 여는 해도도 그대로 쓴다
   - 휠은 배 가속 대신 바깥 페이지 스크롤로 넘긴다 · 폰에서는 세로로 밀면 페이지가 내려간다
     (해도 위의 휠만은 해도 확대 · 축소로 둔다)
   - 바깥 화면에서 벗어나면 3D 를 멈추고(PB.tour.freeze) 돌아오면 다시 흐르게 한다 */
(function () {
  if (!/[?&]embed(?:[=&]|$)/.test(location.search)) return;

  var root = document.documentElement;
  root.classList.add('pb-embed');
  // ?embed&clip=buoy | zone — 아래 '반복 재생'
  var CLIP = (location.search.match(/[?&]clip=(buoy|zone)(?:&|$)/) || [])[1] || null;
  var css = document.createElement('style');
  css.textContent =
    'html.pb-embed{--pb-header-h:0px!important;--pb-stage-min:0px!important}' +
    'html.pb-embed,html.pb-embed body{overflow:hidden}' +
    'html.pb-embed #site-header,' +
    'html.pb-embed #stage>div:has(#search-input),' +
    'html.pb-embed #stage>div:has(#drift-help){display:none!important}' +
    'html.pb-embed #mount{touch-action:pan-y!important}';
  document.head.appendChild(css);

  // 해도 판의 최대 폭을 px 로 박아 둔다. chart.js 는 판의 max-width 를 숫자로 읽어 지도 폭을 정하는데,
  // 원래 값이 calc(100% - …) 라 숫자로 안 읽혀 창 폭 전체를 쓴다 — 좁은 상자(폰)에서 지도가 판 밖으로
  // 20px 쯤 삐져나왔다. 해도의 resize 처리보다 먼저 돌도록 캡처로 붙인다
  function fitChart() {
    var p = document.getElementById('chart-panel');
    if (!p) return;
    var edge = parseFloat(getComputedStyle(root).getPropertyValue('--pb-chart-edge'));
    if (!(edge >= 0)) edge = 40;
    p.style.maxWidth = Math.max(0, root.clientWidth - 2 * edge) + 'px';
  }
  window.addEventListener('resize', fitChart, true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fitChart);
  else fitChart();

  // 바다의 휠 처리(배 가속 · 얼어 있을 때 녹이기)보다 먼저 받아 거기서 끊는다.
  // 기본 동작은 막지 않으므로 스크롤할 것이 없는 이 문서 대신 바깥 페이지가 내려간다.
  // 해도 판(#chart-stage) 위에서는 끊지 않는다 — 해도가 휠로 확대 · 축소한다
  window.addEventListener('wheel', function (e) {
    var t = e.target;
    if (t && t.closest && t.closest('#chart-stage')) return;
    e.stopImmediatePropagation();
  }, { capture: true, passive: true });

  function whenReady(fn, n) {
    var PB = window.PB;
    if (PB && PB.params && typeof PB.apply === 'function') return fn(PB);
    if ((n || 0) > 400) return;   // 20초 안에 안 열리면 포기 (바깥 페이지는 포스터를 그대로 둔다)
    setTimeout(function () { whenReady(fn, (n || 0) + 1); }, 50);
  }

  // 보이는가 — 같은 출처 iframe 안의 IntersectionObserver 는 맨 위 창의 화면을 기준으로 잰다.
  //   seen : 한 줄이라도 보임 (3D 를 녹인다) · shown : 35% 넘게 보임 (반복 재생이 다음 동작으로 넘어간다)
  var seen = true, shown = true, waiters = [];

  whenReady(function (PB) {
    PB.params.siteHeader = 0;
    PB.apply();

    if ('IntersectionObserver' in window) {
      seen = shown = false;
      new IntersectionObserver(function (entries) {
        var e = entries[entries.length - 1];
        seen = e.isIntersecting;
        shown = seen && e.intersectionRatio >= 0.35;
        if (PB.tour && typeof PB.tour.freeze === 'function') PB.tour.freeze(!seen);
        if (shown) waiters.splice(0).forEach(function (f) { f(); });
      }, { threshold: [0, 0.35] }).observe(root);
    }
    if (CLIP) runClip(PB);
  });

  // ───────── 반복 재생 (?embed&clip=buoy | ?embed&clip=zone) ─────────
  // 포트폴리오 향해 페이지의 'Interaction' · 'Zones' 칸에 녹화 영상 대신 넣는다. 가짜 마우스 커서가 실제 바다를 스스로 움직이고 누른다.
  //   buoy : 부표를 누름 → 카드 · 닮은 향수 12개가 선으로 떠오름 → 닮은 향수 위를 지나 × 로 닫음
  //   zone : 부표를 누름 → 카드의 '이 향의 해역으로' → 해역 도착 · 좌우 윙 → 커서를 좌우로 천천히 (층마다 다르게 움직임) → 닫음
  //   누름은 실제 입력과 같은 길이다 — #mount 에 pointerdown, window 에 pointerup (input.js 는 끌지 않은 누름을 고르기로 본다).
  //   커서 이동은 pointermove 로 보내서 바다의 마우스 패럴랙스 · 카드 위 진하게 하기까지 실제처럼 따라온다.
  //   사람의 누름 · 휠은 바깥 페이지가 막는다 (iframe 에 pointer-events:none). 바퀴마다 막을 덮고 다른 해역 앞으로 옮겨 다시 한다.
  //   화면에서 벗어나면 동작을 멈추고(시간도 안 셈) 3D 도 얼린다
  if (!CLIP) return;
  root.classList.add('pb-clip');
  css.textContent +=
    'html.pb-clip #minimap,html.pb-clip #visible-perfumes{display:none!important}' +
    '.pb-clip-cur{position:fixed;left:0;top:0;width:22px;height:28px;z-index:2147483646;pointer-events:none;opacity:0;' +
      'transition:opacity .25s ease;filter:drop-shadow(0 2px 3px rgba(0,0,0,.4))}' +
    '.pb-clip-cur.on{opacity:1}' +
    '.pb-clip-cur svg{display:block;width:100%;height:100%;transform-origin:3px 2px;transition:transform .12s ease}' +
    '.pb-clip-cur.down svg{transform:scale(.84)}' +
    '.pb-clip-ring{position:fixed;left:0;top:0;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;' +
      'border:2px solid rgba(255,255,255,.95);box-shadow:0 0 14px rgba(255,255,255,.55);pointer-events:none;z-index:2147483645;' +
      'animation:pbClipRing .65s cubic-bezier(.2,.7,.3,1) forwards}' +
    '@keyframes pbClipRing{from{transform:scale(.25);opacity:1}to{transform:scale(1.35);opacity:0}}' +
    '.pb-clip-veil{position:fixed;inset:0;background:#17141c;opacity:0;pointer-events:none;z-index:2147483644;transition:opacity .6s ease}' +
    '.pb-clip-veil.on{opacity:1}';

  // ── 시간 — 보이는 동안만 흐른다 ──
  function whenShown() { return shown ? Promise.resolve() : new Promise(function (r) { waiters.push(r); }); }
  // ms 동안 기다리되 안 보이는 동안은 세지 않는다. ok 를 주면 그것이 참이 되는 순간 끝 (참이면 true · 시간이 다 되면 false)
  function wait(ms, ok) {
    return new Promise(function (res) {
      var left = ms, last = performance.now();
      (function step() {
        var now = performance.now();
        if (shown) left -= now - last;
        last = now;
        if (ok && ok()) return res(true);
        if (left <= 0) return res(!ok);
        setTimeout(step, ok ? 50 : Math.max(16, Math.min(50, left)));
      })();
    });
  }
  function until(ok, ms) { return wait(ms, ok); }
  // 진행 기록 — 개발 도구에서 window.__clip 로 본다 (마지막 40줄)
  var t0 = performance.now();
  function note(s) {
    var log = window.__clip || (window.__clip = []);
    log.push(((performance.now() - t0) / 1000).toFixed(1) + ' ' + s);
    if (log.length > 40) log.shift();
  }

  // ── 커서 ──
  var cur, veil, cx = 0, cy = 0;
  function mount() { return document.getElementById('mount'); }
  function put() { cur.style.transform = 'translate(' + (cx - 3).toFixed(1) + 'px,' + (cy - 2).toFixed(1) + 'px)'; }
  function fire(type, x, y, buttons, target) {
    var el = target || document.elementFromPoint(x, y) || mount();
    el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y,
      pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: buttons }));
  }
  function appear(x, y) { cx = x; cy = y; put(); cur.classList.add('on'); fire('pointermove', x, y, 0); }
  function vanish() { cur.classList.remove('on', 'down'); }
  // to 로 미끄러짐 — to 가 함수면 매 걸음 다시 읽어 움직이는 부표를 따라간다
  function glide(to, ms) {
    var x0 = cx, y0 = cy;
    return new Promise(function (res) {
      var t = 0, last = performance.now();
      (function step() {
        var now = performance.now();
        if (shown) t += now - last;
        last = now;
        var p = Math.min(1, t / ms), e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        var q = typeof to === 'function' ? to() : to;
        if (q) {
          cx = x0 + (q[0] - x0) * e; cy = y0 + (q[1] - y0) * e;
          put();
          if (shown) fire('pointermove', cx, cy, 0);
        }
        if (p >= 1) res(); else setTimeout(step, 16);
      })();
    });
  }
  // 누름 — 물결 고리 · 커서 눌림. btn 을 주면 그 단추를 누르고, 없으면 바다(#mount)를 누른다
  async function press(btn) {
    var ring = document.createElement('i');
    ring.className = 'pb-clip-ring';
    ring.style.left = cx + 'px'; ring.style.top = cy + 'px';
    document.body.appendChild(ring);
    setTimeout(function () { ring.remove(); }, 800);
    cur.classList.add('down');
    fire('pointerdown', cx, cy, 1, btn || mount());
    await wait(110);
    fire('pointerup', cx, cy, 0, window);
    cur.classList.remove('down');
    if (btn) btn.click();
  }
  function mid(el) { var r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
  function visible(id) { var el = document.getElementById(id); return el && el.getClientRects().length && el.getBoundingClientRect().width > 0 ? el : null; }

  async function runClip(PB) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;   // 움직임 줄이기 — 흐르는 바다만
    // 해역 연출은 커서가 다 훑은 뒤에 직접 닫는다 (원래는 몇 초 머물다 스스로 걷힘)
    PB.params.zoneHold = 60;
    cur = document.createElement('div');
    cur.className = 'pb-clip-cur';
    cur.innerHTML = '<svg viewBox="0 0 22 28" aria-hidden="true"><path d="M3 2v20.2l5.1-4.6 3.5 7.9 3.4-1.5-3.4-7.7h6.9z" ' +
      'fill="#fff" stroke="#15151a" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    veil = document.createElement('div');
    veil.className = 'pb-clip-veil';
    document.body.append(veil, cur);

    // 배까지 올라와야 시작 (바깥 페이지는 그때 포스터를 걷는다)
    await until(function () { var b = PB.boot && PB.boot(); return !!(b && b.stages && b.stages.boat); }, 30000);
    var spots = CLIP === 'zone'
      ? ['FLORAL', 'AQUATIC', 'WOODY', 'GOURMAND', 'AMBER', 'GREEN', 'FRUITY', 'MUSK', 'CITRUS']
      : ['FLORAL', 'WOODY', 'AQUATIC', 'GOURMAND', 'CITRUS'];
    for (var i = -1; ; i++) {
      await whenShown();
      if (i >= 0) {   // 첫 바퀴는 처음 자리(포스터와 같은 구도) 그대로
        veil.classList.add('on');
        await wait(700);
        tidy(PB);
        sailTo(PB, spots[i % spots.length]);
        await wait(1400);   // 카메라 · 이름표가 새 자리에 자리 잡는 동안
        veil.classList.remove('on');
        await wait(500);
      } else await wait(900);
      note('바퀴 ' + i + (i >= 0 ? ' · ' + spots[i % spots.length] : ' · 처음 자리'));
      try { await (CLIP === 'zone' ? zoneScene(PB) : buoyScene(PB)); } catch (e) { console.warn('[clip]', e); }
      vanish();
      PB.tour.watch(null);
    }
  }

  // 해역 대표 향수 자리에서 뱃머리 반대쪽으로 조금 물러선 곳으로 옮긴다 — 앞을 보면 그 해역의 부표들이 보인다
  function sailTo(PB, key) {
    var map = PB.marks && PB.marks.map, an = map && PB.marks.anchorOf(key);
    if (!an) return false;
    var h = PB.nav.head;
    for (var d = 16; d >= 0; d -= 8) {
      var x = an.x + Math.sin(h) * d, z = an.z + Math.cos(h) * d;
      if (d === 0 || map.inNav(x, z, 0)) { var n = map.toNorm(x, z); return PB.startAt({ x: n[0], y: n[1] }); }
    }
    return false;
  }
  // 바퀴 사이 — 떠 있는 닮은 향수 · 해역 연출이 남아 있으면 걷는다 (Esc 와 같은 길)
  function tidy(PB) {
    if (PB.marks.focusing) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    if (PB.phase.cue.zone) PB.tour.leaveZone();
  }

  // 안내 상자에서 부표 몸통 가운데 (이름표 밑 · 밝힐 상자의 아래 끝과 이름표 아래 끝의 가운데)
  function buoyAt(PB) {
    var a = PB.tour.anchor;
    if (!a.on) return null;
    return [a.x + a.w / 2, a.hw ? (a.y + a.h + a.hy + a.hh - 8) / 2 : a.y + a.h + 12];
  }
  function labelAt(PB) { var a = PB.tour.anchor; return a.on ? [a.x + a.w / 2, a.y + a.h / 2] : null; }

  // 처음 자리에서 화면 가운데 쪽 부표 하나를 골라 누른다 — 카드가 열리면 true
  async function pickBuoy(PB, W, H) {
    appear(W * 0.86, H * 0.92);
    await wait(250);
    await glide([W * 0.62, H * 0.7], 1100);   // 커서를 따라 바다가 살짝 기운다 (마우스 패럴랙스)
    PB.tour.watch(null);
    PB.tour.watch('buoy');
    if (!await until(function () { return PB.tour.anchor.on; }, 3000)) { note('부표 못 찾음'); return false; }
    await glide(function () { return buoyAt(PB); }, 1000);
    await wait(450);
    var p = buoyAt(PB);
    if (p) { cx = p[0]; cy = p[1]; put(); }
    PB.tour.watch(null);
    await press();
    note('부표 누름');
    var ok = await until(function () { return PB.marks.focusing; }, 9000);   // 먼 부표면 배가 다가간 뒤 열린다
    note(ok ? '카드 열림' : '카드 안 열림');
    return ok;
  }

  async function buoyScene(PB) {
    var W = innerWidth, H = innerHeight;
    if (!await pickBuoy(PB, W, H)) return;
    await wait(1700);   // 카드가 열리고 닮은 향수 12개가 깊이를 두고 떠오른다
    PB.tour.watch('similar');
    if (await until(function () { return PB.tour.anchor.on; }, 2500)) {
      await glide(function () { return labelAt(PB); }, 1300);
      await wait(1300);
    }
    PB.tour.watch(null);
    await wait(900);
    var x = visible('scent-close');
    if (x) {
      await glide(function () { return mid(x); }, 900);
      await wait(300);
      await press(x);
      note('카드 닫음');
    }
    await wait(900);
    // 빈 바다를 누르면 닮은 향수들이 가라앉고 배가 그쪽으로 간다
    await glide([W * 0.64, H * 0.8], 1000);
    await wait(250);
    await press();
    note(await until(function () { return !PB.marks.focusing; }, 3000) ? '바다 누름 · 고르기 끝' : '바다 누름 · 고르기 남음');
    await wait(2200);
    await glide([W * 0.92, H * 1.04], 700);
  }

  async function zoneScene(PB) {
    var W = innerWidth, H = innerHeight;
    if (!await pickBuoy(PB, W, H)) return;
    await wait(1500);
    var b = visible('scent-sail');
    if (!b) return;
    await glide(function () { return mid(b); }, 1000);
    await wait(350);
    await press(b);
    note('해역으로 누름');
    if (!await until(function () { return !!PB.phase.cue.zone; }, 12000)) { note('해역 도착 안 함 · travel ' + PB.travel.busy); return; }   // 멀면 배가 그 해역까지 간다
    note('해역 ' + PB.phase.cue.zone);
    await glide([W * 0.5, H * 0.64], 900);
    await until(function () { return PB.phase.cue.phase === 'inspecting'; }, 6000);
    await wait(500);
    // 좌우로 천천히 — 윙 세 층이 서로 다른 양으로 움직인다 (맨뒤가 가장 많이 · 맨앞은 거의 그대로)
    await glide([W * 0.12, H * 0.56], 1900);
    await glide([W * 0.88, H * 0.6], 2900);
    await glide([W * 0.5, H * 0.62], 1600);
    await wait(500);
    PB.tour.leaveZone();
    await glide([W * 0.92, H * 1.04], 900);
    vanish();
    await until(function () { return !PB.phase.cue.zone; }, 5000);
    await wait(700);
  }
})();
