import React, { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, Timer, Volume2, VolumeX } from 'lucide-react';
import { playChime, triggerHaptic } from '../lib/tempoLogic';

const PRESETS = [30, 60, 90, 120];

export const RestTimer: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const [duration, setDuration] = useState(60);
  const [remaining, setRemaining] = useState(60);
  const [running, setRunning] = useState(false);
  const [soundOn, setSoundOn] = useState(true);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setRunning(false);
          triggerHaptic(120);
          if (soundOn) playChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, soundOn]);

  const selectPreset = (sec: number) => {
    setRunning(false);
    setDuration(sec);
    setRemaining(sec);
  };

  const reset = () => {
    setRunning(false);
    setRemaining(duration);
  };

  const mins = Math.floor(remaining / 60);
  const secs = String(remaining % 60).padStart(2, '0');
  const progress = duration > 0 ? Math.min(100, Math.max(0, (remaining / duration) * 100)) : 0;

  return (
    <div
      className={`rounded-xl border border-[var(--line)] bg-[var(--tint)]/60 ${compact ? 'p-3' : 'p-4'}`}
    >
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--sub)]">
          <Timer className="w-3.5 h-3.5" />
          <span>Rest timer</span>
        </div>
        <button
          type="button"
          onClick={() => setSoundOn((s) => !s)}
          aria-label={soundOn ? 'Mute timer chime' : 'Enable timer chime'}
          className="w-8 h-8 rounded-lg grid place-items-center hover:bg-[var(--card)] transition"
        >
          {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 text-[var(--sub)]" />}
        </button>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="font-mono-num text-[26px] font-bold leading-none tabular-nums">
          {remaining === 0 ? 'Done' : `${mins}:${secs}`}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (remaining === 0) setRemaining(duration);
              setRunning((r) => !r);
            }}
            aria-label={running ? 'Pause rest timer' : 'Start rest timer'}
            className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 rounded-lg bg-[var(--blue)] text-[var(--accent-ink)] text-[12px] font-semibold whitespace-nowrap"
          >
            {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {running ? 'Pause' : 'Start'}
          </button>
          <button
            type="button"
            onClick={reset}
            aria-label="Reset rest timer"
            className="w-9 h-9 rounded-lg border border-[var(--line)] bg-[var(--card)] grid place-items-center hover:bg-[var(--tint)]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="h-1.5 w-full rounded-full bg-[var(--card)] overflow-hidden mt-3">
        <div
          className="h-full bg-[var(--blue)] transition-[width] duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="flex items-center gap-1.5 mt-2.5">
        {PRESETS.map((sec) => (
          <button
            key={sec}
            type="button"
            onClick={() => selectPreset(sec)}
            className={`flex-1 min-h-[34px] rounded-lg text-[12px] font-semibold tabular-nums transition border ${
              duration === sec
                ? 'bg-[var(--card)] border-[var(--blue)] text-[var(--blue)]'
                : 'border-transparent text-[var(--sub)] hover:bg-[var(--card)]'
            }`}
          >
            {sec}s
          </button>
        ))}
      </div>
    </div>
  );
};
