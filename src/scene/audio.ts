// Procedural Web Audio API foley synthesizer & 4-channel mixer (zero external assets, zero 404s).
// Channels: master, ambient (per environment preset), sfx (footsteps, impacts, UI), voice (dialog cues).

import type { EnvironmentPresetId } from '../core/types';
import { DEFAULT_AUDIO_MIXER, type AudioMixerSettings } from '../core/persistence';

interface AmbientSignature {
  filterFreq: number;
  ambientGain: number;
  humFreq: number;
  humGain: number;
}

const ENV_AMBIENT_MAP: Record<EnvironmentPresetId, AmbientSignature> = {
  golden_hour: { filterFreq: 1350, ambientGain: 0.055, humFreq: 55, humGain: 0.006 },
  overcast: { filterFreq: 1650, ambientGain: 0.075, humFreq: 50, humGain: 0.005 },
  neon_night: { filterFreq: 980, ambientGain: 0.048, humFreq: 60, humGain: 0.011 },
  studio_softbox: { filterFreq: 420, ambientGain: 0.012, humFreq: 50, humGain: 0.002 },
  midday_desert: { filterFreq: 860, ambientGain: 0.068, humFreq: 72, humGain: 0.003 },
  dusk_blue_hour: { filterFreq: 1120, ambientGain: 0.05, humFreq: 55, humGain: 0.007 },
  dust_storm: { filterFreq: 640, ambientGain: 0.115, humFreq: 44, humGain: 0.009 },
};

class ProceduralAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private humGain: GainNode | null = null;
  private humOscA: OscillatorNode | null = null;
  private humOscB: OscillatorNode | null = null;
  private masterGain: GainNode | null = null;
  private ambientBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private voiceBus: GainNode | null = null;
  private ambienceStarted = false;
  private indoor = false;
  private muted = false;
  private envPreset: EnvironmentPresetId = 'golden_hour';
  private mixer: AudioMixerSettings = { ...DEFAULT_AUDIO_MIXER };

  public isMuted(): boolean {
    return this.muted;
  }

  public getMixer(): AudioMixerSettings {
    return { ...this.mixer };
  }

  public setMixer(next: AudioMixerSettings): void {
    this.mixer = { ...next };
    this.syncMixer();
  }

  public setEnvPreset(presetId: EnvironmentPresetId): void {
    if (this.envPreset === presetId) return;
    this.envPreset = presetId;
    this.syncAmbience();
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    this.syncMixer();
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.syncMixer();
    return this.muted;
  }

  public setIndoor(indoor: boolean): void {
    if (this.indoor === indoor) return;
    this.indoor = indoor;
    this.syncAmbience();
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.buildBuses();
        this.buildNoiseBuffer();
      } catch {
        this.ctx = null;
        return;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.ambienceStarted) {
      this.startAmbience();
    }
  }

  private buildBuses(): void {
    if (!this.ctx) return;
    const master = this.ctx.createGain();
    master.gain.value = this.muted ? 0 : this.mixer.master;
    master.connect(this.ctx.destination);
    this.masterGain = master;

    const ambient = this.ctx.createGain();
    ambient.gain.value = this.mixer.ambientMuted ? 0 : this.mixer.ambient;
    ambient.connect(master);
    this.ambientBus = ambient;

    const sfx = this.ctx.createGain();
    sfx.gain.value = this.mixer.sfxMuted ? 0 : this.mixer.sfx;
    sfx.connect(master);
    this.sfxBus = sfx;

    const voice = this.ctx.createGain();
    voice.gain.value = this.mixer.voiceMuted ? 0 : this.mixer.voice;
    voice.connect(master);
    this.voiceBus = voice;
  }

  private syncMixer(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.mixer.master, now, 0.08);
    }
    if (this.ambientBus) {
      this.ambientBus.gain.cancelScheduledValues(now);
      this.ambientBus.gain.setTargetAtTime(
        this.mixer.ambientMuted ? 0 : this.mixer.ambient,
        now,
        0.1
      );
    }
    if (this.sfxBus) {
      this.sfxBus.gain.cancelScheduledValues(now);
      this.sfxBus.gain.setTargetAtTime(this.mixer.sfxMuted ? 0 : this.mixer.sfx, now, 0.06);
    }
    if (this.voiceBus) {
      this.voiceBus.gain.cancelScheduledValues(now);
      this.voiceBus.gain.setTargetAtTime(this.mixer.voiceMuted ? 0 : this.mixer.voice, now, 0.06);
    }
    this.syncAmbience();
  }

  private startAmbience(): void {
    if (!this.ctx || !this.ambientBus || this.ambienceStarted) return;
    this.ambienceStarted = true;
    const ctx = this.ctx;
    const sig = ENV_AMBIENT_MAP[this.envPreset] ?? ENV_AMBIENT_MAP.golden_hour;

    // 2.4-second seamless filtered pink-noise loop buffer for wind/rain/room tone
    const len = Math.floor(ctx.sampleRate * 2.4);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.04) * 2.2));
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = this.indoor ? Math.min(460, sig.filterFreq) : sig.filterFreq;
    filter.Q.value = 0.85;
    this.rainFilter = filter;

    const gain = ctx.createGain();
    gain.gain.value = this.indoor ? sig.ambientGain * 0.45 : sig.ambientGain;
    this.rainGain = gain;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ambientBus);
    src.start();

    const humGain = ctx.createGain();
    humGain.gain.value = this.indoor ? sig.humGain * 0.65 : sig.humGain;
    humGain.connect(this.ambientBus);
    this.humGain = humGain;

    const oscA = ctx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.value = sig.humFreq;
    oscA.connect(humGain);
    oscA.start();
    this.humOscA = oscA;

    const oscB = ctx.createOscillator();
    oscB.type = 'sine';
    oscB.frequency.value = sig.humFreq * 2;
    oscB.connect(humGain);
    oscB.start();
    this.humOscB = oscB;
  }

  private syncAmbience(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const sig = ENV_AMBIENT_MAP[this.envPreset] ?? ENV_AMBIENT_MAP.golden_hour;
    if (this.rainFilter) {
      this.rainFilter.frequency.cancelScheduledValues(now);
      this.rainFilter.frequency.setTargetAtTime(
        this.indoor ? Math.min(460, sig.filterFreq) : sig.filterFreq,
        now,
        0.22
      );
    }
    if (this.rainGain) {
      this.rainGain.gain.cancelScheduledValues(now);
      this.rainGain.gain.setTargetAtTime(
        this.indoor ? sig.ambientGain * 0.45 : sig.ambientGain,
        now,
        0.22
      );
    }
    if (this.humGain) {
      this.humGain.gain.cancelScheduledValues(now);
      this.humGain.gain.setTargetAtTime(
        this.indoor ? sig.humGain * 0.65 : sig.humGain,
        now,
        0.25
      );
    }
    if (this.humOscA) {
      this.humOscA.frequency.setTargetAtTime(sig.humFreq, now, 0.3);
    }
    if (this.humOscB) {
      this.humOscB.frequency.setTargetAtTime(sig.humFreq * 2, now, 0.3);
    }
  }

  private buildNoiseBuffer(): void {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * 0.45);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  private jitter(base: number, spread = 0.08): number {
    return base * (1 + (Math.random() * 2 - 1) * spread);
  }

  private sfxDest(): AudioNode | null {
    return this.sfxBus ?? this.ctx?.destination ?? null;
  }

  private voiceDest(): AudioNode | null {
    return this.voiceBus ?? this.ctx?.destination ?? null;
  }

  public playUiSound(kind: 'click' | 'confirm' | 'error' | 'swipe'): void {
    if (this.muted || this.mixer.sfxMuted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const dest = this.sfxDest();
    if (!dest) return;
    if (kind === 'click') {
      this.playSweepTo(dest, now, 620, 420, 0.032, 0.035, 'triangle');
    } else if (kind === 'confirm') {
      this.playSweepTo(dest, now, 520, 740, 0.06, 0.045, 'triangle');
      this.playSweepTo(dest, now + 0.055, 740, 960, 0.08, 0.04, 'sine');
    } else if (kind === 'error') {
      this.playSweepTo(dest, now, 220, 150, 0.11, 0.06, 'sawtooth');
    } else if (kind === 'swipe') {
      this.playNoiseTo(dest, now, 1200, 0.065, 0.025);
    }
  }

  public playVoiceCue(text: string): void {
    if (this.muted || this.mixer.voiceMuted || this.mixer.voiceOverMode === 'off') return;
    if (this.mixer.voiceOverMode === 'tts' && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'cs-CZ';
        utter.volume = Math.max(0, Math.min(1, this.mixer.master * this.mixer.voice));
        utter.rate = 1.04;
        window.speechSynthesis.speak(utter);
        return;
      } catch {
        // Fallback to gentle acoustic beep
      }
    }
    if (!this.ctx || this.ctx.state !== 'running') return;
    const dest = this.voiceDest();
    if (!dest) return;
    const now = this.ctx.currentTime;
    this.playSweepTo(dest, now, 480, 620, 0.055, 0.028, 'sine');
    this.playSweepTo(dest, now + 0.055, 620, 560, 0.065, 0.02, 'sine');
  }

  public playFootstep(surfaceName: string, speedNorm = 0.6): void {
    if (this.muted || this.mixer.sfxMuted || !this.ctx || this.ctx.state !== 'running') return;
    const dest = this.sfxDest();
    if (!dest) return;
    const now = this.ctx.currentTime;
    const s = surfaceName.toLowerCase();
    const volScale = 0.65 + Math.min(1, speedNorm) * 0.55;
    if (s.includes('tráv') || s.includes('hlín')) {
      this.playThumpTo(dest, now, this.jitter(95, 0.12), 0.055, 0.042 * volScale);
      this.playNoiseTo(dest, now, 460, 0.045, 0.026 * volScale);
    } else if (s.includes('štěrk')) {
      this.playNoiseTo(dest, now, this.jitter(1650, 0.14), 0.05, 0.04 * volScale);
      this.playThumpTo(dest, now, this.jitter(125, 0.1), 0.038, 0.03 * volScale);
    } else {
      // Concrete, asphalt, sidewalk, tile
      this.playThumpTo(dest, now, this.jitter(142, 0.08), 0.055, 0.058 * volScale);
      this.playNoiseTo(dest, now, 720, 0.03, 0.026 * volScale);
    }
  }

  public playEvent(tag: string, surfaceName = 'beton'): void {
    if (this.muted || this.mixer.sfxMuted || !this.ctx || this.ctx.state !== 'running') return;
    const dest = this.sfxDest();
    if (!dest) return;
    const now = this.ctx.currentTime;

    if (tag.startsWith('Footstep_Soft')) {
      this.playFootstep(surfaceName, 0.35);
      return;
    }
    if (tag.startsWith('StairStep')) {
      this.playThumpTo(dest, now, this.jitter(165, 0.08), 0.065, 0.08);
      this.playNoiseTo(dest, now, 900, 0.035, 0.04);
      return;
    }
    if (tag.startsWith('Footstep')) {
      this.playFootstep(surfaceName, tag.includes('Run') ? 0.95 : 0.6);
      return;
    }
    if (tag === 'JumpTakeoff') {
      this.playSweepTo(dest, now, 150, 340, 0.14, 0.08, 'triangle');
      this.playNoiseTo(dest, now, 1100, 0.09, 0.04);
      return;
    }
    if (tag === 'LandImpact') {
      this.playThumpTo(dest, now, this.jitter(88, 0.07), 0.16, 0.16);
      this.playNoiseTo(dest, now, 420, 0.1, 0.09);
      return;
    }
    if (tag === 'PunchHit_L' || tag === 'PunchHit_R') {
      this.playNoiseTo(dest, now, this.jitter(1400, 0.1), 0.07, 0.1);
      this.playSweepTo(dest, now, 210, 68, 0.11, 0.16, 'sawtooth');
      return;
    }
    if (tag === 'ButtonPressed') {
      this.playSweepTo(dest, now, 580, 820, 0.08, 0.07, 'sine');
      this.playSweepTo(dest, now + 0.07, 820, 980, 0.09, 0.06, 'sine');
      return;
    }
    if (tag === 'LeverToggled') {
      this.playThumpTo(dest, now, 180, 0.09, 0.1);
      this.playSweepTo(dest, now + 0.06, 260, 140, 0.12, 0.08, 'square');
      return;
    }
    if (tag === 'DoorSwingOpen' || tag === 'DoorSwingClose' || tag === 'DoorSwing') {
      this.playNoiseTo(dest, now, 360, 0.24, 0.055);
      this.playSweepTo(dest, now, 190, tag === 'DoorSwingClose' ? 120 : 280, 0.16, 0.06, 'triangle');
      return;
    }
    if (tag === 'ItemAttached') {
      this.playThumpTo(dest, now, 195, 0.1, 0.11);
      this.playSweepTo(dest, now + 0.04, 320, 480, 0.09, 0.055, 'triangle');
      return;
    }
    if (tag === 'SlideStart') {
      this.playNoiseTo(dest, now, 780, 0.34, 0.08);
      return;
    }
    if (tag === 'LedgeGrab' || tag === 'LedgeMount') {
      this.playThumpTo(dest, now, 155, 0.1, 0.1);
      this.playNoiseTo(dest, now, 950, 0.06, 0.045);
      return;
    }
    if (tag === 'BodyImpactGround' || tag === 'HitImpulse' || tag === 'CharacterDefeated') {
      this.playThumpTo(dest, now, 72, 0.22, 0.22);
      this.playNoiseTo(dest, now, 310, 0.16, 0.14);
      return;
    }
    if (tag === 'DoorLatch') {
      this.playThumpTo(dest, now, 240, 0.045, 0.07);
      return;
    }
    if (tag === 'BlockGuardUp') {
      this.playNoiseTo(dest, now, 520, 0.07, 0.04);
      return;
    }
    if (tag === 'SlideEnd') {
      this.playNoiseTo(dest, now, 480, 0.1, 0.045);
      return;
    }
    if (tag === 'GetUpBalance') {
      this.playSweepTo(dest, now, 140, 260, 0.14, 0.05, 'triangle');
      return;
    }
    if (tag === 'ElevatorArrive') {
      this.playElevatorChime();
      return;
    }
    if (tag === 'ElevatorDoor') {
      this.playNoiseTo(dest, now, 320, 0.28, 0.045);
      this.playSweepTo(dest, now, 130, 185, 0.24, 0.04, 'triangle');
      return;
    }
    if (tag === 'CarHonk' || tag === 'CarHit') {
      const vol = tag === 'CarHit' ? 0.13 : 0.095;
      this.playSweepTo(dest, now, 405, 400, 0.18, vol, 'sawtooth');
      this.playSweepTo(dest, now, 508, 502, 0.18, vol * 0.78, 'sawtooth');
      if (tag === 'CarHit') {
        this.playThumpTo(dest, now, 78, 0.22, 0.2);
        this.playNoiseTo(dest, now, 360, 0.18, 0.12);
      } else {
        this.playSweepTo(dest, now + 0.21, 405, 400, 0.14, vol * 0.85, 'sawtooth');
        this.playSweepTo(dest, now + 0.21, 508, 502, 0.14, vol * 0.65, 'sawtooth');
      }
      return;
    }
    if (tag === 'DogBark') {
      this.playSweepTo(dest, now, 420, 690, 0.075, 0.09, 'triangle');
      this.playSweepTo(dest, now + 0.11, 460, 620, 0.08, 0.08, 'triangle');
      return;
    }
    if (tag === 'CatMeow') {
      this.playSweepTo(dest, now, 580, 920, 0.13, 0.06, 'sine');
      this.playSweepTo(dest, now + 0.13, 920, 490, 0.2, 0.055, 'sine');
      return;
    }
    if (tag === 'NpcGreet') {
      this.playSweepTo(dest, now, 320, 420, 0.07, 0.055, 'triangle');
      this.playSweepTo(dest, now + 0.08, 410, 520, 0.09, 0.05, 'triangle');
      return;
    }
    if (tag === 'BumpSoft') {
      this.playThumpTo(dest, now, this.jitter(120, 0.12), 0.1, 0.11);
      this.playNoiseTo(dest, now, 440, 0.07, 0.05);
    }
  }

  private engineOscA: OscillatorNode | null = null;
  private engineOscB: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  public updateEngine(rpm: number, throttle: number, boosting: boolean, active: boolean): void {
    if (!this.ctx || !this.sfxBus || this.ctx.state !== 'running') return;
    if (!active || this.muted || this.mixer.sfxMuted) {
      if (this.engineGain) {
        this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      return;
    }
    if (!this.engineOscA) {
      const oscA = this.ctx.createOscillator();
      oscA.type = 'sawtooth';
      const oscB = this.ctx.createOscillator();
      oscB.type = 'triangle';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 1.8;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxBus);
      oscA.start();
      oscB.start();
      this.engineOscA = oscA;
      this.engineOscB = oscB;
      this.engineFilter = filter;
      this.engineGain = gain;
    }
    const now = this.ctx.currentTime;
    const baseFreq = Math.max(42, Math.min(260, 44 + (rpm / 7200) * 185 + (boosting ? 38 : 0)));
    this.engineOscA!.frequency.setTargetAtTime(baseFreq, now, 0.04);
    this.engineOscB!.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.04);
    this.engineFilter!.frequency.setTargetAtTime(220 + throttle * 520 + (boosting ? 450 : 0), now, 0.05);
    this.engineGain!.gain.setTargetAtTime(0.025 + throttle * 0.032 + (boosting ? 0.02 : 0), now, 0.06);
  }

  public playCarEvent(tag: string, intensity = 0.7): void {
    if (this.muted || this.mixer.sfxMuted || !this.ctx || this.ctx.state !== 'running') return;
    const dest = this.sfxDest();
    if (!dest) return;
    const now = this.ctx.currentTime;
    if (tag === 'CarDoorOpen' || tag === 'CarDoorClose') {
      this.playThumpTo(dest, now, tag === 'CarDoorClose' ? 110 : 165, 0.11, 0.12);
      this.playNoiseTo(dest, now, 520, 0.09, 0.05);
    } else if (tag === 'CarLock' || tag === 'CarUnlock') {
      this.playSweepTo(dest, now, tag === 'CarLock' ? 1280 : 960, tag === 'CarLock' ? 1480 : 1320, 0.06, 0.045, 'triangle');
      if (tag === 'CarUnlock') {
        this.playSweepTo(dest, now + 0.09, 1320, 1620, 0.06, 0.045, 'triangle');
      }
    } else if (tag === 'CarGearShift') {
      this.playNoiseTo(dest, now, 980, 0.055, 0.03);
      this.playThumpTo(dest, now + 0.015, 135, 0.04, 0.045);
    } else if (tag === 'CarCrash') {
      this.playThumpTo(dest, now, 62, 0.24, 0.18 * intensity);
      this.playNoiseTo(dest, now, 340, 0.22, 0.16 * intensity);
    } else if (tag === 'CarCheckpoint' || tag === 'CarLap' || tag === 'CarSkillBadge') {
      this.playSweepTo(dest, now, 587, 880, 0.09, 0.06, 'triangle');
      if (tag === 'CarLap') this.playSweepTo(dest, now + 0.08, 880, 1174, 0.14, 0.055, 'sine');
    } else if (tag === 'CarRaceFinish') {
      this.playVictory();
    } else if (tag === 'CarEngineStart') {
      this.playSweepTo(dest, now, 62, 160, 0.22, 0.08, 'sawtooth');
      this.playNoiseTo(dest, now, 380, 0.18, 0.05);
    } else if (tag === 'CarSummonArrived' || tag === 'CarRepaired') {
      this.playSweepTo(dest, now, 520, 780, 0.08, 0.05, 'sine');
    } else if (tag === 'CarHorn') {
      this.playEvent('CarHonk');
    }
  }

  public playCombatEvent(tag: string, intensity = 0.7): void {
    if (this.muted || this.mixer.sfxMuted || !this.ctx || this.ctx.state !== 'running') return;
    const dest = this.sfxDest();
    if (!dest) return;
    const now = this.ctx.currentTime;
    if (tag === 'FightJab' || tag === 'FightHook' || tag === 'FightUppercut') {
      const f = tag === 'FightUppercut' ? 280 : tag === 'FightHook' ? 220 : 185;
      this.playNoiseTo(dest, now, tag === 'FightUppercut' ? 1600 : 1200, 0.09, 0.11 * intensity);
      this.playSweepTo(dest, now, f, 58, tag === 'FightUppercut' ? 0.16 : 0.11, 0.16 * intensity, 'sawtooth');
    } else if (tag === 'FightParry') {
      this.playSweepTo(dest, now, 1180, 2100, 0.12, 0.08, 'triangle');
      this.playNoiseTo(dest, now, 2400, 0.08, 0.05);
    } else if (tag === 'FightRagdollThud') {
      this.playThumpTo(dest, now, this.jitter(76, 0.14), 0.16, 0.14 * intensity);
      this.playNoiseTo(dest, now, 310, 0.11, 0.06 * intensity);
    } else if (tag === 'FightKo') {
      this.playThumpTo(dest, now, 56, 0.34, 0.24);
      this.playSweepTo(dest, now + 0.03, 980, 620, 0.36, 0.075, 'sine');
    } else if (tag === 'FightBlock') {
      this.playThumpTo(dest, now, 180, 0.07, 0.08);
    } else if (tag === 'FightNpcHitPlayer') {
      this.playThumpTo(dest, now, 92, 0.14, 0.15);
      this.playNoiseTo(dest, now, 620, 0.08, 0.07);
    }
  }

  public playVictory(): void {
    if (this.muted || this.mixer.sfxMuted || !this.ctx || this.ctx.state !== 'running') return;
    const dest = this.sfxDest();
    if (!dest) return;
    const now = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, i) => {
      this.playSweepTo(dest, now + i * 0.09, freq, freq, 0.24, 0.075, 'triangle');
    });
  }

  private playThumpTo(dest: AudioNode, start: number, freq: number, dur: number, vol: number): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(28, freq * 0.35), start + dur);
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(start);
    osc.stop(start + dur + 0.01);
  }

  private playSweepTo(
    dest: AudioNode,
    start: number,
    f0: number,
    f1: number,
    dur: number,
    vol: number,
    type: OscillatorType
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, start);
    if (f1 !== f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, f1), start + dur);
    }
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(start);
    osc.stop(start + dur + 0.01);
  }

  private playNoiseTo(
    dest: AudioNode,
    start: number,
    filterFreq: number,
    dur: number,
    vol: number
  ): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, start);
    filter.Q.setValueAtTime(1.2, start);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(start);
    src.stop(start + dur + 0.01);
  }
  public playElevatorChime(): void {
    if (this.muted || this.mixer.sfxMuted || !this.ctx || this.ctx.state !== 'running') return;
    const dest = this.sfxDest();
    if (!dest) return;
    const now = this.ctx.currentTime;
    this.playSweepTo(dest, now, 784, 784, 0.36, 0.085, 'sine');
    this.playSweepTo(dest, now + 0.16, 659, 659, 0.48, 0.09, 'sine');
  }
}

export const proceduralAudio = new ProceduralAudio();
