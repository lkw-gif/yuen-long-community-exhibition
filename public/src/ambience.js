import { local } from './language.js';

export function ambience(music, steps) {
  const track = new Audio();
  track.preload = 'none';
  track.loop = true;
  let ctx, taps, noise, distance = 0, lastStep = 0;
  let musicOn = false;
  let startingMusic = false;

  music.textContent = local('音樂', 'Music');
  music.title = 'Models and Photographs';
  music.onclick = async () => {
    if (startingMusic) return;
    if (musicOn) {
      musicOn = false;
      track.pause();
    } else {
      startingMusic = true;
      if (!track.src) track.src = new URL('../audio/models-and-photographs.mp3', import.meta.url).href;
      try {
        // Connect on the first tap so Safari can start the quiet background mix.
        if (window.AudioContext) {
          init();
          if (ctx.state !== 'running') ctx.resume().catch(() => {});
        }
        await track.play();
        musicOn = true;
        if (document.hidden) track.pause();
      } catch {
        musicOn = false;
      } finally {
        startingMusic = false;
      }
    }
    music.setAttribute('aria-pressed', String(musicOn));
    focusViewport(music);
  };

  function init() {
    if (ctx) return;
    ctx = new AudioContext();
    const musicGain = ctx.createGain();
    musicGain.gain.value = .24;
    ctx.createMediaElementSource(track).connect(musicGain).connect(ctx.destination);
    taps = ctx.createGain();
    taps.connect(ctx.destination);
    noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * .16), ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-6 * i / data.length);
  }

  function focusViewport(button) {
    button.closest('section').querySelector('#viewport')?.focus({ preventScroll: true });
  }

  steps.textContent = local('腳步聲', 'Steps');
  steps.disabled = !window.AudioContext;
  steps.onclick = async () => {
    init();
    await ctx.resume();
    const enabled = steps.getAttribute('aria-pressed') !== 'true';
    steps.setAttribute('aria-pressed', String(enabled));
    taps.gain.setTargetAtTime(enabled ? 1 : 0, ctx.currentTime, .045);
    focusViewport(steps);
  };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      track.pause();
      ctx?.suspend().catch(() => {});
    } else {
      ctx?.resume().catch(() => {});
      if (musicOn) track.play().catch(() => {
        musicOn = false;
        music.setAttribute('aria-pressed', 'false');
      });
    }
  });

  return walked => {
    if (!ctx || steps.getAttribute('aria-pressed') !== 'true') return;
    distance += walked;
    if (distance < .85 || ctx.currentTime - lastStep < .27) return;
    distance = 0;
    lastStep = ctx.currentTime;
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    source.buffer = noise;
    filter.frequency.value = 420 + Math.random() * 180;
    filter.Q.value = .6;
    source.connect(filter).connect(taps);
    source.start();
  };
}
