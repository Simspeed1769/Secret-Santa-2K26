/** Moteur sonore.
 *
 *  Par défaut, tous les sons sont *synthétisés* en WebAudio : zéro fichier à
 *  télécharger, zéro licence à gérer, quelques kilo-octets de code. Une cloche FM
 *  bien réglée sonne mieux qu'un mp3 générique trouvé sur une banque de sons.
 *
 *  Howler prend le relais dès qu'un vrai jeu de sons existe : déposer les fichiers
 *  dans /public/audio/ avec un /public/audio/manifest.json de la forme
 *  `{ "door": "door.mp3", "correct": "correct.mp3" }`. Chaque entrée présente
 *  remplace la voix synthétique correspondante, sans toucher aux appels.
 *
 *  L'AudioContext n'est créé qu'au premier geste de l'utilisateur : les navigateurs
 *  mobiles refusent tout son avant cela, et un contexte suspendu consomme pour rien.
 */

import type { Howl } from 'howler';

export type SoundName =
  | 'tap'
  | 'door'
  | 'whoosh'
  | 'sparkle'
  | 'correct'
  | 'wrong'
  | 'lock'
  | 'reveal';

const STORAGE_KEY = 'forsides.audio.muted';
const MASTER_VOLUME = 0.28;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let muted = false;
let samples: Partial<Record<SoundName, Howl>> = {};
let samplesLoaded = false;

/* ------------------------------------------------------------------ état ---- */

export function isMuted(): boolean {
  return muted;
}

export function setMuted(next: boolean): void {
  muted = next;
  if (master && ctx) {
    // Rampe courte plutôt qu'une coupure sèche : un mute qui claque, ça s'entend.
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.linearRampToValueAtTime(next ? 0 : MASTER_VOLUME, ctx.currentTime + 0.08);
  }
  try {
    localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
  } catch {
    /* mode navigation privée : on garde l'état en mémoire seulement */
  }
}

export function readStoredMute(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

/** À appeler sur le premier geste utilisateur (pointerdown, touchend, clic). */
export function unlockAudio(): void {
  if (ctx) {
    if (ctx.state === 'suspended') void ctx.resume();
    return;
  }

  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return;

  ctx = new Ctor();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : MASTER_VOLUME;

  // Garde-fou : plusieurs voix simultanées ne doivent jamais saturer.
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 8;
  master.connect(comp).connect(ctx.destination);

  void loadSamples();
}

/* --------------------------------------------------- fichiers optionnels ---- */

async function loadSamples(): Promise<void> {
  if (samplesLoaded) return;
  samplesLoaded = true;
  try {
    const res = await fetch('/audio/manifest.json', { cache: 'no-cache' });
    if (!res.ok) return; // pas de manifeste : on reste en synthèse, c'est le cas normal
    const manifest = (await res.json()) as Partial<Record<SoundName, string>>;
    const { Howl: HowlCtor } = await import('howler');
    const next: Partial<Record<SoundName, Howl>> = {};
    for (const [name, file] of Object.entries(manifest)) {
      if (!file || name.startsWith('_')) continue;
      next[name as SoundName] = new HowlCtor({ src: [`/audio/${file}`], volume: MASTER_VOLUME, preload: true });
    }
    samples = next;
  } catch {
    /* manifeste absent ou illisible : la synthèse fait le travail */
  }
}

/* ------------------------------------------------------------- synthèse ---- */

function now(): number {
  return ctx ? ctx.currentTime : 0;
}

/** Une voix simple : oscillateur → enveloppe → master. */
function voice(
  type: OscillatorType,
  freq: number,
  opts: { at?: number; dur?: number; gain?: number; sweepTo?: number; detune?: number } = {},
): void {
  if (!ctx || !master) return;
  const t = now() + (opts.at ?? 0);
  const dur = opts.dur ?? 0.3;
  const peak = opts.gain ?? 0.5;

  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (opts.sweepTo) osc.frequency.exponentialRampToValueAtTime(Math.max(opts.sweepTo, 1), t + dur);
  if (opts.detune) osc.detune.value = opts.detune;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(peak, t + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  osc.connect(env).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

/** Cloche FM : un modulateur inharmonique donne le timbre métallique du carillon. */
function bell(freq: number, dur = 1.6, gain = 0.5, at = 0): void {
  if (!ctx || !master) return;
  const t = now() + at;

  const carrier = ctx.createOscillator();
  carrier.type = 'sine';
  carrier.frequency.value = freq;

  const mod = ctx.createOscillator();
  mod.type = 'sine';
  mod.frequency.value = freq * 1.41; // rapport non entier = spectre de cloche

  const modGain = ctx.createGain();
  modGain.gain.setValueAtTime(freq * 2.2, t);
  modGain.gain.exponentialRampToValueAtTime(1, t + dur * 0.6);
  mod.connect(modGain).connect(carrier.frequency);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  carrier.connect(env).connect(master);
  mod.start(t);
  carrier.start(t);
  mod.stop(t + dur);
  carrier.stop(t + dur + 0.05);
}

function getNoise(): AudioBuffer | null {
  if (!ctx) return null;
  if (!noiseBuffer) {
    const len = ctx.sampleRate * 2;
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  }
  return noiseBuffer;
}

/** Souffle filtré : la base du whoosh de l'intro et du frisson d'une porte givrée. */
function noise(opts: { dur?: number; from?: number; to?: number; gain?: number; q?: number; at?: number } = {}): void {
  if (!ctx || !master) return;
  const buffer = getNoise();
  if (!buffer) return;

  const t = now() + (opts.at ?? 0);
  const dur = opts.dur ?? 0.6;

  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = opts.q ?? 1.2;
  filter.frequency.setValueAtTime(opts.from ?? 400, t);
  filter.frequency.exponentialRampToValueAtTime(opts.to ?? 3000, t + dur);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(opts.gain ?? 0.35, t + dur * 0.35);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  src.connect(filter).connect(env).connect(master);
  src.start(t);
  src.stop(t + dur + 0.05);
}

/* ------------------------------------------------------------ partitions ---- */

const VOICES: Record<SoundName, () => void> = {
  /** Effleurement : un pizzicato très court, presque subliminal. */
  tap: () => voice('sine', 880, { dur: 0.07, gain: 0.22, sweepTo: 660 }),

  /** Ouverture d'une porte : le « clac » du bois, puis la cloche qui résonne. */
  door: () => {
    voice('sine', 110, { dur: 0.16, gain: 0.45, sweepTo: 60 });
    noise({ dur: 0.18, from: 1800, to: 400, gain: 0.16, q: 0.8 });
    bell(659.25, 1.9, 0.42, 0.06); // mi
    bell(987.77, 1.5, 0.24, 0.1); // si
  },

  /** Intro : le souffle de la neige qui s'installe. */
  whoosh: () => noise({ dur: 1.1, from: 240, to: 2600, gain: 0.3, q: 0.7 }),

  /** Éclat doré des particules : trois grains cristallins. */
  sparkle: () => {
    voice('triangle', 1567.98, { dur: 0.18, gain: 0.16 });
    voice('triangle', 2093, { dur: 0.16, gain: 0.13, at: 0.05 });
    voice('triangle', 2637, { dur: 0.14, gain: 0.1, at: 0.1 });
  },

  /** Bonne réponse : arpège majeur ascendant. */
  correct: () => {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => voice('triangle', f, { dur: 0.34, gain: 0.3, at: i * 0.075 }));
    bell(1046.5, 1.4, 0.18, 0.3);
  },

  /** Mauvaise réponse : sourd, descendant, sans humiliation sonore. */
  wrong: () => {
    voice('sine', 330, { dur: 0.28, gain: 0.32, sweepTo: 150 });
    voice('sine', 328, { dur: 0.3, gain: 0.2, sweepTo: 148, detune: -12 });
  },

  /** Porte verrouillée : deux clics de givre, un refus poli. */
  lock: () => {
    voice('square', 240, { dur: 0.05, gain: 0.14 });
    voice('square', 190, { dur: 0.06, gain: 0.12, at: 0.07 });
    noise({ dur: 0.22, from: 5000, to: 2000, gain: 0.1, q: 3 });
  },

  /** Révélation du contenu, juste après le flip. */
  reveal: () => {
    noise({ dur: 0.5, from: 600, to: 4200, gain: 0.14, q: 1 });
    bell(783.99, 1.2, 0.22, 0.08);
  },
};

/* ------------------------------------------------------------------ API ----- */

export function play(name: SoundName): void {
  if (muted) return;

  const sample = samples[name];
  if (sample) {
    sample.play();
    return;
  }

  if (!ctx) return; // pas encore débloqué : on ne fait rien plutôt que d'empiler des sons
  if (ctx.state === 'suspended') void ctx.resume();
  VOICES[name]();
}

/** Initialise l'état muet au démarrage, sans créer d'AudioContext. */
export function initMuteFromStorage(): boolean {
  muted = readStoredMute();
  return muted;
}
