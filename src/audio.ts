const files = {
  rustle: '/tanweraman-leaves-rustling-2-329002.mp3',
  pop: '/oxidvideos-soft-pop-sfx-433612.mp3',
  magic: '/universfield-magic-spell-02-250240.mp3',
  paper: '/freesound_community-paper-rustle-81855.mp3',
  boom: '/alex_jauk-firework-explosion-with-echo-147321.mp3',
  celebrate: '/mixkit-multiple-fireworks-explosions-1689.wav',
};
type Sound = keyof typeof files;
const buffers: Partial<Record<Sound, AudioBuffer>> = {};
const ambient = new Audio('/soul_serenity_sounds-garden-ambience-236744.mp3');
ambient.loop = true;
ambient.volume = .22;
ambient.preload = 'none';
let context: AudioContext | undefined, master: GainNode | undefined;
let muted = false, lastShake = -Infinity, lastBoom = -Infinity;

async function load(ctx: AudioContext, name: Sound) {
  const response = await fetch(files[name]);
  if (!response.ok) return;
  buffers[name] = await ctx.decodeAudioData(await response.arrayBuffer());
}

function unlock() {
  if (muted || !window.AudioContext) return;
  if (!document.hidden && ambient.paused) void ambient.play().catch(() => {});
  if (context) {
    if (context.state !== 'running') void context.resume().catch(() => {});
    return;
  }
  try {
    const ctx = new AudioContext();
    context = ctx;
    master = ctx.createGain();
    master.connect(ctx.destination);
    void ctx.resume().catch(() => {});
    for (const name of Object.keys(files) as Sound[]) {
      void load(ctx, name).catch(() => console.warn('Audio tidak dapat dimuat:', name));
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        ambient.pause();
        void ctx.suspend().catch(() => {});
      } else if (!muted) {
        unlock();
      }
    });
  } catch {
    // A blocked audio device must not prevent login or claiming.
  }
}

function play(name: Sound, volume: number, rate = 1, lowpass = 0) {
  const ctx = context, buffer = buffers[name];
  if (!ctx || !master || !buffer || muted || document.hidden || ctx.state !== 'running') return;
  const source = ctx.createBufferSource(), gain = ctx.createGain();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  gain.gain.value = volume;
  if (lowpass) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    source.connect(filter).connect(gain);
  } else source.connect(gain);
  gain.connect(master);
  source.start();
}

export const sfx = {
  unlock,
  toggleMute() {
    muted = !muted;
    ambient.muted = muted;
    if (!muted) unlock();
    else ambient.pause();
    if (context && master) master.gain.setTargetAtTime(muted ? 0 : 1, context.currentTime, .025);
    return muted;
  },
  playShake(intensity = 1) {
    const now = performance.now();
    if (now - lastShake < 180) return;
    lastShake = now;
    play('rustle', Math.min(.72, Math.max(.3, .3 + intensity * .22)), .92 + Math.random() * .2);
  },
  playFirework(power = 1) {
    const now = performance.now();
    if (now - lastBoom < 280) return;
    lastBoom = now;
    play('boom', Math.min(.34, .24 * power), .88 + Math.random() * .26);
  },
  playLand() { play('pop', .34, .54 + Math.random() * .1, 650); },
  playPick() { play('pop', .65, 1.05); },
  playReveal() { play('magic', .72); play('celebrate', .42); },
  playScroll() { play('paper', .65); },
};
