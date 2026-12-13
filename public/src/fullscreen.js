import { local } from './language.js';

export function mountFullscreen(stage, button, label, outside) {
  const shell = stage.parentElement;
  const menu = stage.querySelector('#game-menu');
  const touch = matchMedia('(any-pointer: coarse)');
  function showMenu(open) {
    stage.dataset.menu = String(open);
    menu.setAttribute('aria-expanded', String(open));
    menu.textContent = open ? local('收起', 'Hide') : local('選單', 'Menu');
  }
  menu.onclick = () => showMenu(stage.dataset.menu !== 'true');
  let expanded = false;
  let pending = false;
  const portraitTouch = matchMedia('(any-pointer: coarse) and (orientation: portrait)');
  const previousInert = new Map();
  const active = () => expanded || document.fullscreenElement === shell;

  function refresh() {
    const open = active();
    if (stage.dataset.fullscreen !== String(open)) showMenu(false);
    stage.dataset.fullscreen = String(open);
    button.setAttribute('aria-pressed', String(open));
    stage.dataset.rotated = String(open && portraitTouch.matches);
    label.textContent = open ? local('離開全畫面', 'Exit full screen') : local('全畫面', 'Full screen');
  }

  function setExpanded(open) {
    expanded = open;
    document.documentElement.classList.toggle('exhibition-expanded', open);
    shell.classList.toggle('is-expanded', open);
    if (open) {
      for (const element of outside) {
        previousInert.set(element, element.inert);
        element.inert = true;
      }
    } else {
      for (const [element, inert] of previousInert) element.inert = inert;
      previousInert.clear();
    }
    refresh();
  }

  button.addEventListener('click', async () => {
    if (pending) return;
    pending = true;
    try {
      if (expanded) setExpanded(false);
      else if (document.fullscreenElement === shell) await document.exitFullscreen();
      else if (document.fullscreenEnabled && shell.requestFullscreen) {
        try {
          await shell.requestFullscreen({ navigationUI: 'hide' });
          if (touch.matches && screen.orientation?.lock) {
            screen.orientation.lock('landscape').catch(() => {});
          }
        } catch {
          setExpanded(true);
        }
      } else setExpanded(true);
    } finally {
      pending = false;
      refresh();
    }
  });
  portraitTouch.addEventListener('change', refresh);
  document.addEventListener('fullscreenchange', refresh);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !expanded || stage.querySelector('dialog[open]')) return;
    event.preventDefault();
    setExpanded(false);
    button.focus({ preventScroll: true });
  });
  refresh();
}
