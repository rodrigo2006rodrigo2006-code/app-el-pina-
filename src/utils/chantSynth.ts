// Web Audio API stadium chant cadence synthesizer (zero external audio dependencies)
export class StadiumChantSynth {
  private ctx: AudioContext | null = null;
  private stepTimer: number | null = null;
  private progressTimer: number | null = null;
  private startTimeMs = 0;
  private offsetSec = 0;
  private isPlayingState = false;

  public start(
    notes: number[],
    bpm: number,
    durationSec: number,
    initialOffsetSec: number,
    onTick: (currentSec: number) => void,
    onEnded: () => void,
  ): void {
    this.stop();

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    }

    this.isPlayingState = true;
    this.offsetSec = initialOffsetSec >= durationSec ? 0 : initialOffsetSec;
    this.startTimeMs = performance.now() - this.offsetSec * 1000;

    const stepMs = Math.round((60 / bpm) * 1000);
    let noteIndex = Math.floor((this.offsetSec * 1000) / stepMs) % notes.length;

    const triggerBeat = () => {
      if (!this.isPlayingState) return;
      const freq = notes[noteIndex % notes.length];
      this.playStadiumPulse(freq, noteIndex % 2 === 0);
      noteIndex += 1;
    };

    triggerBeat();
    this.stepTimer = window.setInterval(triggerBeat, stepMs);

    this.progressTimer = window.setInterval(() => {
      if (!this.isPlayingState) return;
      const elapsed = (performance.now() - this.startTimeMs) / 1000;
      if (elapsed >= durationSec) {
        this.stop();
        onTick(durationSec);
        onEnded();
      } else {
        onTick(elapsed);
      }
    }, 100);
  }

  public stop(): void {
    this.isPlayingState = false;
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    if (this.progressTimer !== null) {
      window.clearInterval(this.progressTimer);
      this.progressTimer = null;
    }
  }

  private playStadiumPulse(freq: number, withBassDrum: boolean): void {
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;

      // Brass/organ stadium chord tone
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.09, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);

      // Stadium bombo (bass drum) on downbeats
      if (withBassDrum) {
        const drumOsc = this.ctx.createOscillator();
        const drumGain = this.ctx.createGain();
        drumOsc.type = 'sine';
        drumOsc.frequency.setValueAtTime(115, now);
        drumOsc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
        drumGain.gain.setValueAtTime(0.18, now);
        drumGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        drumOsc.connect(drumGain);
        drumGain.connect(this.ctx.destination);
        drumOsc.start(now);
        drumOsc.stop(now + 0.17);
      }
    } catch {
      // Ignore audio errors when autoplay/context is blocked in headless tests
    }
  }
}
