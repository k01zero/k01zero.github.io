// 시작점 — 기능 모듈을 모두 불러오고, 휴대폰 화면 크기를 맞추고, 옆 패널을 잇습니다.
import { boot, nav, routes, ui, onNavigate } from './core.js';
import { ONE_WON_CODE } from './data/auth.js';
import { won } from './fmt.js';
import { user } from './store.js';

const params = new URLSearchParams(location.search);
const clip = ['home', 'buy', 'perf', 'pay'].includes(params.get('clip')) ? params.get('clip') : null;
if (clip) document.documentElement.classList.add('clip');
if (params.has('bare')) document.body.classList.add('bare');

// 기능별 화면 — 하나가 아직 없거나 오류가 나도 나머지는 돌아가게 따로 불러옵니다
const MODULES = ['home', 'forecast', 'buycheck', 'payment', 'perf', 'report', 'my', 'auth', 'link'];
const results = await Promise.allSettled(MODULES.map(m => import(`./screens/${m}.js`)));
results.forEach((r, i) => { if (r.status === 'rejected' && !/Failed to fetch|Cannot find|404|error loading/i.test(String(r.reason))) console.error(`[${MODULES[i]}]`, r.reason); });

const vp = document.getElementById('vp');
const screen = document.getElementById('screen');
function fit() {
  const k = screen.clientWidth / 412;
  ui.scale = k;
  vp.style.transform = `scale(${k})`;
}
new ResizeObserver(fit).observe(screen);
fit();

const guides = {
  home: ['홈', '야무 프로젝트에서 결제와 가상 구매의 카드 혜택 계산·추천 엔진을 구현했습니다. 여기서는 그 서비스 흐름을 체험할 수 있습니다.'],
  payCode: ['결제 코드', '샘플 결제 코드가 표시되면 약 3초 후 결제 요청 확인 화면으로 자동으로 넘어갑니다.'],
  cancelCode: ['취소 코드', '샘플 거래의 취소에 사용하는 모의 코드입니다.'],
  payProcessing: ['모의 승인 중', '선택한 카드로 승인 절차를 재현하고 있습니다.'],
  payDone: ['모의 결제 결과', '샘플 결제 금액과 적용된 혜택을 확인할 수 있습니다. 실제 결제는 발생하지 않습니다.'],
  payRejected: ['모의 결제 거절', '샘플 요청의 거절 사유를 확인하고 다른 카드로 시도할 수 있습니다.'],
  paymentDetail: ['거래 상세', '샘플 거래의 결제 카드, 금액, 적용된 혜택을 확인할 수 있습니다.'],
  buyCheck: ['가상 구매 · 금액', '구매를 승인하지 않고 가상의 구매 금액과 조건으로 카드 혜택을 비교합니다.'],
  buyCheckCond: ['가상 구매 · 조건', '업종, 결제 방식, 할부 등 비교할 구매 조건을 설정합니다.'],
  buyCheckResult: ['가상 구매 · 결과', '카드별 예상 혜택과 가상 구매 후 잔액 변화를 비교할 수 있습니다.'],
  buyCheckSaved: ['가상 구매 · 계획 저장', '가상 구매 결과를 데모의 지출 계획에 반영합니다.'],
  forecast: ['잔고예보', '예정된 수입과 지출을 반영한 샘플 잔액을 날짜별로 확인할 수 있습니다.'],
  welcome: ['가입 및 로그인', '샘플 계정으로 본인 인증과 계좌 연결 흐름을 체험할 수 있습니다.'],
  accountSelect: ['계좌 선택', '연결할 샘플 계좌와 주 계좌를 선택합니다.'],
  cardRegister: ['카드 등록', '앱에 표시된 샘플 카드 정보로 카드 등록을 체험할 수 있습니다.'],
  cardAdd: ['카드 추가', '앱에 표시된 샘플 카드로 카드 추가를 체험할 수 있습니다.'],
};

const groupDescriptions = {
  '홈·알림': '샘플 계정의 알림과 카드 혜택을 확인할 수 있습니다.',
  '잔고예보·이거사도될까': '샘플 계정의 수입·지출과 예상 잔액을 살펴봅니다.',
  '실적관리': '카드별 이용 실적과 남은 혜택 한도를 확인할 수 있습니다.',
  '소비분석': '샘플 결제 내역과 소비·혜택 통계를 살펴봅니다.',
  '마이': '샘플 계정, 카드, 계좌 설정을 확인할 수 있습니다.',
  '시작·가입': '샘플 계정으로 가입 절차를 진행합니다.',
  '계좌·카드연결': '샘플 계정의 계좌와 카드를 연결하는 흐름입니다.',
};

function guideFor(screen) {
  const { name, label, group } = screen.def;
  switch (name) {
    case 'payPin':
    case 'login':
    case 'myPin':
    case 'cardStepUp':
      return [label, '샘플 간편 비밀번호로 본인 확인을 진행합니다.', `샘플 간편 비밀번호 ${user.pin}`];
    case 'payConfirm':
      return ['결제 요청과 카드 추천', `${screen.req.merchant}의 ${won(screen.req.amount)}원 모의 요청입니다. 실제 추천 엔진은 실적과 남은 한도를 반영하며, 이 화면에서는 샘플 카드별 예상 혜택을 비교할 수 있습니다.`];
    case 'buyCheckAmount':
      return guides.buyCheck;
    case 'identity':
    case 'identityFilled':
    case 'identityCode': {
      const { name, birth, carrier, phone } = routes.identityFilled.demo.draft;
      return ['모의 본인 인증', '문자 인증번호는 데모에서 자동으로 입력됩니다.', `${name} · ${birth} · ${carrier} · ${phone}`];
    }
    case 'oneWon':
    case 'oneWonFilled':
      return ['모의 계좌 인증', '샘플 입금자명 끝 네 자리로 계좌를 인증합니다.', `1원 인증번호 ${ONE_WON_CODE}`];
    case 'pinSetup':
    case 'pinSetupTyping':
    case 'pinSetupConfirm':
      return ['간편 비밀번호 설정', '샘플 비밀번호를 입력하고 같은 값으로 한 번 더 확인합니다.', `샘플 간편 비밀번호 ${screen.state.first || '135790'}`];
    default:
      return guides[name] ?? [label, groupDescriptions[group] ?? '샘플 데이터로 해당 기능을 체험할 수 있습니다.'];
  }
}

const guideTitle = document.getElementById('guideTitle');
if (guideTitle) {
  startDemo();
} else {
  // Reload older detail markup once before starting the current module.
  const fresh = new URL(location.href);
  if (fresh.searchParams.get('demo') !== 'guided') {
    fresh.searchParams.set('demo', 'guided');
    location.replace(fresh);
  }
}

function startDemo() {
  const guideText = document.getElementById('guideText');
  const guideSample = document.getElementById('guideSample');
  const byId = () => Object.values(routes).filter(d => d.id);
  if (!clip) onNavigate(screen => {
    if (!screen) return;
    const [title, description, sample = ''] = guideFor(screen);
    guideTitle.textContent = title;
    guideText.textContent = description;
    guideSample.textContent = sample;
    guideSample.hidden = !sample;
    if (screen.def.id) history.replaceState(null, '', location.search + `#${screen.def.id}`);
  });

  const TRY = {
    pay() {
      nav.jump('home');
      nav.go('payCode');
    },
    buy: () => nav.jump('buyCheck'),
  };
  document.getElementById('tries').addEventListener('click', event => {
    const button = event.target.closest('[data-try]');
    if (button) TRY[button.dataset.try]();
  });
  document.getElementById('resetBtn').addEventListener('click', () => {
    history.replaceState(null, '', location.pathname);
    location.reload();
  });

  // 시작 화면 — 주소에 #F-01처럼 번호가 있으면 그 화면부터
  const screenFromHash = () => byId().find(d => d.id === location.hash.slice(1))?.name || 'home';
  if (clip) import('./clip.js').then(m => m.runClip(clip, vp));
  else {
    boot(vp, screenFromHash());
    window.addEventListener('hashchange', () => nav.jump(screenFromHash()));
  }
}
