import { AlertCircle, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { AuthShell } from '../../components/auth/AuthShell';

interface LoginPageProps {
  onSuccess: () => void;
  onNavigateRegister: () => void;
  onNavigateForgotPassword: () => void;
}

export function LoginPage({
  onSuccess,
  onNavigateRegister,
  onNavigateForgotPassword,
}: LoginPageProps) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage('Please enter a valid administrator email address.');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setErrorMessage('');
    setSubmitting(true);
    try {
      await login(trimmedEmail, password, rememberMe);
      onSuccess();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Sign in to Admin Dashboard"
      footer={
        <span>
          Don&apos;t have an account?{' '}
          <button
            type="button"
            onClick={onNavigateRegister}
            className="font-medium text-[#2799E8] hover:underline"
          >
            Register
          </button>
        </span>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[#E66B6B]/45 bg-[#E66B6B]/10 px-3.5 py-2.5 text-[12px] font-medium text-[#B93838]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div>
          <label htmlFor="admin-login-email" className="block text-[12px] font-medium text-[#171717]">
            Email Address
          </label>
          <div className="relative mt-1.5">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#888888]" />
            <input
              id="admin-login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
              className="h-10 w-full rounded-xl border border-[#E0E0E0] bg-white pl-9 pr-3 text-[13px] text-[#171717] placeholder:text-[#888888] transition-colors focus:border-[#2799E8] focus:outline-none"
              required
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="admin-login-password"
              className="block text-[12px] font-medium text-[#171717]"
            >
              Password
            </label>
            <button
              type="button"
              onClick={onNavigateForgotPassword}
              className="text-[12px] font-medium text-[#2799E8] hover:underline"
            >
              Forgot Password?
            </button>
          </div>
          <div className="relative mt-1.5">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#888888]" />
            <input
              id="admin-login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="h-10 w-full rounded-xl border border-[#E0E0E0] bg-white pl-9 pr-10 text-[13px] text-[#171717] placeholder:text-[#888888] transition-colors focus:border-[#2799E8] focus:outline-none"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#888888] hover:bg-[#F0F1F5] hover:text-[#171717]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] text-[#171717]">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-[#E0E0E0] text-[#2799E8] focus:ring-[#2799E8]"
            />
            <span>Remember Me</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#2799E8] text-[13px] font-semibold text-white transition-colors hover:bg-[#1E87D1] disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
        </button>
      </form>
    </AuthShell>
  );
}
