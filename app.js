function textLink(label, href, className) {
  const link = element('a', className, label);
  link.href = href;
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

function caseParagraph(text) {
  const paragraph = element('p');
  text.split('`').forEach((part, index) => {
    paragraph.append(index % 2 ? element('code', '', part) : part);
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

function branchingFlow({ steps, branches }) {
  const diagram = element('figure', 'branch-flow');
  diagram.append(element('figcaption', '', '저장 후보 확인 후 처리 흐름'), flowSteps(steps));
  const routes = element('ul', 'flow-branches');
  routes.setAttribute('role', 'list');
  for (const branch of branches) {
    const route = element('li', 'flow-branch');
    route.append(element('strong', 'flow-branch-label', branch.label));
    route.append(flowSteps(branch.steps.map(label => ({ label }))));
    if (branch.metrics) {
      const result = element('div', 'flow-result');
      result.append(element('p', '', branch.result), element('strong', '', branch.metrics));
      route.append(result);
    }
    routes.append(route);
  }
  diagram.append(routes);
  return diagram;
}

function caseFeature(study, project) {
  const feature = element('section', 'case-feature');
  const copy = element('div', 'case-feature-copy');
  const heading = element('h5', '', study.title);
  heading.id = `${project.id}-feature-title`;
  feature.setAttribute('aria-labelledby', heading.id);
  copy.append(heading, flowSteps(study.steps), element('p', 'flow-explanation', study.explanation));
  feature.append(copy, caseFigure(project.name, study.figure));
  return feature;
}

function caseStudy(study, project, nested = false) {
  const section = element('section', 'case-study');
  section.id = study.id;
  const heading = element(nested ? 'h5' : 'h4', nested ? 'case-subtitle' : 'case-title', study.title);
  heading.id = `${study.id}-title`;
  section.setAttribute('aria-labelledby', heading.id);
  if (study.category) section.append(element('p', 'case-category', study.category));
  section.append(heading);
  if (study.summary) section.append(element('p', 'case-summary', study.summary));
  if (study.feature) section.append(caseFeature(study.feature, project));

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
  if (study.flow) body.append(branchingFlow(study.flow));
  for (const part of study.sections ?? []) {
    const subsection = element('div', 'case-subsection');
    subsection.append(element('h5', '', part.title));
    for (const paragraph of part.paragraphs) subsection.append(caseParagraph(paragraph));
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
    for (const child of study.cases) subcases.append(caseStudy(child, project, true));
    body.append(subcases);
  }
  if (study.links) body.append(linksList(study.links));
  return section;
}

function projectArticle(project) {
  const article = element('article', `project project-${project.group}`);
  article.id = project.id;

  const intro = element('header', 'project-intro');
  const heading = element('h3', '', project.name);
  heading.id = `${project.id}-title`;
  article.setAttribute('aria-labelledby', heading.id);
  intro.append(heading, element('p', 'project-description', project.description));

  const metadata = element('dl', 'project-meta');
  const fields = [
    ['기간', project.period], ['팀 규모', project.team], ['역할', project.role],
    ['주요 기여', project.contribution, 'project-contribution']
  ];
  for (const [label, value, className] of fields) {
    const row = element('div', className);
    row.append(element('dt', '', label), element('dd', value ? '' : 'unconfirmed', value ?? '미확인'));
    metadata.append(row);
  }
  const stack = element('ul', 'tags');
  stack.setAttribute('aria-label', '주요 기술');
  for (const technology of project.stack) stack.append(element('li', '', technology));
  intro.append(metadata, stack);

  const lead = element('div', 'project-lead');
  lead.append(intro, projectGallery(project));
  article.append(lead);

  const narrative = element('div', 'project-narrative');
  const cases = element('div', 'cases');
  for (const study of project.cases) cases.append(caseStudy(study, project));
  narrative.append(cases);
  if (project.links) narrative.append(linksList(project.links));
  article.append(narrative);
  return article;
}

const projectGroups = {
  featured: document.querySelector('#featured-projects'),
  design: document.querySelector('#design-project'),
  other: document.querySelector('#other-projects')
};
const projectNav = document.querySelector('#project-nav');
for (const project of projects) {
  projectGroups[project.group].append(projectArticle(project));
  projectNav.append(textLink(project.name, `#${project.id}`));
}

function revealHashTarget() {
  const target = document.getElementById(location.hash.slice(1));
  const details = target instanceof HTMLDetailsElement ? target : target?.querySelector(':scope > .case-details');
  if (details) details.open = true;
}

window.addEventListener('hashchange', revealHashTarget);
revealHashTarget();
window.addEventListener('load', () => {
  const target = document.getElementById(location.hash.slice(1));
  if (target?.closest('.project')) target.scrollIntoView();
}, { once: true });

const filters = document.querySelector('.filters');
const filterButtons = [...filters.querySelectorAll('button')];
const skillList = document.querySelector('#skill-list');
const skillItems = [...skillList.children];
const skillStatus = document.querySelector('#skill-status');
const skillToggle = document.querySelector('#skill-toggle');
const skillToggleLabel = skillToggle.querySelector('.skill-toggle-label');
const additionalSkills = skillItems.filter((item) => !item.hasAttribute('data-preview'));
const peekSkills = additionalSkills.slice(0, 3);
peekSkills.forEach((item, index) => { item.dataset.peek = String(index + 1); });
let selectedFilter = filterButtons[0];
let showAllSkills = false;

function updateSkillList(announce = true) {
  const category = selectedFilter.dataset.filter;
  const isAll = category === 'all';
  const isCollapsed = isAll && !showAllSkills && peekSkills.length > 0;
  skillList.classList.toggle('is-collapsed', isCollapsed);
  let visibleCount = 0;
  for (const item of skillItems) {
    const visible = isAll ? showAllSkills || item.hasAttribute('data-preview') : item.dataset.category === category;
    item.hidden = !visible;
    if (visible) visibleCount++;
  }
  for (const item of peekSkills) item.inert = isCollapsed;
  skillToggle.hidden = !isAll || additionalSkills.length === 0;
  skillToggle.setAttribute('aria-expanded', String(isAll && showAllSkills));
  skillToggleLabel.textContent = showAllSkills ? '기술 스택 접기' : '기술 스택 더보기';
  if (announce) skillStatus.textContent = `${selectedFilter.textContent} 기술 ${visibleCount}개 표시`;
}

filters.addEventListener('click', (event) => {
  const selected = event.target.closest('button[data-filter]');
  if (!selected) return;
  selectedFilter.setAttribute('aria-pressed', 'false');
  selectedFilter = selected;
  selectedFilter.setAttribute('aria-pressed', 'true');
  updateSkillList();
});
skillToggle.addEventListener('click', () => {
  showAllSkills = !showAllSkills;
  updateSkillList();
  if (!showAllSkills) skillToggle.scrollIntoView({ block: 'nearest' });
});
updateSkillList(false);
filters.hidden = false;
