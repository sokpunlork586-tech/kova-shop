import type { ReactNode } from 'react';

interface AuthShellProps {
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthShell({ title, children, footer }: AuthShellProps) {
  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center bg-[#F0F1F5] px-4 py-8 text-[#171717] sm:px-6"
      style={{ fontFamily: '"Inter", "DM Sans", sans-serif' }}
    >
      <div className="w-full max-w-[440px]">
        <div className="rounded-2xl border border-[#E0E0E0] bg-white p-6 shadow-[0_8px_30px_rgba(23,23,23,0.05)] sm:p-8">
          {/* Header: Store Logo + Name + Admin Portal */}
          <div className="flex flex-col items-center text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#171717] text-white shadow-xs">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="2.5" y="2.5" width="19" height="19" stroke="currentColor" strokeWidth="1.75" />
                <path
                  d="M8.5 7V17M8.5 12L15.5 7M11.2 10.1L15.8 17"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="square"
                />
              </svg>
            </div>
            <p className="mt-3 text-[16px] font-semibold tracking-tight text-[#171717]">
              MinimalStore
            </p>
            <p className="text-[12px] font-medium tracking-wide text-[#888888]">Admin Portal</p>
          </div>

          <div className="mt-5 border-t border-[#E0E0E0]/80 pt-3">
            <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#171717]">
              {title}
            </h1>
           
            <div className="mt-5">{children}</div>
          </div>

          {footer && (
            <div className="mt-6 border-t border-[#E0E0E0]/80 pt-4 text-center text-[13px] text-[#888888]">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
