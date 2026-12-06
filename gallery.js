function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content) node.textContent = content;
  return node;
}

const imageViewer = document.querySelector('.image-viewer');
const viewerTitle = imageViewer.querySelector('#image-viewer-title');
const viewerStage = imageViewer.querySelector('.viewer-stage');
const viewerFooter = imageViewer.querySelector('.viewer-footer');
const viewerZoom = imageViewer.querySelector('.viewer-zoom');
const viewerClose = imageViewer.querySelector('.viewer-close');
let viewerState;

function galleryButton(text, label, className) {
  const button = element('button', className, text);
  button.type = 'button';
  if (label) button.setAttribute('aria-label', label);
  return button;
}

function projectVisual(screen, eager = false) {
  const image = element('img', 'project-screen');
  image.alt = screen.alt;
  image.width = screen.width;
  image.height = screen.height;
  image.loading = eager ? 'eager' : 'lazy';
  image.decoding = 'async';
  image.draggable = false;
  image.src = new URL(screen.src, new URL('/', location.href)).href;
  return image;
}

function galleryNavigation(move) {
  const previous = galleryButton('‹', '이전 이미지', 'gallery-arrow');
  const next = galleryButton('›', '다음 이미지', 'gallery-arrow');
  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  const count = element('span', 'gallery-count');
  const navigation = element('div', 'gallery-nav');
  navigation.append(previous, count, next);
  return { navigation, count };
}

function enableGalleryNavigation(region, move) {
  region.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    if (region === imageViewer && (!viewerState?.move || viewerStage.classList.contains('is-zoomed'))) return;
    event.preventDefault();
    move(event.key === 'ArrowLeft' ? -1 : 1);
  });
}

function updateViewerZoom(zoomed) {
  viewerStage.classList.toggle('is-zoomed', zoomed);
  viewerZoom.setAttribute('aria-pressed', String(zoomed));
  viewerZoom.textContent = zoomed ? '화면에 맞춤' : '더 확대';
  if (!zoomed) viewerStage.scrollTo(0, 0);
}

const viewerNavigation = galleryNavigation((direction) => viewerState?.move?.(direction));
const viewerCaption = element('p', 'viewer-caption');
viewerFooter.append(viewerCaption, viewerNavigation.navigation);
enableGalleryNavigation(imageViewer, (direction) => viewerState?.move?.(direction));

function showViewerSlide(project, index, move, returnFocus) {
  const screen = project.screens[index];
  viewerState = { move: project.screens.length > 1 ? move : null, returnFocus };
  viewerTitle.textContent = `${project.name} 이미지`;
  viewerStage.dataset.format = screen.ratio;
  viewerStage.replaceChildren(projectVisual(screen, true));
  updateViewerZoom(false);
  viewerCaption.textContent = screen.caption;
  viewerNavigation.count.textContent = `${index + 1} / ${project.screens.length}`;
  viewerNavigation.navigation.hidden = project.screens.length === 1;
  if (!imageViewer.open) imageViewer.showModal();
}

viewerZoom.addEventListener('click', () => updateViewerZoom(!viewerStage.classList.contains('is-zoomed')));
viewerClose.addEventListener('click', () => imageViewer.close());
imageViewer.addEventListener('click', (event) => {
  if (event.target === imageViewer) imageViewer.close();
});
imageViewer.addEventListener('close', () => {
  viewerState?.returnFocus.focus({ preventScroll: true });
  viewerState = undefined;
  viewerStage.replaceChildren();
});

for (const button of document.querySelectorAll('[data-award-photo]')) {
  button.addEventListener('click', () => {
    const image = button.querySelector('img');
    const name = button.dataset.awardPhoto;
    const screen = { ratio: 'wide', src: image.src, width: image.width, height: image.height, alt: image.alt, caption: name };
    showViewerSlide({ name, screens: [screen] }, 0, null, button);
  });
}

function projectGallery(project, { eagerFirst = false } = {}) {
  const screens = project.screens;
  const multiple = screens.length > 1;
  const gallery = element('div', multiple ? 'gallery gallery-carousel' : 'gallery gallery-single');
  gallery.setAttribute('role', 'group');
  gallery.setAttribute('aria-label', `${project.name} 이미지 갤러리`);
  const stage = element('div', 'gallery-stage');
  const caption = element('p', 'gallery-caption');
  const footer = element('div', 'gallery-footer');
  caption.setAttribute('aria-live', 'polite');
  footer.append(caption);
  gallery.append(stage, footer);

  let current = 0;
  const slides = screens.map((screen, index) => {
    const frame = element('div', 'gallery-slide');
    const button = galleryButton('', `${screen.caption} 확대 보기`, 'gallery-open');
    button.setAttribute('aria-haspopup', 'dialog');
    frame.dataset.format = screen.ratio;
    frame.append(projectVisual(screen, eagerFirst && index === 0), button);
    button.addEventListener('click', () => {
      if (index === current) openViewer();
      else select(index);
    });
    stage.append(frame);
    return { frame, button };
  });

  const controls = multiple ? galleryNavigation((direction) => select(current + direction)) : null;
  if (controls) footer.append(controls.navigation);

  function openViewer() {
    showViewerSlide(project, current, (direction) => {
      select(current + direction);
      openViewer();
    }, slides[current].button);
  }

  function select(index) {
    const focusWasOnSlide = stage.contains(document.activeElement);
    current = (index + screens.length) % screens.length;
    const next = (current + 1) % screens.length;
    const previous = (current + screens.length - 1) % screens.length;
    slides.forEach(({ frame, button }, i) => {
      let position = 'hidden';
      if (i === current) position = 'current';
      else if (i === next && (screens.length > 2 || current === 0)) position = 'next';
      else if (i === previous) position = 'previous';
      const active = i === current;
      frame.dataset.position = position;
      frame.setAttribute('aria-hidden', String(!active));
      button.tabIndex = active ? 0 : -1;
    });
    caption.textContent = screens[current].caption;
    if (controls) controls.count.textContent = `${current + 1} / ${screens.length}`;
    if (focusWasOnSlide) slides[current].button.focus({ preventScroll: true });
  }

  if (multiple) {
    enableGalleryNavigation(gallery, (direction) => select(current + direction));
    let touchStart;
    stage.addEventListener('touchstart', (event) => {
      touchStart = event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true });
    stage.addEventListener('touchend', (event) => {
      if (!touchStart || event.touches.length || !event.changedTouches.length) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - touchStart.clientX;
      const dy = touch.clientY - touchStart.clientY;
      touchStart = null;
      if (Math.abs(dx) < 38 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
      if (event.cancelable) event.preventDefault();
      select(current + (dx < 0 ? 1 : -1));
    });
    stage.addEventListener('touchcancel', () => { touchStart = null; });
  }
  select(0);
  return gallery;
}
