import { useState, type FormEvent } from 'react';
import { ArrowRight, Bird, Eye, EyeOff, LockKeyhole, ShieldCheck } from 'lucide-react';
import { encryptPasswordForLogin } from '../auth/crypto';
import { cryptoSummary, saveSession, type AuthSession } from '../auth/session';

interface LoginPanelProps {
  onLogin: (session: AuthSession) => void;
}

export function LoginPanel({ onLogin }: LoginPanelProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanUsername = username.trim();
    if (!cleanUsername || !password) {
      setError('Username dan kata sandi wajib diisi.');
      return;
    }

    setIsLoading(true);
    setError('');
    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          username: cleanUsername,
          encryptedPassword: encryptPasswordForLogin(password),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as AuthSession & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || `Gagal masuk (HTTP ${response.status}). Cek koneksi ke server API.`);
      }
      if (!payload.token || !payload.username || typeof payload.expiresAt !== 'number') {
        throw new Error('Respons login tidak valid.');
      }

      saveSession(payload);
      onLogin(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk. Coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#181715] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-[420px]">
        <div className="flex items-center gap-2.5 mb-7">
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#181715] text-[#FAF8F5]">
            <Bird className="w-5 h-5" />
          </span>
          <div>
            <h1 className="font-serif text-2xl font-semibold tracking-tight leading-tight">Jejak Sayap</h1>
            <p className="text-[11px] text-[#6B655D]">Studio Pembuat Animasi Sketsa 2D</p>
          </div>
        </div>

        <form
          onSubmit={(event) => void handleSubmit(event)}
          className="rounded-2xl border border-[#E3DDD2] bg-white/70 p-6 sm:p-7 shadow-[0_12px_40px_rgba(24,23,21,0.05)] space-y-5"
        >
          <div>
            <h2 className="font-serif text-xl font-semibold">Masuk ke Studio</h2>
            <p className="mt-1 text-xs text-[#6B655D] leading-relaxed">
              Kata sandi dienkripsi di perangkatmu sebelum dikirim ke server.
            </p>
          </div>

          <label className="block space-y-1.5">
            <span className="block text-xs font-medium text-[#4A453E]">Username</span>
            <input
              type="text"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              autoFocus
              placeholder="admin"
              className="w-full px-3 py-2.5 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-sm text-[#181715] placeholder:text-[#A9A198] focus:outline-none focus:border-[#2C5282] focus:ring-2 focus:ring-[#2C5282]/10"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="block text-xs font-medium text-[#4A453E]">Kata sandi</span>
            <span className="relative block">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                placeholder="••••••••"
                className="w-full px-3 py-2.5 pr-10 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-sm text-[#181715] placeholder:text-[#A9A198] focus:outline-none focus:border-[#2C5282] focus:ring-2 focus:ring-[#2C5282]/10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                className="absolute inset-y-0 right-0 px-3 inline-flex items-center text-[#6B655D] hover:text-[#181715] cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </span>
          </label>

          {error && (
            <p role="alert" className="text-xs font-medium text-[#9B2C2C] rounded-lg bg-[#9B2C2C]/5 border border-[#9B2C2C]/20 px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#181715] text-[#FAF8F5] text-sm font-medium hover:bg-[#2E2C28] disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <LockKeyhole className="w-4 h-4" />
            <span>{isLoading ? 'Memverifikasi...' : 'Masuk'}</span>
            {!isLoading && <ArrowRight className="w-4 h-4" />}
          </button>

          <div className="rounded-lg border border-[#2C5282]/20 bg-[#2C5282]/5 px-3 py-2.5 space-y-1">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#1E3A5F]">
              <ShieldCheck className="w-3.5 h-3.5" />
              Kriptografi aktif: {cryptoSummary()}
            </p>
            <p className="text-[10px] text-[#6B655D] leading-relaxed">
              Kata sandi diubah dua kali (Caesar lalu Vigenère), didekripsi server, lalu dibandingkan.
              Ini untuk pembelajaran — bukan pengganti TLS/HTTPS.
            </p>
          </div>

          <p className="text-center text-[10px] text-[#8C857B]">
            Akun demo: <span className="font-medium text-[#5C564E]">admin</span> /{' '}
            <span className="font-medium text-[#5C564E]">jejaksayap2026</span>
          </p>
        </form>
      </div>
    </div>
  );
}
