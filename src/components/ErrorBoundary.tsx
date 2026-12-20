import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let message = 'Terjadi kendala saat menampilkan halaman.';
    if (error.message.includes('permission') || error.message.includes('Missing or insufficient')) {
      message = 'Akses data ditolak. Pastikan kamu sudah masuk dengan akun Google yang tergabung di jurnal ini.';
    } else if (error.message.includes('Quota exceeded')) {
      message = 'Kuota harian database sedang penuh. Silakan coba lagi besok pagi.';
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--color-canvas)] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl p-8 text-center">
            <h1 className="font-display text-2xl font-semibold text-[var(--color-ink)] mb-2">
              Ada sedikit gangguan
            </h1>
            <p className="text-sm text-[var(--color-muted)] leading-relaxed mb-6">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--color-sage)] hover:bg-[var(--color-sage-hover)] text-white text-sm font-medium transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Muat ulang
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
