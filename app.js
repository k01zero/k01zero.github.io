function textLink(label, href, className) {
  const link = element('a', className, label);
  link.href = href;
  if (['http:', 'https:'].includes(link.protocol) && link.origin !== location.origin) {
    link.target = '_blank';
    link.rel = 'noopener';
  }
  return link;
}

function linksList(links) {
  const list = element('ul', 'source-links');
  for (const { label, href } of links) {
    const item = element('li');
    item.append(textLink(label, href));
    list.append(item);
  }
  return list;
}

function caseFigure(projectName, screen) {
  const figure = element('figure', 'case-figure');
  const button = galleryButton('', `${screen.caption} 확대`, 'case-image-button');
  const image = projectVisual(screen);
  image.className = 'case-image';
  button.setAttribute('aria-haspopup', 'dialog');
  button.append(image);
  button.addEventListener('click', () => showViewerSlide({ name: projectName, screens: [screen] }, 0, null, button));
  figure.append(button, element('figcaption', 'gallery-caption', screen.caption));
  return figure;
}

function caseParagraph(text, highlight) {
  const paragraph = element('p');
  text.split('`').forEach((part, index) => {
    const start = highlight ? part.indexOf(highlight) : -1;
    if (index % 2) paragraph.append(element('code', '', part));
    else if (start >= 0) paragraph.append(part.slice(0, start), element('mark', 'case-highlight', highlight), part.slice(start + highlight.length));
    else paragraph.append(part);
  });
  return paragraph;
}

function flowSteps(steps) {
  const list = element('ol', 'flow-steps');
  list.setAttribute('role', 'list');
  for (const { label, note } of steps) {
    const item = element('li', note ? 'flow-step-changed' : '', label);
    if (note) item.append(element('span', 'flow-note', note));
    list.append(item);
  }
  return list;
}

function branchingFlow({ steps, branches, outcome }) {
  const diagram = element('figure', 'branch-flow');
  diagram.append(element('figcaption', 'sr-only', '저장 후보 확인 후 처리 흐름'), flowSteps(steps));
  const routes = element('ul', 'flow-branches');
  routes.setAttribute('role', 'list');
  for (const { label, action } of branches) {
    const route = element('li', 'flow-branch');
    route.append(element('strong', 'flow-branch-label', label), element('p', '', action));
    routes.append(route);
  }
  diagram.append(routes, element('p', 'flow-outcome', outcome));
  return diagram;
}

function caseMetric({ condition, value, detail }) {
  const metric = element('div', 'case-metric');
  metric.append(element('p', 'case-metric-condition', condition), element('strong', 'case-metric-value', value), element('p', 'case-metric-detail', detail));
  return metric;
}

function caseTable({ caption, columns, rows }) {
  const table = element('table', 'case-table');
  table.createCaption().textContent = caption;
  const header = table.createTHead().insertRow();
  for (const column of columns) {
    const cell = element('th', '', column);
    cell.scope = 'col';
    header.append(cell);
  }
  const body = table.createTBody();
  for (const [label, ...values] of rows) {
    const row = body.insertRow();
    const labelCell = element('th', '', label);
    labelCell.scope = 'row';
    row.append(labelCell);
    for (const value of values) row.append(element('td', '', value));
  }
  return table;
}

function caseFeature(study) {
  const feature = element('div', 'case-feature');
  feature.append(flowSteps(study.steps), element('p', 'flow-explanation', study.explanation));
  return feature;
}

function caseConcept({ caption, inputs, outcomes }) {
  const diagram = element('figure', 'case-concept');
  const steps = element('ol', 'case-concept-steps');
  steps.setAttribute('role', 'list');
  const source = element('li', 'case-concept-inputs');
  const terms = element('dl');
  for (const [label, description] of inputs) {
    const term = element('div');
    term.append(element('dt', '', label), element('dd', '', description));
    terms.append(term);
  }
  source.append(terms);
  steps.append(source);
  for (const outcome of outcomes) steps.append(element('li', 'case-concept-outcome', outcome));
  diagram.append(element('figcaption', '', caption), steps);
  return diagram;
}

function caseStudy(study, project, level = 4, nested = false) {
  const section = element('section', 'case-study');
  section.id = study.id;
  const heading = element(`h${level}`, nested ? 'case-subtitle' : 'case-title', study.title);
  heading.id = `${study.id}-title`;
  section.setAttribute('aria-labelledby', heading.id);
  section.append(heading);
  if (study.summary) {
    for (const summary of [study.summary].flat()) section.append(element('p', 'case-summary', summary));
  }
  if (study.feature) section.append(caseFeature(study.feature));

  let body = section;
  if (study.disclosure) {
    body = element('details', 'case-details');
    const toggle = element('summary');
    toggle.append(element('span', 'case-details-label', study.disclosure), element('span', 'case-details-close', '상세 접기'));
    body.append(toggle);
    section.append(body);
  }

  if (study.sequence) {
    const steps = element('ol', 'sequence');
    for (const step of study.sequence) steps.append(element('li', '', step));
    body.append(steps);
  }
  for (const paragraph of study.paragraphs ?? []) body.append(caseParagraph(paragraph));
  if (study.concept) body.append(caseConcept(study.concept));
  if (study.screens) body.append(projectGallery({ name: study.title, screens: study.screens }));
  for (const part of study.sections ?? []) {
    const subsection = element('div', 'case-subsection');
    subsection.append(element(level < 6 ? `h${level + 1}` : 'p', 'case-subheading', part.title));
    for (const paragraph of part.paragraphs ?? []) subsection.append(caseParagraph(paragraph, part.highlight));
    if (part.flow) subsection.append(branchingFlow(part.flow));
    if (part.metric) subsection.append(caseMetric(part.metric));
    if (part.table) subsection.append(caseTable(part.table));
    for (const paragraph of part.paragraphsAfter ?? []) subsection.append(caseParagraph(paragraph));
    if (part.settings) {
      const settings = element('dl', 'case-settings');
      for (const [label, value] of part.settings) {
        settings.append(element('dt', '', label), element('dd', '', value));
      }
      subsection.append(settings);
    }
    if (part.figure) subsection.append(caseFigure(project.name, part.figure));
    body.append(subsection);
  }

  if (study.cases) {
    const subcases = element('div', 'case-subcases');
    for (const child of study.cases) subcases.append(caseStudy(child, project, level + 1, true));
    body.append(subcases);
  }
  if (study.links) body.append(linksList(study.links));
  return section;
}

function projectCaseList(studies, project, level) {
  const cases = element('div', 'cases');
  for (const study of studies) cases.append(caseStudy(study, project, level));
  return cases;
}

function projectCaseSection(project, key, title) {
  const section = element('section', 'project-case-group');
  const heading = element('h2', 'project-case-group-title', title);
  heading.id = `${project.id}-${key}-title`;
  section.setAttribute('aria-labelledby', heading.id);
  section.append(heading, projectCaseList(project[key], project, 3));
  return section;
}

function demoLink(label, href, className) {
  const action = textLink(label, href, className);
  action.target = '_blank';
  action.rel = 'noopener';
  return action;
}

function projectDemos(demos, credit) {
  const block = element('div', 'project-demos');
  const actions = element('div', 'project-demo-actions');
  const sources = element('span', 'project-demo-sources');
  for (const { label, href, sourceLabel, source } of demos) {
    actions.append(demoLink(label, href, 'project-demo-link'));
    if (!source) continue;
    if (sources.childElementCount) sources.append(' · ');
    sources.append(textLink(sourceLabel, source));
  }
  if (credit) {
    if (sources.childElementCount) sources.append(' · ');
    sources.append(textLink(credit.label, credit.href));
  }
  const note = element('p', 'project-demo-note', '샘플 데이터로 동작하는 데모입니다. 팀원 김재성 님이 제작한 데모를 허락받아 사용했습니다. ');
  const reaction = element('span', '', '👍');
  reaction.setAttribute('aria-hidden', 'true');
  note.append(sources, ' ', reaction);
  block.append(actions, note);
  return block;
}

function projectIntro(article, project, level, description = project.description) {
  const intro = element('header', 'project-intro');
  const heading = element(`h${level}`, '', project.name);
  heading.id = `${article.id}-title`;
  article.setAttribute('aria-labelledby', heading.id);
  intro.append(heading, element('p', 'project-description', description));
  return intro;
}

function projectMetadata(project, includeContribution = true) {
  const metadata = element('dl', 'project-meta');
  const fields = [['기간', project.period], ['팀 규모', project.team], ['역할', project.role]];
  if (includeContribution) {
    const contributionRate = project.contributionRate == null ? null : `${project.contributionRate}%`;
    fields.push(
      ['주요 기여', project.contribution, 'project-contribution'],
      ['기여도', contributionRate, 'project-contribution-rate', '미정']
    );
  }
  for (const [label, value, className, fallback = '미확인'] of fields) {
    const row = element('div', className);
    const detail = element('dd', value ? '' : 'unconfirmed');
    if (Array.isArray(value)) {
      for (const { area, description } of value) {
        const line = element('p', 'project-contribution-line');
        line.append(element('strong', '', area), ' ', description);
        detail.append(line);
      }
    } else {
      detail.textContent = value ?? fallback;
    }
    row.append(element('dt', '', label), detail);
    metadata.append(row);
  }
  return metadata;
}

function projectTags(technologies) {
  const stack = element('ul', 'tags');
  stack.setAttribute('aria-label', '주요 기술');
  stack.setAttribute('role', 'list');
  for (const technology of technologies) stack.append(element('li', '', technology));
  return stack;
}

function projectPath(project) {
  return `/projects/${project.id}/`;
}

function projectOverview(project) {
  const article = element('article', 'project project-overview');
  article.id = `project-${project.id}`;
  const { description, points, stack } = project.overview;
  const intro = projectIntro(article, project, 3, description);
  const highlights = element('ul', 'project-overview-points');
  for (const point of points) highlights.append(element('li', '', point));
  intro.append(projectMetadata(project, false), highlights, projectTags(stack));

  const actions = element('div', 'project-overview-actions');
  const detail = textLink('프로젝트 상세 보기', projectPath(project), 'project-overview-action primary');
  detail.setAttribute('aria-label', `${project.name} 프로젝트 상세 보기`);
  actions.append(detail);
  for (const { label, href } of project.demos ?? []) {
    actions.append(demoLink(label, href, 'project-overview-action'));
  }
  const repository = project.links?.find(link => link.label === `${project.name} GitHub`);
  if (repository) actions.append(textLink('GitHub 저장소', repository.href, 'project-overview-action'));
  intro.append(actions);

  const screen = project.screens[0];
  const cover = element('figure', 'project-overview-cover');
  cover.dataset.format = screen.ratio;
  cover.append(projectVisual(screen));
  article.append(intro, cover);
  return article;
}

function projectArticle(project) {
  const article = element('article', `project project-${project.group}`);
  article.id = project.id;
  const featured = project.group === 'featured';
  const intro = projectIntro(article, project, featured ? 1 : 3);
  if (project.demos) intro.append(projectDemos(project.demos, project.demoCredit));
  intro.append(projectMetadata(project));
  if (project.stack) intro.append(projectTags(project.stack));

  if (!featured) {
    const disclosure = element('details', 'additional-disclosure');
    disclosure.append(
      element('summary', '', '사례와 화면 보기'),
      projectGallery(project),
      projectCaseList(project.cases, project, 4)
    );
    if (project.links) disclosure.append(linksList(project.links));
    article.append(intro, disclosure);
    return article;
  }

  const lead = element('div', 'project-lead');
  lead.append(intro, projectGallery(project, { eagerFirst: true }));
  for (const id of project.anchorAliases ?? []) {
    const anchor = element('span', 'project-anchor-alias');
    anchor.id = id;
    anchor.setAttribute('aria-hidden', 'true');
    article.append(anchor);
  }
  article.append(lead);
  if (project.stackGroups) {
    const stack = element('section', 'project-stack-groups');
    const stackTitle = element('h2', '', '사용 기술');
    stackTitle.id = `${project.id}-stack-title`;
    stack.setAttribute('aria-labelledby', stackTitle.id);
    const groups = element('dl');
    for (const [purpose, technologies] of project.stackGroups) {
      const group = element('div');
      group.append(element('dt', '', purpose), element('dd', '', technologies));
      groups.append(group);
    }
    stack.append(stackTitle, groups);
    article.append(stack);
  }
  if (project.id === 'hyanghae') article.append(hyanghaeArchitecture());

  const narrative = element('div', 'project-narrative');
  narrative.append(
    projectCaseSection(project, 'features', '기능 및 설계'),
    projectCaseSection(project, 'troubleshooting', '트러블슈팅')
  );
  if (project.links) narrative.append(linksList(project.links));
  article.append(narrative);
  return article;
}

const featuredProjects = projects.filter(project => project.group === 'featured');
const detailProject = featuredProjects.find(project => project.id === document.body.dataset.project);

function redirectLegacyProject() {
  const anchor = location.hash.slice(1);
  const project = featuredProjects.find(entry =>
    anchor === entry.id || anchor.startsWith(`${entry.id}-`) || entry.anchorAliases?.includes(anchor)
  );
  if (!project) return false;

  const destination = new URL(projectPath(project), location.href);
  destination.search = location.search;
  if (anchor !== project.id) destination.hash = anchor === 'yamu-card-example' ? 'yamu-benefit' : anchor;
  location.replace(destination.href);
  return true;
}

function trackHomeSection() {
  const header = document.querySelector('.site-header');
  const links = [...header.querySelectorAll('nav a')];
  const sectionIds = new Set(links.map(link => link.hash.slice(1)));
  const sections = [...document.querySelectorAll('main > section[id], footer[id]')]
    .filter(section => sectionIds.has(section.id));
  let queued = false;

  function update() {
    queued = false;
    const threshold = header.getBoundingClientRect().bottom + 56;
    const reachedBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    const current = reachedBottom ? sections.at(-1) : sections.findLast(
      section => section.getBoundingClientRect().top <= threshold
    ) ?? sections[0];
    links.forEach(link => {
      if (link.hash === `#${current.id}`) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }

  function schedule() {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(update);
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  update();
}

if (detailProject) {
  // Remove the former bottom navigation if a cached detail page still contains it.
  document.querySelector('main > .detail-switcher')?.remove();
  document.querySelector('#project-detail').append(projectArticle(detailProject));
} else if (!redirectLegacyProject()) {
  const featured = document.querySelector('#featured-projects');
  const overviewNav = document.querySelector('#project-nav');
  const additional = document.querySelector('#other-projects');
  const additionalNav = document.querySelector('#additional-project-nav');
  for (const project of projects) {
    if (project.group === 'featured') {
      featured.append(projectOverview(project));
      overviewNav.append(textLink(project.name, `#project-${project.id}`));
    } else {
      additional.append(projectArticle(project));
      additionalNav.append(textLink(project.name, `#${project.id}`));
    }
  }
  trackHomeSection();
}

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let navigationHeadingAnimation;

function revealHashTarget(target) {
  for (let disclosure = target.closest('details'); disclosure; disclosure = disclosure.parentElement.closest('details')) {
    disclosure.open = true;
  }
  const details = target instanceof HTMLDetailsElement ? target : target.querySelector(':scope > .case-details');
  if (details) details.open = true;
  target.scrollIntoView();

  navigationHeadingAnimation?.cancel();
  if (!target.matches('.project, .case-study')) return;
  const heading = target.querySelector(':scope > :is(.case-title, .case-subtitle), :scope .project-intro :is(h1, h3)');
  if (!heading) return;
  navigationHeadingAnimation = heading.animate([
    { color: 'var(--blue)' },
    { color: 'var(--blue)', offset: 1 / 3, easing: reducedMotion.matches ? 'step-end' : 'ease-out' },
    { color: getComputedStyle(heading).color }
  ], { duration: 1200 });
}

function revealCurrentHash() {
  if (!detailProject && redirectLegacyProject()) return;
  const target = document.getElementById(location.hash.slice(1));
  if (target) revealHashTarget(target);
}

window.addEventListener('hashchange', revealCurrentHash);
window.addEventListener('load', revealCurrentHash, { once: true });

const navigationToast = document.querySelector('.navigation-toast');
const detailNoticeKey = 'portfolio-detail-navigation';
let navigationToastAnimation;

function announceNavigation(target, label) {
  const project = target.closest('.project');
  const destination = project ?? target;
  const heading = document.getElementById(destination.getAttribute('aria-labelledby'));
  const name = destination.dataset.navigationLabel ?? heading?.textContent ?? (target === document.body ? '페이지 상단' : '본문');
  const place = heading ? `‘${name}’ ${project ? '프로젝트로' : '섹션으로'}` : `${name}으로`;
  const message = label === name ? '' : `‘${label}’ 링크를 선택해 `;
  navigationToast.textContent = `${message}${place} 이동했어요.`;

  navigationToastAnimation?.cancel();
  const duration = 1500;
  const animation = navigationToast.animate([
    { opacity: 1 },
    { opacity: 1, offset: 1000 / duration, easing: reducedMotion.matches ? 'step-end' : 'ease-out' },
    { opacity: 0 }
  ], { duration, fill: 'forwards' });
  navigationToastAnimation = animation;
  animation.onfinish = () => {
    if (navigationToastAnimation !== animation) return;
    navigationToast.textContent = '';
    animation.cancel();
  };
}

if (detailProject && location.hash) {
  try {
    const notice = JSON.parse(sessionStorage.getItem(detailNoticeKey));
    sessionStorage.removeItem(detailNoticeKey);
    if (notice?.destination === location.pathname + location.hash && Date.now() - notice.sentAt < 10000) {
      const target = document.getElementById(location.hash.slice(1));
      if (target) announceNavigation(target, notice.label);
    }
  } catch {
    // The link still works when browser storage is unavailable.
  }
}

document.addEventListener('click', (event) => {
  if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('a[href]:not([target]):not([download])');
  if (!link) return;
  const label = (link.getAttribute('aria-label') ?? link.textContent).trim();

  if (link.getAttribute('href').startsWith('#')) {
    const target = document.getElementById(link.hash.slice(1));
    if (!target) return;
    if (link.hash === location.hash) revealHashTarget(target);
    announceNavigation(target, label);
  } else if (!detailProject && link.hash && link.origin === location.origin && featuredProjects.some(project => projectPath(project) === link.pathname)) {
    try {
      sessionStorage.setItem(detailNoticeKey, JSON.stringify({
        destination: link.pathname + link.hash,
        label,
        sentAt: Date.now()
      }));
    } catch {
      // Navigation does not depend on the notice.
    }
  }
});
