import { local } from './language.js';

// Original soft electric-piano arpeggio and filtered shoe taps, generated locally.
export function ambience(music, steps) {
  let ctx, timer, mix, taps, noise, beat = 0, distance = 0, lastStep = 0;
  const notes = [50,57,64,66,69,66,64,57,47,54,62,66,69,66,62,54,
    43,50,59,62,66,62,59,50,45,52,61,64,71,64,61,52];
  function note() {
    if (document.hidden || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator(), envelope = ctx.createGain();
    osc.frequency.value = 440 * 2 ** ((notes[beat++ % notes.length] - 69) / 12);
    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(.055, now + .09);
    envelope.gain.exponentialRampToValueAtTime(.0001, now + 3.8);
    osc.connect(envelope).connect(mix);
    osc.start(now);
    osc.stop(now + 4);
  }
  function init() {
    ctx = new AudioContext();
    mix = ctx.createGain(); mix.connect(ctx.destination);
    taps = ctx.createGain(); taps.connect(ctx.destination);
    noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * .16), ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i=0; i<data.length; i++) data[i] = (Math.random()*2-1) * Math.exp(-6*i/data.length);
  }
  for (const [button,label] of [[music,local('音樂','Music')],[steps,local('腳步聲','Steps')]]) {
    button.textContent = label;
    button.disabled = !window.AudioContext;
    button.onclick = async () => {
      if (!ctx) init();
      await ctx.resume();
      const on = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(on));
      const bus = button === music ? mix : taps;
      bus.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, .045);
      if (button === music) {
        clearInterval(timer);
        if (on) { note(); timer = setInterval(note, 820); }
      }
      button.closest('section').querySelector('#viewport')?.focus({preventScroll:true});
    };
  }
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend();
    else ctx.resume();
  });
  return walked => {
    if (!ctx || steps.getAttribute('aria-pressed') !== 'true') return;
    distance += walked;
    if (distance < .85 || ctx.currentTime - lastStep < .27) return;
    distance = 0; lastStep = ctx.currentTime;
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
    source.buffer = noise;
    filter.frequency.value = 420 + Math.random()*180;
    filter.Q.value = .6;
    source.connect(filter).connect(taps);
    source.start();
  };
}
