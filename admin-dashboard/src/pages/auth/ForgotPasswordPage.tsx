import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, Mail } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { AuthShell } from '../../components/auth/AuthShell';
import { forgotPasswordRequest } from '../../services/authApi';

interface ForgotPasswordPageProps {
  onNavigateLogin: () => void;
  onNavigateResetPassword: () => void;
}

export function ForgotPasswordPage({
  onNavigateLogin,
  onNavigateResetPassword,
}: ForgotPasswordPageProps) {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [confirmationMessage, setConfirmationMessage] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    setErrorMessage('');
    setSubmitting(true);
    try {
      const res = await forgotPasswordRequest(trimmedEmail);
      setConfirmationMessage(res.message);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to send password reset instructions.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Forgot Password"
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
      {confirmationMessage ? (
        <div className="space-y-4">
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-[#4DBB85]/45 bg-[#4DBB85]/12 p-4 text-[13px] text-[#2D8A5E]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{confirmationMessage}</span>
          </div>
          <button
            type="button"
            onClick={onNavigateResetPassword}
            className="h-10 w-full rounded-xl border border-[#E0E0E0] bg-white text-[13px] font-medium text-[#171717] hover:bg-[#F0F1F5]"
          >
            Already have a reset token? Enter it here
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
            <label htmlFor="forgot-email" className="block text-[12px] font-medium text-[#171717]">
              Email Address
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#888888]" />
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your administrator email address"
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
            <span>{submitting ? 'Sending...' : 'Send Reset Link'}</span>
          </button>
        </form>
      )}
    </AuthShell>
  );
}
