import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, Volume2 } from 'lucide-react';

const NOTES = [
  { label: 'C4', freq: 261.63 },
  { label: 'D4', freq: 293.66 },
  { label: 'E4', freq: 329.63 },
  { label: 'F4', freq: 349.23 },
  { label: 'G4', freq: 392.0 },
  { label: 'A4', freq: 440.0 },
  { label: 'B4', freq: 493.88 },
  { label: 'C5', freq: 523.25 },
];

export const AudioStudioApp: React.FC = () => {
  const [waveform, setWaveform] = useState<OscillatorType>('sawtooth');
  const [cutoff, setCutoff] = useState(1800);
  const [bpm, setBpm] = useState(118);
  const [playingSeq, setPlayingSeq] = useState(false);
  const [currentStep, setCurrentStep] = useState(-1);
  const [steps, setSteps] = useState<boolean[]>([
    true, false, false, false, true, false, true, false,
    true, false, false, true, true, false, true, false,
  ]);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const ensureAudio = () => {
    if (!audioCtxRef.current) {
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.connect(ctx.destination);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
    }
    if (audioCtxRef.current.state === 'suspended') {
      void audioCtxRef.current.resume();
    }
    return { ctx: audioCtxRef.current, analyser: analyserRef.current! };
  };

  const playTone = (freq: number, duration = 0.25) => {
    const { ctx, analyser } = ensureAudio();
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = waveform;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, ctx.currentTime);

    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(analyser);

    osc.start();
    osc.stop(ctx.currentTime + duration + 0.02);
  };

  // Step sequencer loop
  useEffect(() => {
    if (!playingSeq) {
      setCurrentStep(-1);
      return;
    }
    let step = 0;
    const intervalMs = (60 / bpm / 4) * 1000;
    const id = window.setInterval(() => {
      setCurrentStep(step);
      if (steps[step]) {
        const note = NOTES[step % NOTES.length];
        playTone(note.freq, 0.14);
      }
      step = (step + 1) % 16;
    }, intervalMs);
    return () => window.clearInterval(id);
  });

  // Real-time FFT spectrum canvas
  useEffect(() => {
    let rafId = 0;
    const draw = () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        const w = canvas.width;
        const h = canvas.height;
        ctx.fillStyle = '#090E1A';
        ctx.fillRect(0, 0, w, h);

        if (analyserRef.current) {
          const data = new Uint8Array(analyserRef.current.frequencyBinCount);
          analyserRef.current.getByteFrequencyData(data);
          const barW = w / data.length;
          for (let i = 0; i < data.length; i++) {
            const barH = (data[i] / 255) * (h - 16);
            ctx.fillStyle = '#3B82F6';
            ctx.fillRect(i * barW, h - barH, Math.max(2, barW - 2), barH);
          }
        } else {
          ctx.fillStyle = 'rgba(148,163,184,0.25)';
          ctx.fillRect(0, h - 2, w, 2);
        }
      }
      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="flex flex-col h-full p-4 gap-4 text-xs bg-slate-950 text-slate-100 overflow-y-auto os-scroll">
      {/* Controls */}
      <div className="flex items-center justify-between gap-4 flex-wrap pb-3 border-b border-white/10">
        <div className="flex items-center gap-2">
          <Volume2 size={15} className="text-blue-400" />
          <span className="font-display font-semibold text-sm">Web Audio PolySynth</span>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <select
            aria-label="Oscillator waveform"
            value={waveform}
            onChange={(e) => setWaveform(e.target.value as OscillatorType)}
            className="px-2.5 py-1 rounded-lg bg-slate-900 border border-white/15"
          >
            <option value="sawtooth">Sawtooth</option>
            <option value="square">Square</option>
            <option value="triangle">Triangle</option>
            <option value="sine">Sine</option>
          </select>

          <label className="flex items-center gap-2 text-[11px] text-slate-300">
            <span>Filter {cutoff}Hz</span>
            <input
              type="range"
              min={200}
              max={6000}
              step={100}
              value={cutoff}
              onChange={(e) => setCutoff(Number(e.target.value))}
              className="w-24"
            />
          </label>
        </div>
      </div>

      {/* FFT Visualizer */}
      <div className="rounded-xl border border-white/10 overflow-hidden bg-[#090E1A]">
        <canvas ref={canvasRef} width={720} height={110} className="w-full h-28 block" />
      </div>

      {/* Piano Keys */}
      <div>
        <div className="text-[11px] text-slate-400 mb-2">Interactive Keys</div>
        <div className="grid grid-cols-8 gap-1.5">
          {NOTES.map((n) => (
            <button
              key={n.label}
              type="button"
              onClick={() => playTone(n.freq)}
              className="h-20 rounded-xl bg-slate-100 hover:bg-blue-100 active:bg-blue-300 text-slate-900 font-mono font-semibold flex flex-col items-center justify-end pb-2 transition-colors"
            >
              <span>{n.label}</span>
              <span className="text-[10px] text-slate-500 tabular-nums">{Math.round(n.freq)}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 16-Step Sequencer */}
      <div className="pt-2 border-t border-white/10">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPlayingSeq((p) => !p)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium"
            >
              {playingSeq ? <Pause size={13} /> : <Play size={13} />}
              <span>{playingSeq ? 'Stop Sequencer' : 'Play 16-Step'}</span>
            </button>
            <label className="flex items-center gap-2 text-[11px] text-slate-300 tabular-nums">
              <span>{bpm} BPM</span>
              <input
                type="range"
                min={70}
                max={160}
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value))}
                className="w-24"
              />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-8 sm:grid-cols-16 gap-1.5">
          {steps.map((active, idx) => (
            <button
              key={idx}
              type="button"
              aria-label={`Step ${idx + 1}`}
              onClick={() =>
                setSteps((prev) => prev.map((v, i) => (i === idx ? !v : v)))
              }
              className={`h-9 rounded-lg border font-mono text-[10px] tabular-nums transition-colors ${
                currentStep === idx
                  ? 'border-white ring-2 ring-blue-400'
                  : 'border-white/10'
              } ${active ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-500'}`}
            >
              {idx + 1}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
