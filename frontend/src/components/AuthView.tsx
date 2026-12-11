import { useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { api } from '../api';
import type { User } from '../types';

interface AuthViewProps {
  onSuccess: (token: string, user: User) => void;
}

export function AuthView({ onSuccess }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result =
        mode === 'login'
          ? await api.login({ email, password })
          : await api.register({ name, email, password });
      onSuccess(result.token, result.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12">
      <section className="lg:col-span-7 bg-[#121210] text-[#F5F2EB] p-8 sm:p-12 lg:p-16 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#2B2A26]">
        <div className="flex items-center justify-between">
          <span className="font-display text-3xl tracking-tight">Marquee</span>
          <span className="font-mono-tabular text-[11px] uppercase tracking-widest text-[#A6A095]">
            Season 2026 / 27
          </span>
        </div>

        <div className="my-12 lg:my-0 max-w-xl space-y-6">
          <p className="font-mono-tabular text-xs uppercase tracking-[0.2em] text-[#E65C40]">
            Live Box Office
          </p>
          <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl leading-[0.95] tracking-tight">
            Seats for concerts, <span className="italic text-[#E65C40]">summits</span>, theatre &amp; sport.
          </h1>
          <p className="text-sm sm:text-base text-[#B7B1A6] max-w-md leading-relaxed">
            Real-time seat inventory, instant digital ticket stubs, and direct cancellations before showtime.
          </p>
        </div>

        <div className="border border-[#2E2D28] bg-[#1B1A17] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono-tabular text-[11px] uppercase tracking-widest text-[#E65C40]">
              Sample Stub · CON-2026-01
            </p>
            <p className="font-display text-2xl text-[#FFFDF9]">Midnight Synthwave Live</p>
            <p className="text-xs text-[#A6A095]">Indira Gandhi Arena, New Delhi</p>
          </div>
          <div className="sm:text-right font-mono-tabular border-t sm:border-t-0 sm:border-l border-dashed border-[#383630] pt-3 sm:pt-0 sm:pl-5">
            <p className="text-[11px] uppercase tracking-wider text-[#A6A095]">Admit One</p>
            <p className="text-lg text-[#FFFDF9] font-semibold">₹1,499</p>
          </div>
        </div>
      </section>

      <section className="lg:col-span-5 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-8">
          <div className="space-y-2">
            <p className="font-mono-tabular text-xs uppercase tracking-widest text-[#57534A]">
              Account Access
            </p>
            <h2 className="font-display text-4xl tracking-tight text-[#121210]">
              {mode === 'login' ? 'Sign In' : 'Create Account'}
            </h2>
          </div>

          <div className="grid grid-cols-2 border border-[#121210] bg-[#FFFDF9]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2.5 text-xs font-mono-tabular uppercase tracking-wider transition cursor-pointer ${
                mode === 'login'
                  ? 'bg-[#121210] text-[#FFFDF9]'
                  : 'text-[#57534A] hover:text-[#121210]'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`py-2.5 text-xs font-mono-tabular uppercase tracking-wider transition cursor-pointer ${
                mode === 'register'
                  ? 'bg-[#121210] text-[#FFFDF9]'
                  : 'text-[#57534A] hover:text-[#121210]'
              }`}
            >
              Register
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="border border-[#9E2A2B] bg-[#FDF2F2] px-4 py-3 text-sm text-[#7F1D1D]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-mono-tabular uppercase tracking-wider text-[#57534A] mb-1.5">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full border border-[#D5CFC2] bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#121210] focus:border-[#121210] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-mono-tabular uppercase tracking-wider text-[#57534A] mb-1.5">
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full border border-[#D5CFC2] bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#121210] focus:border-[#121210] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-mono-tabular uppercase tracking-wider text-[#57534A] mb-1.5">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full border border-[#D5CFC2] bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#121210] focus:border-[#121210] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] bg-[#D6381D] hover:bg-[#B82C15] disabled:opacity-60 text-[#FFFDF9] font-medium text-sm px-4 py-3 inline-flex items-center justify-center gap-2 transition cursor-pointer focus-visible:outline-2 focus-visible:outline-[#121210]"
            >
              <span>{loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
