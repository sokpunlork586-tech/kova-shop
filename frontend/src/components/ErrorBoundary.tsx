import { Component, type ErrorInfo, type ReactNode } from 'react';
import { FIREBASE_PROJECT_ID, FIRESTORE_DATABASE_ID } from '../firebase';
import { captureFrontendError } from '../lib/sentry';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isFreeReadQuota: boolean;
  isQuota: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isFreeReadQuota: false,
      isQuota: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error.message || 'An unexpected error occurred.';
    let readable = raw;
    try {
      const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
      if (parsed && typeof parsed.error === 'string') {
        readable = parsed.error;
      }
    } catch {
      // Non-JSON error message
    }

    const isFreeReadQuota = raw.includes(
      "Quota exceeded for quota metric 'Free daily read units per project (free tier database)'"
    );
    const isQuota = isFreeReadQuota || raw.includes('Quota exceeded') || raw.includes('resource-exhausted');

    return {
      hasError: true,
      message: readable,
      isFreeReadQuota,
      isQuota,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught error:', error, info);
    captureFrontendError(error, { componentStack: info.componentStack });
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const upgradeUrl = `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/firestore/databases/${FIRESTORE_DATABASE_ID}/data?openUpgradeDialog=true`;

    return (
      <div className="flex min-h-screen items-center justify-center bg-white px-6 py-16 text-[#202020]">
        <div className="w-full max-w-md border border-[#202020]/12 bg-[#FAFAFA] p-8">
          <p className="text-[12px] text-[#888888]">KOVA · Service Notice</p>
          <h1 className="mt-2 text-[20px] font-medium text-[#202020]">
            {this.state.isQuota ? 'Daily Database Quota Reached' : 'Something went wrong'}
          </h1>
          <p className="mt-3 text-[13px] leading-relaxed text-[#202020]/75">
            {this.state.isQuota
              ? 'Firestore free-tier usage quota has been reached for today and resets tomorrow.'
              : this.state.message}
          </p>
          {this.state.isFreeReadQuota && (
            <a
              href={upgradeUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-block text-[13px] font-medium text-[#202020] underline underline-offset-4"
            >
              View Firestore Database Quota in Firebase Console
            </a>
          )}
          <div className="mt-6">
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '', isFreeReadQuota: false, isQuota: false });
                window.location.reload();
              }}
              className="h-10 bg-[#202020] px-5 text-[13px] font-medium text-white hover:bg-[#353535]"
            >
              Reload Storefront
            </button>
          </div>
        </div>
      </div>
    );
  }
}
