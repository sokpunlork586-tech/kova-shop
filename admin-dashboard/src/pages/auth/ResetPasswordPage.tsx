import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Loader2, Lock } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { AuthShell } from '../../components/auth/AuthShell';
import {
  evaluatePasswordRules,
  PasswordStrengthMeter,
} from '../../components/auth/PasswordStrengthMeter';
import { resetPasswordRequest } from '../../services/authApi';

interface ResetPasswordPageProps {
  initialToken?: string;
  onNavigateLogin: () => void;
}

export function ResetPasswordPage({
  initialToken = '',
  onNavigateLogin,
}: ResetPasswordPageProps) {
  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const pwRules = evaluatePasswordRules(newPassword);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (!token.trim()) {
      setErrorMessage('Please provide the password reset token.');
      return;
    }
    if (!pwRules.isValid) {
      setErrorMessage('New password does not meet all security requirements.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('Confirm password does not match.');
      return;
    }

    setErrorMessage('');
    setSubmitting(true);
    try {
      const res = await resetPasswordRequest({
        token: token.trim(),
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setSuccessMessage(res.message);
      window.setTimeout(() => {
        onNavigateLogin();
      }, 1500);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Reset Administrator Password"
      footer={
        <button
          type="button"
          onClick={onNavigateLogin}
          className="inline-flex items-center gap-1.5 font-medium text-[#2799E8] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Sign In</span>
        </button>
      }
    >
      {successMessage ? (
        <div className="space-y-4">
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-[#4DBB85]/45 bg-[#4DBB85]/12 p-4 text-[13px] text-[#2D8A5E]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={onNavigateLogin}
            className="h-10 w-full rounded-xl bg-[#2799E8] text-[13px] font-semibold text-white hover:bg-[#1E87D1]"
          >
            Return to Sign In
          </button>
        </div>
      ) : (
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
            <label htmlFor="reset-token" className="block text-[12px] font-medium text-[#171717]">
              Reset Token
            </label>
            <div className="relative mt-1.5">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#888888]" />
              <input
                id="reset-token"
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste your password reset token"
                className="h-10 w-full rounded-xl border border-[#E0E0E0] bg-white pl-9 pr-3 font-mono text-[12px] focus:border-[#2799E8] focus:outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="reset-new-pw" className="block text-[12px] font-medium text-[#171717]">
              New Password
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#888888]" />
              <input
                id="reset-new-pw"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter a strong new password"
                className="h-10 w-full rounded-xl border border-[#E0E0E0] bg-white pl-9 pr-10 text-[13px] focus:border-[#2799E8] focus:outline-none"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#888888] hover:bg-[#F0F1F5]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <PasswordStrengthMeter password={newPassword} />
          </div>

          <div>
            <label htmlFor="reset-confirm-pw" className="block text-[12px] font-medium text-[#171717]">
              Confirm New Password
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#888888]" />
              <input
                id="reset-confirm-pw"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm your new password"
                className="h-10 w-full rounded-xl border border-[#E0E0E0] bg-white pl-9 pr-3 text-[13px] focus:border-[#2799E8] focus:outline-none"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#2799E8] text-[13px] font-semibold text-white transition-colors hover:bg-[#1E87D1] disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{submitting ? 'Updating Password...' : 'Reset Password'}</span>
          </button>
        </form>
      )}
    </AuthShell>
  );
}
