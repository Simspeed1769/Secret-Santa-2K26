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

/* --------------------------------------------------------------- ambiance --- */

const AMBIANCE_VOLUME = 0.09;
let ambiance: GainNode | null = null;
let vent: AudioBufferSourceNode | null = null;
let crepitement = 0;
let cloches = 0;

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
  demarrerAmbiance();
}

/** Le fond sonore : un feu, du vent, et des cloches très loin.
 *
 *  Il ne se remarque pas — c'est le but. On ne l'entend qu'en le coupant : la scène
 *  devient brusquement une image. Volume dix fois inférieur aux effets ponctuels, et
 *  il passe par le master, donc le bouton mute l'emporte sans traitement particulier.
 *
 *  Jamais démarré avant un geste utilisateur : il est lancé par `unlockAudio`. */
export function demarrerAmbiance(): void {
  if (!ctx || !master || ambiance) return;

  ambiance = ctx.createGain();
  ambiance.gain.value = AMBIANCE_VOLUME;
  ambiance.connect(master);

  const buffer = getNoise();
  if (!buffer) return;

  // Le vent : un souffle très sourd, dont la coupure respire lentement.
  vent = ctx.createBufferSource();
  vent.buffer = buffer;
  vent.loop = true;

  const coupe = ctx.createBiquadFilter();
  coupe.type = 'lowpass';
  coupe.frequency.value = 420;
  coupe.Q.value = 0.6;

  const souffle = ctx.createGain();
  souffle.gain.value = 0.5;

  // Une oscillation très lente sur la coupure suffit à faire vivre le souffle ;
  // sans elle, on entend un bruit de fond de climatisation.
  const lent = ctx.createOscillator();
  lent.frequency.value = 0.06;
  const profondeur = ctx.createGain();
  profondeur.gain.value = 180;
  lent.connect(profondeur).connect(coupe.frequency);
  lent.start();

  vent.connect(coupe).connect(souffle).connect(ambiance);
  vent.start();

  // Le crépitement : des micro-impulsions irrégulières. L'irrégularité fait le feu.
  crepitement = window.setInterval(() => {
    if (!ctx || !ambiance || muted) return;
    if (Math.random() > 0.55) return;
    const t = ctx.currentTime;
    const grain = ctx.createBufferSource();
    grain.buffer = buffer;
    grain.playbackRate.value = 0.6 + Math.random() * 1.2;

    const filtre = ctx.createBiquadFilter();
    filtre.type = 'bandpass';
    filtre.frequency.value = 900 + Math.random() * 2600;
    filtre.Q.value = 4 + Math.random() * 6;

    const env = ctx.createGain();
    const duree = 0.02 + Math.random() * 0.05;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.25 + Math.random() * 0.5, t + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, t + duree);

    grain.connect(filtre).connect(env).connect(ambiance);
    grain.start(t);
    grain.stop(t + duree + 0.02);
  }, 130);

  // Les cloches : rares, lointaines, jamais deux fois au même intervalle.
  const programmerCloche = () => {
    cloches = window.setTimeout(() => {
      if (ctx && ambiance && !muted) {
        const note = [523.25, 587.33, 659.25, 783.99][Math.floor(Math.random() * 4)];
        const t = ctx.currentTime;
        const carrier = ctx.createOscillator();
        carrier.type = 'sine';
        carrier.frequency.value = note;
        const mod = ctx.createOscillator();
        mod.type = 'sine';
        mod.frequency.value = note * 1.41;
        const modGain = ctx.createGain();
        modGain.gain.setValueAtTime(note * 1.6, t);
        modGain.gain.exponentialRampToValueAtTime(1, t + 2);
        mod.connect(modGain).connect(carrier.frequency);

        const loin = ctx.createBiquadFilter();
        loin.type = 'lowpass';
        loin.frequency.value = 1400;

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, t);
        env.gain.exponentialRampToValueAtTime(0.09, t + 0.02);
        env.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);

        carrier.connect(loin).connect(env).connect(ambiance);
        mod.start(t);
        carrier.start(t);
        mod.stop(t + 3.2);
        carrier.stop(t + 3.3);
      }
      programmerCloche();
    }, 45_000 + Math.random() * 50_000);
  };
  programmerCloche();
}

/** Le fond monte légèrement au passage du traîneau, puis redescend. */
export function intensifierAmbiance(duree = 6): void {
  if (!ctx || !ambiance) return;
  const t = ctx.currentTime;
  ambiance.gain.cancelScheduledValues(t);
  ambiance.gain.setValueAtTime(ambiance.gain.value, t);
  ambiance.gain.linearRampToValueAtTime(AMBIANCE_VOLUME * 2.1, t + duree * 0.35);
  ambiance.gain.linearRampToValueAtTime(AMBIANCE_VOLUME, t + duree);
}

export function arreterAmbiance(): void {
  window.clearInterval(crepitement);
  window.clearTimeout(cloches);
  try {
    vent?.stop();
  } catch {
    /* déjà arrêtée */
  }
  vent = null;
  ambiance?.disconnect();
  ambiance = null;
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
