const hyanghaeFlows = {
  all: {
    label: '전체 보기',
    detail: 'EC2 한 대가 웹과 API를 제공했습니다. 이미지는 S3·CloudFront에서 제공하고, 배포는 Jenkins, 운영 지표와 로그는 Grafana Cloud로 이어졌습니다.',
    contribution: '서버 구성, 배포 자동화, 이미지 제공, 운영 로그·메트릭 수집을 전담했습니다.'
  },
  service: {
    label: '서비스 요청',
    detail: 'HTTPS 요청을 받은 Nginx는 팀 프런트엔드의 정적 빌드 파일을 제공하고, API 요청은 Spring Boot로 전달했습니다. 백엔드는 PostgreSQL·Redis와 통신하고 필요할 때 팀의 FastAPI 자연어 추천을 호출했습니다.',
    contribution: 'Nginx의 정적 파일 제공과 API 전달을 구성하고, Compose 내부 서비스의 외부 직접 접근을 제한했습니다. 진열대 개인화 추천은 Spring Boot에서 구현했습니다.'
  },
  images: {
    label: '이미지',
    detail: '업로드는 Spring Boot에서 비공개 S3로 보냈습니다. 조회는 사용자가 CloudFront에 요청하고, CloudFront가 원본이 필요할 때 S3에 접근했습니다.',
    contribution: 'S3에 이미지를 저장하고 CloudFront로 제공하는 경로를 구성했습니다.'
  },
  deploy: {
    label: '배포',
    detail: 'Jenkins가 GitLab 변경을 주기적으로 확인했습니다. develop은 빌드·테스트를 실행했고, master는 이미지 빌드, 백엔드·AI Compose 배포, 프런트 정적 파일 배포와 상태 확인까지 실행했습니다.',
    contribution: '브랜치별 Jenkins 파이프라인과 운영 환경 배포 절차를 구성했습니다.'
  },
  monitor: {
    label: '모니터링',
    detail: 'Actuator·Micrometer 메트릭은 Alloy를 거쳐 Grafana Cloud로 보냈습니다. Spring Boot 표준 출력은 Docker 로그로 남고, Alloy가 이를 수집해 Grafana Cloud의 Loki로 보냈습니다. 도면에서 Alloy는 수집 흐름에 배치했습니다.',
    contribution: '메트릭 수집과 애플리케이션 로그 전송을 연결해 운영 상태를 확인할 수 있게 구성했습니다.'
  }
};

const hyanghaeNodes = [
  // 이름과 설명, 데스크톱과 모바일의 [x, y, 너비, 높이]
  ['user', '사용자', '브라우저', [25, 140, 132, 62], [20, 43, 136, 53]],
  ['gitlab', 'GitLab', '소스 저장소', [25, 334, 132, 62], [20, 130, 135, 52]],
  ['nginx', 'Nginx', '팀 프런트 정적 파일', [232, 146, 150, 62], [29, 263, 129, 59]],
  ['jenkins', 'Jenkins', '빌드 · 테스트 · 배포', [232, 334, 150, 62], [184, 263, 126, 59]],
  ['spring', 'Spring Boot', '백엔드 API · 개인화 추천', [455, 196, 156, 66], [41, 405, 165, 59]],
  ['postgres', 'PostgreSQL', '운영 데이터', [664, 186, 166, 53], [42, 514, 113, 53]],
  ['redis', 'Redis', '인메모리 저장소', [664, 267, 166, 53], [181, 514, 128, 53]],
  ['fastapi', 'FastAPI', '팀 자연어 AI', [664, 348, 166, 61], [226, 405, 83, 59]],
  ['docker', 'Docker 로그', '백엔드 표준 출력', [455, 586, 147, 60], [28, 679, 124, 54]],
  ['cloudfront', 'CloudFront', '이미지 조회', [918, 49, 166, 58], [185, 43, 136, 53]],
  ['s3', '비공개 S3', '이미지 원본 저장', [918, 163, 166, 65], [185, 130, 136, 52]],
  ['alloy', 'Alloy', '로그 · 메트릭 수집', [656, 551, 153, 68], [180, 679, 130, 54]],
  ['grafana', 'Grafana Cloud', '메트릭', [918, 527, 166, 58], [26, 790, 143, 57]],
  ['loki', 'Loki', 'Grafana Cloud 로그', [918, 607, 166, 58], [183, 790, 127, 57]]
];

const hyanghaeBoundaries = [
  ['host', 'EC2 단일 호스트', [208, 116, 672, 377], [10, 225, 322, 386]],
  ['compose', 'Docker Compose', [422, 154, 437, 320], [24, 367, 298, 224]],
  ['external', '이미지 제공 · AWS', [899, 17, 204, 238], [176, 11, 156, 184]],
  ['collector', '모니터링 수집 경로', [208, 513, 895, 172], [10, 628, 322, 239]]
];

const hyanghaeEdges = [
  // 분류, 출발·도착 노드, 데스크톱과 모바일 경로, 필요한 화살표 라벨
  ['service', 'user', 'nginx', 'M157 171 H197 V177 H232', 'M87 96 V105 H16 V279 H29', ['HTTPS', 164, 161], ['HTTPS', 23, 215]],
  ['service', 'nginx', 'spring', 'M382 177 H410 V229 H455', 'M98 322 V348 H176 V405', ['API', 422, 220], ['API', 118, 342]],
  ['service', 'spring', 'postgres', 'M611 217 H639 V212 H664', 'M95 464 V514'],
  ['service', 'spring', 'redis', 'M611 232 H632 V293 H664', 'M190 464 V501 H240 V514'],
  ['service', 'spring', 'fastapi', 'M611 246 H624 V378 H664', 'M206 447 H226'],
  ['images', 'user', 'cloudfront', 'M88 140 V78 H918', 'M156 69 H185', ['이미지 조회', 472, 68]],
  ['images', 'cloudfront', 's3', 'M1001 107 V163', 'M252 96 V130', ['원본 조회 시', 1009, 141], ['원본 조회 시', 259, 115]],
  ['images', 'spring', 's3', 'M598 196 V138 H892 V195 H918', 'M206 420 H214 V399 H320 V197 H263 V182', ['업로드', 746, 131], ['업로드', 274, 212]],
  ['deploy', 'jenkins', 'gitlab', 'M232 365 H157', 'M246 263 V216 H82 V182', ['주기적 확인', 162, 353], ['주기적 확인', 107, 209]],
  ['deploy', 'jenkins', 'nginx', 'M280 334 V208', 'M184 293 H158', ['정적 파일 배포', 290, 271]],
  ['deploy', 'jenkins', ['compose', 'spring', 'fastapi'], 'M382 388 H403 V445 H422', 'M247 322 V367', ['백엔드·AI 배포', 433, 459], ['배포', 254, 341]],
  ['monitor', 'spring', 'docker', 'M517 262 V586', 'M56 464 V480 H34 V574 H17 V666 H87 V679', ['표준 출력', 527, 340]],
  ['monitor', 'spring', 'alloy', 'M593 262 V570 H656', 'M136 464 V490 H169 V695 H180', ['Actuator · Micrometer', 605, 539], ['Actuator · Micrometer', 174, 663]],
  ['monitor', 'docker', 'alloy', 'M602 616 H631 V602 H656', 'M152 713 H180'],
  ['monitor', 'alloy', 'grafana', 'M809 571 H862 V556 H918', 'M217 733 V759 H98 V790', ['메트릭', 863, 548]],
  ['monitor', 'alloy', 'loki', 'M809 600 H861 V635 H918', 'M267 733 V790', ['로그', 869, 627]]
];

function architectureSvgElement(tag, attributes, content) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  if (content) node.textContent = content;
  return node;
}

function drawHyanghaeArchitecture(svg, compact) {
  const layout = compact ? 1 : 0;
  svg.setAttribute('viewBox', compact ? '0 0 342 877' : '0 0 1120 700');
  const title = architectureSvgElement('title', {}, '향해 운영 인프라 구성도');
  const directions = Object.values(hyanghaeFlows).slice(1).map(flow => flow.detail).join(' ');
  const description = architectureSvgElement('desc', {}, directions);
  const markers = architectureSvgElement('defs', {});
  for (const flow of Object.keys(hyanghaeFlows).slice(1)) {
    const marker = architectureSvgElement('marker', {
      id: `hyanghae-arrow-${flow}`, markerWidth: 8, markerHeight: 8, refX: 7.5, refY: 4,
      orient: 'auto', markerUnits: 'userSpaceOnUse', 'data-route': flow
    });
    marker.append(architectureSvgElement('path', { d: 'M0 0 L8 4 L0 8 Z' }));
    markers.append(marker);
  }
  svg.replaceChildren(title, description, markers);

  for (const [kind, label, ...positions] of hyanghaeBoundaries) {
    const [x, y, width, height] = positions[layout];
    svg.append(
      architectureSvgElement('rect', { class: `architecture-boundary ${kind}`, 'data-node': kind, x, y, width, height, rx: 12 }),
      architectureSvgElement('text', { class: 'architecture-boundary-label', x: x + 14, y: y + 21 }, label)
    );
  }

  for (const [flow, , , widePath, compactPath, wideLabel, compactLabel] of hyanghaeEdges) {
    const path = compact ? compactPath : widePath;
    const label = compact ? compactLabel : wideLabel;
    const edge = architectureSvgElement('g', { class: 'architecture-edge', 'data-route': flow });
    edge.append(architectureSvgElement('path', { d: path, 'marker-end': `url(#hyanghae-arrow-${flow})` }));
    if (label) {
      const [text, x, y] = label;
      edge.append(architectureSvgElement('text', { x, y }, text));
    }
    svg.append(edge);
  }

  for (const [id, label, detail, ...positions] of hyanghaeNodes) {
    const [x, y, width, height] = positions[layout];
    const card = architectureSvgElement('g', { class: 'architecture-node', 'data-node': id });
    card.append(
      architectureSvgElement('rect', { x, y, width, height, rx: 9 }),
      architectureSvgElement('text', { class: 'architecture-node-title', x: x + width / 2, y: y + height / 2 - 2 }, label),
      architectureSvgElement('text', { class: 'architecture-node-detail', x: x + width / 2, y: y + height / 2 + 16 }, detail)
    );
    svg.append(card);
  }
}

function hyanghaeArchitecture() {
  const section = element('section', 'architecture');
  section.id = 'hyanghae-infrastructure';
  const heading = element('h2', 'project-case-group-title', '서비스 인프라 설계 및 구축');
  heading.id = 'hyanghae-infrastructure-title';
  section.setAttribute('aria-labelledby', heading.id);
  const introduction = element('p', 'architecture-intro', '당시 작업 기록을 바탕으로 EC2 한 대의 운영 구조를 재구성했습니다. 서비스 요청, 이미지 제공, 배포, 모니터링 경로를 살펴볼 수 있습니다.');
  const controls = element('div', 'architecture-controls');
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', '구성도 경로 보기');
  const svg = architectureSvgElement('svg', { class: 'architecture-diagram', role: 'img' });
  const panel = element('div', 'architecture-panel');
  panel.id = 'hyanghae-infrastructure-detail';
  panel.setAttribute('aria-live', 'polite');
  const panelTitle = element('h3', '', '전체 보기');
  const detail = element('p');
  const personal = element('p');
  const contribution = element('span');
  personal.append(element('strong', '', '직접 구축'), ' ', contribution);
  panel.append(panelTitle, detail, personal);
  const viewport = window.matchMedia('(max-width: 60rem)');
  let selected = 'all';

  function highlight() {
    const activeEdges = hyanghaeEdges.filter(([flow]) => flow === selected);
    const activeNodes = new Set(activeEdges.flatMap(([, from, to]) => [from, to].flat()));
    for (const edge of svg.querySelectorAll('.architecture-edge')) {
      edge.classList.toggle('is-muted', selected !== 'all' && edge.dataset.route !== selected);
    }
    for (const card of svg.querySelectorAll('[data-node]')) {
      card.classList.toggle('is-current', selected !== 'all' && activeNodes.has(card.dataset.node));
    }
    svg.dataset.view = selected;
  }

  function select(key) {
    selected = key;
    for (const button of controls.children) button.setAttribute('aria-pressed', String(button.dataset.route === key));
    const { label, detail: description, contribution: personalWork } = hyanghaeFlows[key];
    panelTitle.textContent = label;
    detail.textContent = description;
    contribution.textContent = personalWork;
    highlight();
  }

  for (const [key, flow] of Object.entries(hyanghaeFlows)) {
    const button = element('button', 'architecture-toggle');
    button.type = 'button';
    button.dataset.route = key;
    button.setAttribute('aria-controls', panel.id);
    const check = element('span', 'architecture-check', '✓');
    check.setAttribute('aria-hidden', 'true');
    button.append(check, flow.label);
    button.addEventListener('click', () => select(key));
    controls.append(button);
  }
  function draw() {
    drawHyanghaeArchitecture(svg, viewport.matches);
    highlight();
  }
  draw();
  viewport.addEventListener('change', draw);
  select('all');
  section.append(heading, introduction, controls, svg, panel);
  return section;
}
