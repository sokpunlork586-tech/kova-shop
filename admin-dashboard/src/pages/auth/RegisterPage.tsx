import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { AuthShell } from '../../components/auth/AuthShell';
import {
  evaluatePasswordRules,
  PasswordStrengthMeter,
} from '../../components/auth/PasswordStrengthMeter';
import { registerAdminRequest } from '../../services/authApi';

interface RegisterPageProps {
  initialInviteCode?: string;
  onNavigateLogin: () => void;
}

export function RegisterPage({ initialInviteCode = '', onNavigateLogin }: RegisterPageProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [invitationCode, setInvitationCode] = useState(initialInviteCode);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const passwordEvaluation = evaluatePasswordRules(password);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (!fullName.trim() || fullName.trim().length < 2) {
      setErrorMessage('Please enter your full name.');
      return;
    }
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }
    if (!passwordEvaluation.isValid) {
      setErrorMessage('Password does not meet all required complexity rules.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Confirm password does not match.');
      return;
    }
    if (!invitationCode.trim()) {
      setErrorMessage('A valid Super Admin invitation code is required.');
      return;
    }

    setErrorMessage('');
    setSubmitting(true);
    try {
      const created = await registerAdminRequest({
        full_name: fullName.trim(),
        email: trimmedEmail,
        phone: phone.trim() || undefined,
        password,
        confirm_password: confirmPassword,
        invitation_code: invitationCode.trim(),
      });
      setSuccessMessage(
        `Administrator account created for ${created.email} with role ${created.role}. Redirecting to sign in...`
      );
      window.setTimeout(() => {
        onNavigateLogin();
      }, 1500);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to register administrator account.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Create Admin Account"
      footer={
        <span>
          Already have an administrator account?{' '}
          <button
            type="button"
            onClick={onNavigateLogin}
            className="font-medium text-[#2799E8] hover:underline"
          >
            Sign In
          </button>
        </span>
      }
    >
      <div className="mb-4 flex items-start gap-2 rounded-xl border border-[#2799E8]/25 bg-[#E8F4FC]/60 px-3.5 py-2.5 text-[12px] text-[#171717]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2799E8]" />
        <span>
          Public registration is disabled. Your role is assigned directly by your invitation.
        </span>
      </div>

      {successMessage ? (
        <div
          role="status"
          className="space-y-3 rounded-xl border border-[#4DBB85]/45 bg-[#4DBB85]/12 p-4 text-[13px] text-[#2D8A5E]"
        >
          <div className="flex items-start gap-2 font-medium">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={onNavigateLogin}
            className="h-9 w-full rounded-xl bg-[#2799E8] text-[13px] font-semibold text-white hover:bg-[#1E87D1]"
          >
            Proceed to Sign In
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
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
            <label htmlFor="reg-full-name" className="block text-[12px] font-medium text-[#171717]">
              Full Name
            </label>
            <div className="relative mt-1">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#888888]" />
              <input
                id="reg-full-name"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
                className="h-10 w-full rounded-xl border border-[#E0E0E0] bg-white pl-9 pr-3 text-[13px] focus:border-[#2799E8] focus:outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-[12px] font-medium text-[#171717]">
              Email Address
            </label>
            <div className="relative mt-1">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#888888]" />
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your invited email address"
                className="h-10 w-full rounded-xl border border-[#E0E0E0] bg-white pl-9 pr-3 text-[13px] focus:border-[#2799E8] focus:outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-phone" className="block text-[12px] font-medium text-[#171717]">
              Phone Number <span className="font-normal text-[#888888]">(optional)</span>
            </label>
            <div className="relative mt-1">
              <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#888888]" />
              <input
                id="reg-phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+855 12 345 678"
                className="h-10 w-full rounded-xl border border-[#E0E0E0] bg-white pl-9 pr-3 text-[13px] focus:border-[#2799E8] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-invite" className="block text-[12px] font-medium text-[#171717]">
              Invitation Code
            </label>
            <div className="relative mt-1">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#888888]" />
              <input
                id="reg-invite"
                type="text"
                value={invitationCode}
                onChange={(e) => setInvitationCode(e.target.value)}
                placeholder="Enter invitation code (e.g. KOVA-...)"
                className="h-10 w-full rounded-xl border border-[#E0E0E0] bg-white pl-9 pr-3 font-mono text-[12px] focus:border-[#2799E8] focus:outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-[12px] font-medium text-[#171717]">
              Password
            </label>
            <div className="relative mt-1">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#888888]" />
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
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
            <PasswordStrengthMeter password={password} />
          </div>

          <div>
            <label
              htmlFor="reg-confirm-password"
              className="block text-[12px] font-medium text-[#171717]"
            >
              Confirm Password
            </label>
            <div className="relative mt-1">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#888888]" />
              <input
                id="reg-confirm-password"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                className="h-10 w-full rounded-xl border border-[#E0E0E0] bg-white pl-9 pr-10 text-[13px] focus:border-[#2799E8] focus:outline-none"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label={showConfirm ? 'Hide confirmation password' : 'Show confirmation password'}
                className="absolute right-2.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#888888] hover:bg-[#F0F1F5]"
              >
                {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {confirmPassword && confirmPassword !== password && (
              <p className="mt-1 text-[11px] font-medium text-[#B93838]">
                Passwords do not match.
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#2799E8] text-[13px] font-semibold text-white transition-colors hover:bg-[#1E87D1] disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{submitting ? 'Creating Account...' : 'Create Admin Account'}</span>
          </button>
        </form>
      )}
    </AuthShell>
  );
}
