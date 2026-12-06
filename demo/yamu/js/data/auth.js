// 가입 · 계좌 · 카드 연결 가짜 데이터 — 원본 debug FakeSignupRepository · FakeBank · FakeHomeRepository(가입 첫날) 값을 옮겼습니다.
// 가입 흐름은 '방금 가입한 새 사용자'라서 store.js의 시드 사용자(김야무, 카드 6장)와 따로 진행 상태를 둡니다.
import * as store from '../store.js';

/** 시험값 — 01012345678은 가입 전 시드 사용자, 1원 숫자 1004(0000은 시간 지남 · 9999는 가입 진행 만료) */
export const SIGNUP_PHONE = '01012345678';
export const ONE_WON_CODE = '1004';
export const ONE_WON_EXPIRED = '0000';
export const ONE_WON_RESTART = '9999';
export const CODE_VALID_SECONDS = 180;   // 인증번호 3분
export const ONE_WON_VALID_SECONDS = 300; // 1원 숫자 5분
export const RESEND_AFTER_SECONDS = 60;  // 다시 받기 1분 뒤
export const SIGNUP_STEPS = 4;           // 약관 1 · 본인인증 2 · 계좌 연결 3 · 간편 비밀번호 4

/** 통신사 — Carrier */
export const CARRIERS = [['SKT', 'SKT'], ['KT', 'KT'], ['LGU', 'LG U+'], ['MVNO', '알뜰폰']];

/** 가입 때 고르는 내 명의 계좌 — FakeSignupRepository.candidates */
export const CANDIDATES = [
  { id: 'kb', bank: 'KB국민은행', bankShort: '국민은행', short: 'KB', name: 'KB국민 입출금', last4: '1234', balance: 412_000, accountId: 1 },
  { id: 'sh', bank: '신한은행', bankShort: '신한은행', short: '신한', name: '신한 주거래 통장', last4: '5678', balance: 268_000, accountId: 2 },
];
export const candidate = id => CANDIDATES.find(c => c.id === id);

/** 카드 번호 앞 12자리 — '9410 0000 0000' + 끝 4자리(README) */
export const CARD_PREFIX = '941000000000';

// 카드 7장(시드 6장 + 트래블로그) — 다른 기능이 store.cards를 바꿔도 흔들리지 않게 처음 값을 복사해 둡니다
const ALL = [...store.cards, store.newCard].map(c => ({ ...c }));
/** 카드사가 정한 출금 계좌 · 처음 나온 카드(이전 거래 없음) — FakeBank.CARDS */
const EXTRA = {
  11: { account: 'kb' }, 12: { account: 'kb' }, 13: { account: 'kb' }, 14: { account: 'kb' },
  15: { account: 'sh' }, 16: { account: 'kb' }, 17: { account: 'kb', fresh: true },
};
/** userCardId → 카드(상품 · 카드사 · 결제일 · 그림 · 출금 계좌) */
export const cardInfo = id => {
  const c = ALL.find(x => x.id === id);
  return c ? { ...c, ...EXTRA[id] } : null;
};
export const cardByLast4 = last4 => ALL.find(c => c.last4 === last4)?.id ?? null;

/** 카드 확인 오류 문장 — cardErrorMessage */
export const CARD_ERRORS = {
  '0001': '유효기간이 끝난 카드예요',
  '0002': '카드사에서 정지한 카드예요',
  '0003': '이미 등록한 카드예요',
  notFound: '등록할 수 없는 카드예요 · 본인 명의 카드인지 확인해 주세요',
  already: '이미 등록한 카드예요',
};

/** 약관 — 필수 4 · 선택 2. doc이 있으면 › 로 전문을 연다 */
export const TERMS = [
  { title: '만 14세 이상이에요', required: true },
  { title: '서비스 이용약관', required: true, doc: 'SERVICE' },
  { title: '개인정보 수집·이용', required: true, doc: 'PRIVACY' },
  { title: '전자금융거래 이용약관', required: true, doc: 'E_FINANCE' },
  { title: '마케팅 정보 수신', required: false, doc: 'MARKETING' },
  { title: '위치기반서비스 이용약관', required: false, doc: 'LOCATION' },
];

/** 약관 전문 — 원본 res/raw/terms_*.txt 그대로 (교육 과정 이름만 뺌) */
export const TERM_DOCS = {
  SERVICE: { title: '서비스 이용약관', text: `제1조 목적
이 약관은 학습 프로젝트 '야무'(이하 '서비스')를 이용할 때 서비스와 이용자가 지킬 것을 정합니다.

제2조 서비스의 성격
1. 서비스는 교육 · 시연을 위한 모의 서비스입니다. 서비스에서 일어나는 결제 · 출금 · 입금 · 청구는 실제 돈이 아니라 교육용 금융 API(시험망)의 모의 거래입니다.
2. 화면에 보이는 잔액 · 카드 혜택 · 실적 · 잔고예보 · 생활비 예측은 참고용이며, 실제 금융기관의 확정 정보가 아닙니다.

제3조 가입
1. 가입은 시연용으로 미리 등록된 사람만 할 수 있습니다.
2. 본인인증(이름 · 생년월일 · 휴대폰 번호)과 계좌 1원 인증을 마치고 간편 비밀번호를 정하면 가입이 끝납니다.

제4조 제공하는 기능
카드 · 계좌 연결, 결제 코드로 모의 결제, 결제할 때 혜택이 큰 카드 추천, 카드 실적 · 청구 조회, 예정 수입 · 지출 관리, 잔고예보, '이거 사도 될까?' 가상 구매 비교, 생활비 예측.

제5조 이용자가 지킬 것
1. 간편 비밀번호와 등록한 휴대폰을 다른 사람이 쓰지 않게 관리합니다.
2. 다른 사람의 정보로 가입하거나, 서비스를 일부러 막거나 속이는 행동을 하지 않습니다.
3. 메모 · 예정 지출 이름에 주민등록번호 · 비밀번호 같은 민감한 정보를 적지 않습니다.

제6조 서비스의 변경 · 중단
학습 프로젝트이므로 기능이 바뀔 수 있고, 프로젝트 기간이 끝나면 서비스가 종료될 수 있습니다. 모의 데이터는 시연 준비를 위해 초기화될 수 있습니다.

제7조 탈퇴
마이 화면에서 언제든 탈퇴할 수 있습니다. 탈퇴하면 연결한 계좌 · 카드와 등록한 기기를 더 이상 쓸 수 없습니다.

제8조 책임의 범위
서비스의 안내 · 추천 · 예측은 참고 정보이며, 이를 바탕으로 한 실제 금융 결정에 대해 책임지지 않습니다.

부칙
이 약관은 2026년 11월 13일부터 적용합니다.` },
  PRIVACY: { title: '개인정보 수집·이용', text: `모으는 것: 이름, 생년월일, 휴대폰 번호
쓰는 곳: 본인 확인, 같은 사람인지 확인
보관: 휴대폰 번호는 암호화해서 저장

모으는 것: 간편 비밀번호(PIN)
쓰는 곳: 로그인 · 결제 코드 열기 등 본인 확인
보관: 원래 값은 저장하지 않고 되돌릴 수 없는 형태(해시)로만 저장

모으는 것: 연결한 계좌의 은행 · 계좌번호
쓰는 곳: 잔액 조회, 1원 인증, 모의 출금 · 입금
보관: 계좌번호는 암호화해서 저장

모으는 것: 등록한 카드번호
쓰는 곳: 카드 구분, 혜택 · 실적 계산
보관: 암호화해서 저장, 화면에는 끝 4자리만. CVC는 받지 않고 유효기간은 저장하지 않음

모으는 것: 모의 결제 기록(가맹점 · 금액 · 시각 · 카드), 예정 수입 · 지출, 메모
쓰는 곳: 실적 · 청구, 잔고예보, 생활비 예측
보관: 서비스 안에서만 사용

모으는 것: 기기 정보(기기 식별값 · 이름 · 운영체제 · 인증용 공개키)
쓰는 곳: 등록한 휴대폰에서만 로그인하게 하기
보관: 공개키만 저장, 개인키는 휴대폰 밖으로 나오지 않음

보관 기간: 탈퇴할 때까지. 탈퇴하면 이름 · 휴대폰 번호 · 간편 비밀번호를 지웁니다. 재가입 확인에 필요한 일부 정보(생년월일, 확인용으로 바꾼 값 등)는 재가입을 위해 탈퇴 후 30일 동안 보관했다가 지웁니다.

다른 곳에 주는 정보: 계좌 조회 · 1원 인증 · 모의 출금 · 입금을 위해 교육용 금융 API(시험망)에 계좌 정보를 보냅니다. 그 밖의 외부에는 주지 않습니다.

모으지 않는 것: 통신사, 주민등록번호, 위치 정보, 카드 CVC.

동의하지 않을 권리: 동의하지 않을 수 있지만, 필수 정보라 동의하지 않으면 가입할 수 없습니다.` },
  E_FINANCE: { title: '전자금융거래 이용약관', text: `제1조 적용 범위
서비스의 결제 · 출금 · 입금 · 환급은 모두 모의 거래입니다. 실제 금융기관과의 전자금융거래는 일어나지 않으며, 이 약관은 모의 거래가 어떻게 처리되는지 안내합니다.

제2조 거래 방법
1. 앱에서 간편 비밀번호(또는 지문)로 본인을 확인하면 결제 코드가 나타납니다. 결제 코드는 짧은 시간만 유효하고 한 번만 쓸 수 있습니다.
2. 가맹점(모의 POS)이 결제를 요청하면 앱에서 카드를 확인하고 승인합니다. 정해진 시간 안에 승인하지 않으면 결제되지 않습니다.
3. 체크카드는 연결한 계좌에서 바로 모의 출금되고, 신용카드는 카드 결제일에 모의 청구 · 출금됩니다.

제3조 거래 기록
결제 · 취소 · 청구 기록은 앱에서 확인할 수 있으며, 서비스가 운영되는 동안 보관합니다.

제4조 오류와 정정
모의 거래에서 금액이나 상태가 이상하면 고객센터 FAQ를 확인해 주세요. 실제 돈이 오가지 않으므로 환불 · 보상은 없습니다.

제5조 접근 매체 관리
간편 비밀번호 · 등록 휴대폰을 잃어버렸거나 다른 사람이 쓴 것 같으면 다른 휴대폰에서 다시 등록하세요. 다시 등록하면 이전 휴대폰은 더 쓸 수 없습니다.` },
  MARKETING: { title: '마케팅 정보 수신', text: `동의하면 카드 혜택 · 새 기능 소식을 앱 알림으로 받을 수 있습니다.

지금 서비스는 마케팅 알림을 보내지 않습니다. 기능이 생기면 이 동의를 한 사람에게만 보냅니다.

동의하지 않아도 서비스를 쓰는 데 제한이 없고, 언제든 마이 → 알림 설정에서 바꿀 수 있습니다.` },
  LOCATION: { title: '위치기반서비스 이용약관', text: `지금 서비스는 위치 정보를 모으거나 쓰지 않습니다(앱에 위치 권한이 없음).

나중에 근처 가맹점 추천 등 위치를 쓰는 기능을 넣는다면, 그때 동의한 사람에게만 쓰고 저장 여부 · 기간을 이 약관에 적습니다.

동의하지 않아도 서비스를 쓰는 데 제한이 없습니다.` },
};

/** '제1조(목적)' · '부칙'처럼 조 · 장 · 부칙으로 시작하는 줄 — 본문 중간의 '제1조'는 아님 */
const ARTICLE = /^(제\s*\d+\s*[조장절]|부\s*칙(\s*[(<].*)?$)/;
/** 원문 → 문단. 빈 줄로 나누고, 문단 첫 줄이 조 제목이면 그 줄만 제목으로 */
export function termBlocks(text) {
  return text.replace(/\r\n/g, '\n').split(/\n\s*\n/).map(b => b.trim()).filter(Boolean).flatMap(block => {
    const nl = block.indexOf('\n');
    const first = (nl < 0 ? block : block.slice(0, nl)).trim();
    const rest = nl < 0 ? '' : block.slice(nl + 1).trim();
    return ARTICLE.test(first) ? [{ text: first, heading: true }, ...(rest ? [{ text: rest, heading: false }] : [])] : [{ text: block, heading: false }];
  });
}

/** 가입 · 연결 진행 상태 — 첫 화면에 오면 비웁니다(WelcomeViewModel.reset) */
export const signup = fresh();
function fresh() {
  return {
    terms: TERMS.map(() => false),
    draft: { name: '', birth: '', carrier: null, phone: '' },
    name: null,              // 본인인증을 마친 이름
    verified: false,         // 본인인증을 마쳤나
    notice: null,            // 본인인증부터 다시 하게 된 까닭
    accounts: [],            // 고른 계좌(1원 인증으로 연결)
    primary: null,           // 1원 받은 대표 계좌
    linked: false,           // 1원 인증을 마쳤나
    pin: null,               // 가입 때 만든 간편 비밀번호
    cards: [],               // 가입 뒤 등록한 카드 userCardId
    income: null,            // B-06 월급 { amount, day, accountId }
    dailyCost: 6_000,        // B-06 하루 생활비(제안값)
  };
}
export function resetSignup() { Object.assign(signup, fresh()); }

/** 지금 연결된 계좌(가입 중 고른 것, 없으면 KB) */
export const linkedAccounts = () => (signup.accounts.length ? signup.accounts : ['kb']).map(candidate);

/** 가입 첫날 홈 — 등록한 카드(바로 가기로 열면 톡톡 한 장) */
export const firstDayCards = () => signup.cards.length ? signup.cards : [11];

/** 다음 달 혜택 조건(이번 달 실적 / 목표) — FakePerformance 시드 */
export const CONDITIONS = { 11: [270_000, 300_000], 14: [180_000, 300_000], 16: [210_000, 300_000] };

/** 오늘 쓸 카드 — 톡톡을 등록했을 때만(FakeHomeRepository.todayCard) */
export const TODAY_CARD = { card: 11, name: 'KB국민카드', text: '스타벅스 50% · 버거 20% 할인' };
/** 할 일 — 롯데카드를 등록했을 때만(가입 첫날은 하나) */
export const FIRST_TODO = { card: 13, title: '롯데카드는 통신비만 옮기면 채워져요', tag: '실적 달성 추천' };

/** 가입 첫날 잔고예보 — 지금 잔고와 30일 안 가장 낮을 때(하루 생활비 6,000원 × 15일만큼 내려감) */
export function firstDayForecast() {
  const now = linkedAccounts().reduce((s, a) => s + a.balance, 0);
  return { now, min: now - 90_000 };
}

/** 받침이 있으면 '을', 없으면 '를' */
export function objectParticle(s) {
  const last = String(s).trimEnd().slice(-1);
  if (!last || last < '가' || last > '힣') return '를';
  return (last.charCodeAt(0) - 0xAC00) % 28 ? '을' : '를';
}

/** 월급 금액 읽기 — '280만 원' · '280만 5,000원' */
export function incomeCaption(n) {
  if (!n || n <= 0) return '';
  const man = Math.floor(n / 10_000), rest = n % 10_000;
  if (!man) return `${rest.toLocaleString('ko-KR')}원`;
  return rest ? `${man.toLocaleString('ko-KR')}만 ${rest.toLocaleString('ko-KR')}원` : `${man.toLocaleString('ko-KR')}만 원`;
}
export const monthlyDayLabel = d => d >= 31 ? '말일' : `${d}일`;

/** 쉬운 비밀번호(같은 숫자 · 연속 숫자) — AuthValidation.pin */
export function pinError(v) {
  if (!/^\d{6}$/.test(v)) return '숫자 6자리를 넣어 주세요';
  const d = [...v].map(Number);
  const same = d.every(x => x === d[0]);
  const up = d.every((x, i) => i === 0 || x === d[i - 1] + 1);
  const down = d.every((x, i) => i === 0 || x === d[i - 1] - 1);
  return same || up || down ? '쉬운 번호는 쓸 수 없어요' : null;
}

/** 본인인증 입력 규칙 — SignupValidation */
export const valid = {
  name: v => v.trim().length >= 2 && v.trim().length <= 20 ? null : '이름은 2~20자로 넣어 주세요',
  birth: v => {
    if (!/^\d{8}$/.test(v)) return '생년월일 8자리를 확인해 주세요(예: 19980101)';
    const y = +v.slice(0, 4), m = +v.slice(4, 6), d = +v.slice(6);
    const date = new Date(y, m - 1, d);
    const ok = date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d && y >= 1900 && date < new Date(2026, 10, 29);
    return ok ? null : '생년월일 8자리를 확인해 주세요(예: 19980101)';
  },
  phone: v => /^(010\d{8}|01[16789]\d{7,8})$/.test(v) ? null : '휴대폰 번호를 확인해 주세요(숫자만)',
};
