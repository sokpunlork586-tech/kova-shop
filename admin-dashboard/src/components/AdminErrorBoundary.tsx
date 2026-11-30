import { Component, type ErrorInfo, type ReactNode } from 'react';
import { captureAdminError } from '../lib/sentry';

interface AdminErrorBoundaryProps {
  children: ReactNode;
}

interface AdminErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class AdminErrorBoundary extends Component<
  AdminErrorBoundaryProps,
  AdminErrorBoundaryState
> {
  constructor(props: AdminErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): AdminErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected dashboard error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('AdminErrorBoundary caught error:', error, info);
    captureAdminError(error, { componentStack: info.componentStack });
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F0F1F5] p-6 text-[#171717]">
        <div className="w-full max-w-md rounded-xl border border-[#E0E0E0] bg-white p-8 shadow-sm">
          <p className="text-[12px] font-medium text-[#888888]">MinimalStore · Admin Portal</p>
          <h1 className="mt-2 text-[20px] font-semibold text-[#171717]">
            Unable to render view
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-[#888888]">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 inline-flex h-10 items-center justify-center rounded-lg bg-[#2799E8] px-4 text-[13px] font-medium text-white hover:bg-[#1E87D1]"
          >
            Reload Dashboard
          </button>
        </div>
      </div>
    );
  }
}
