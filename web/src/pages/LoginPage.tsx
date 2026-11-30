import { FormEvent, useState } from 'react';
import { Loader2, Lock, Scissors, User as UserIcon } from 'lucide-react';
import { apiFetch, setAuthToken } from '../lib/api';
import { User } from '../types';

interface LoginPageProps {
  onLoginSuccess: (user: User) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function LoginPage({ onLoginSuccess, onNotify }: LoginPageProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      onNotify('error', 'Please enter username and password.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiFetch<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: trimmedUser, password }),
      });
      setAuthToken(data.token);
      onNotify('success', 'Welcome back to TailorFlow.');
      onLoginSuccess(data.user);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Login failed';
      onNotify('error', message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen w-full max-w-full items-center justify-center overflow-x-hidden bg-[#0A0B0D] px-3 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto w-[calc(100vw-1.5rem)] max-w-sm rounded-2xl border border-white/[0.08] bg-[#141519] p-5 shadow-2xl sm:w-full sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#0A0B0D]">
            <Scissors className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">TailorFlow</h1>
          <p className="mt-1 text-sm text-[#8A919E]">Sign in to manage shop orders</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="username" className="mb-1.5 block text-xs font-medium text-[#8A919E]">
              Username
            </label>
            <div className="relative">
              <UserIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A919E]" />
              <input
                id="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="owner"
                className="w-full rounded-xl border border-white/[0.12] bg-[#0A0B0D] py-3 pl-10 pr-3 text-sm text-white placeholder:text-[#5B616E] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/30"
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-xs font-medium text-[#8A919E]">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A919E]" />
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-white/[0.12] bg-[#0A0B0D] py-3 pl-10 pr-3 text-sm text-white placeholder:text-[#5B616E] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/30"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0052FF] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0045D8] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing in...
              </>
            ) : (
              'Sign In'
            )}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[#5B616E]">
          Default seed login: <span className="font-medium text-[#8A919E]">owner</span> /{' '}
          <span className="font-medium text-[#8A919E]">tailor123</span>
        </p>
      </div>
    </div>
  );
}
