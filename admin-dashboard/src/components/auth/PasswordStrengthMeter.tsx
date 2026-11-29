import { Check, Circle } from 'lucide-react';

export interface PasswordRuleResult {
  id: string;
  label: string;
  passed: boolean;
}

export function evaluatePasswordRules(password: string): {
  rules: PasswordRuleResult[];
  score: number;
  isValid: boolean;
  strengthLabel: string;
} {
  const rules: PasswordRuleResult[] = [
    { id: 'len', label: 'Minimum 8 characters', passed: password.length >= 8 },
    { id: 'upper', label: 'At least one uppercase letter', passed: /[A-Z]/.test(password) },
    { id: 'lower', label: 'At least one lowercase letter', passed: /[a-z]/.test(password) },
    { id: 'num', label: 'At least one number', passed: /[0-9]/.test(password) },
    { id: 'sym', label: 'At least one special character', passed: /[^A-Za-z0-9]/.test(password) },
  ];
  const score = rules.filter((r) => r.passed).length;
  const isValid = score === rules.length;
  const strengthLabel =
    score <= 1 ? 'Very Weak' : score === 2 ? 'Weak' : score === 3 ? 'Fair' : score === 4 ? 'Good' : 'Strong';
  return { rules, score, isValid, strengthLabel };
}

export function PasswordStrengthMeter({ password }: { password: string }) {
  if (!password) return null;
  const { rules, score, strengthLabel } = evaluatePasswordRules(password);

  const barColor =
    score <= 2 ? 'bg-[#E66B6B]' : score === 3 ? 'bg-[#F2B84B]' : score === 4 ? 'bg-[#2799E8]' : 'bg-[#4DBB85]';

  return (
    <div className="mt-2.5 rounded-xl border border-[#E0E0E0] bg-[#F0F1F5]/55 p-3">
      <div className="flex items-center justify-between text-[11px] font-medium">
        <span className="text-[#888888]">Password strength</span>
        <span className="text-[#171717]">{strengthLabel}</span>
      </div>
      <div className="mt-1.5 grid grid-cols-5 gap-1">
        {[1, 2, 3, 4, 5].map((step) => (
          <div
            key={step}
            className={`h-1.5 rounded-full transition-colors ${
              score >= step ? barColor : 'bg-[#E0E0E0]'
            }`}
          />
        ))}
      </div>
      <ul className="mt-2.5 space-y-1">
        {rules.map((rule) => (
          <li
            key={rule.id}
            className={`flex items-center gap-1.5 text-[11px] ${
              rule.passed ? 'text-[#2D8A5E]' : 'text-[#888888]'
            }`}
          >
            {rule.passed ? (
              <Check className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Circle className="h-3 w-3 shrink-0" />
            )}
            <span>{rule.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
