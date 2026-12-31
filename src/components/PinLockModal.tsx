import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { hashPin } from '../lib/fitnessTools';
import { TempoMark } from './Brand';

interface PinLockScreenProps {
  expectedHash: string;
  salt: string;
  onUnlock: () => void;
}

export const PinLockScreen: React.FC<PinLockScreenProps> = ({
  expectedHash,
  salt,
  onUnlock,
}) => {
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.length !== 4) {
      setErr('Enter your 4-digit PIN.');
      return;
    }
    const { hash } = await hashPin(pin, salt);
    if (hash === expectedHash) {
      setErr('');
      onUnlock();
    } else {
      setErr('Incorrect PIN. Try again.');
      setPin('');
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex items-center justify-center p-5">
      <form
        onSubmit={submit}
        className="w-full max-w-[340px] rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-[var(--shadow)] text-center space-y-4"
      >
        <div className="flex justify-center">
          <TempoMark className="w-10 h-10" />
        </div>
        <div>
          <h1 className="text-[22px] font-bold">Tempo is locked</h1>
          <p className="text-[13px] text-[var(--sub)] mt-1">
            Enter your 4-digit privacy PIN to open your journal.
          </p>
        </div>
        <div className="relative">
          <Lock className="w-4 h-4 text-[var(--sub)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={4}
            autoFocus
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="••••"
            aria-label="4-digit privacy PIN"
            className="w-full min-h-[48px] rounded-xl border border-[var(--line)] bg-[var(--tint)] px-10 text-center text-[22px] tracking-[0.5em] font-mono-num"
          />
        </div>
        {err && <p className="text-[12.5px] font-semibold text-[var(--warn)]">{err}</p>}
        <button
          type="submit"
          className="w-full min-h-[44px] rounded-xl bg-[var(--blue)] text-[var(--accent-ink)] text-[14px] font-semibold"
        >
          Unlock
        </button>
      </form>
    </div>
  );
};
