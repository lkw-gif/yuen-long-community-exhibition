import { local } from './language.js';

export function mountFullscreen(stage, button, label, outside) {
  let expanded = false;
  let pending = false;
  let orientationLocked = false;
  const touch = matchMedia('(any-pointer: coarse)');
  const previousInert = new Map();
  const active = () => expanded || document.fullscreenElement === stage;

  function refresh() {
    const open = active();
    stage.dataset.fullscreen = String(open);
    button.setAttribute('aria-pressed', String(open));
    if (!open && orientationLocked) {
      screen.orientation.unlock?.();
      orientationLocked = false;
    }
    label.textContent = open ? local('離開全畫面', 'Exit full screen') : local('全畫面', 'Full screen');
  }

  function setExpanded(open) {
    expanded = open;
    document.documentElement.classList.toggle('exhibition-expanded', open);
    stage.classList.toggle('is-expanded', open);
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
      else if (document.fullscreenElement === stage) await document.exitFullscreen();
      else if (document.fullscreenEnabled && stage.requestFullscreen) {
        try {
          await stage.requestFullscreen();
        } catch {
          setExpanded(true);
        }
      } else setExpanded(true);

      if (document.fullscreenElement === stage && touch.matches && screen.orientation?.lock) {
        // Safari and some embedded browsers rely on the device's own rotation.
        try {
          await screen.orientation.lock('landscape');
          orientationLocked = true;
        } catch {}
      }
    } finally {
      pending = false;
      refresh();
    }
  });
  document.addEventListener('fullscreenchange', refresh);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !expanded || stage.querySelector('dialog[open]')) return;
    event.preventDefault();
    setExpanded(false);
    button.focus({ preventScroll: true });
  });
  refresh();
}
