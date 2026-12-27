import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertOctagon, RotateCcw } from 'lucide-react';
import type { Lang } from '../i18n/translations';
import '../styles/shell.css';

export interface ErrorBoundaryProps {
  children: ReactNode;
  lang?: Lang;
  sectionLabel?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

const ERROR_COPY: Record<
  Lang,
  {
    title: string;
    sectionTitle: (section: string) => string;
    description: string;
    resetAction: string;
    reloadAction: string;
    unknownDetail: string;
  }
> = {
  en: {
    title: 'This section could not load',
    sectionTitle: (section) => `${section} could not load`,
    description:
      'Everything stays on your device. Reset this section to clear the last check and try again.',
    resetAction: 'Reset section',
    reloadAction: 'Reload page',
    unknownDetail: 'Unexpected display error in this local view.',
  },
  'zh-HK': {
    title: '這個部分暫時無法顯示',
    sectionTitle: (section) => `「${section}」暫時無法顯示`,
    description: '所有資料都只留在你的裝置。重設此部分以清除剛才的紀錄並再試一次。',
    resetAction: '重設此部分',
    reloadAction: '重新載入頁面',
    unknownDetail: '本機檢視出現未預期的顯示錯誤。',
  },
  'zh-CN': {
    title: '这一部分暂时无法显示',
    sectionTitle: (section) => `“${section}”暂时无法显示`,
    description: '所有数据都只留在你的设备上。重置此部分以清除刚才的记录并重试。',
    resetAction: '重置此部分',
    reloadAction: '重新加载页面',
    unknownDetail: '本地视图出现未预期的显示错误。',
  },
  ja: {
    title: 'この画面を表示できませんでした',
    sectionTitle: (section) => `「${section}」を表示できませんでした`,
    description: 'データはすべて端末内にとどまります。この部分をリセットして、もう一度お試しください。',
    resetAction: 'この部分をリセット',
    reloadAction: 'ページを再読み込み',
    unknownDetail: '端末内の表示で予期しないエラーが発生しました。',
  },
  es: {
    title: 'No se pudo mostrar esta sección',
    sectionTitle: (section) => `No se pudo mostrar ${section}`,
    description:
      'Todo permanece en tu dispositivo. Restablece esta sección para limpiar la prueba y volver a intentarlo.',
    resetAction: 'Restablecer sección',
    reloadAction: 'Recargar página',
    unknownDetail: 'Error de visualización inesperado en esta vista local.',
  },
};

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || '',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[KineTrust ErrorBoundary]', error, info.componentStack);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onReset?.();
  };

  private handleReload = (): void => {
    window.location.reload();
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const lang: Lang = this.props.lang ?? 'en';
    const copy = ERROR_COPY[lang] ?? ERROR_COPY.en;
    const heading = this.props.sectionLabel ? copy.sectionTitle(this.props.sectionLabel) : copy.title;
    const detail = this.state.errorMessage || copy.unknownDetail;

    return (
      <div className="kt-error-wrap" role="alert" data-testid="error-boundary-fallback">
        <div className="kt-error-card">
          <div className="kt-error-card__head">
            <AlertOctagon size={22} strokeWidth={1.85} className="kt-error-card__icon" aria-hidden="true" />
            <div>
              <h2 className="kt-error-card__title">{heading}</h2>
              <p className="kt-error-card__body">{copy.description}</p>
            </div>
          </div>
          <pre className="kt-error-card__detail">{detail}</pre>
          <div className="kt-error-card__actions">
            <button
              type="button"
              className="kt-error-btn-primary"
              data-testid="error-boundary-reset"
              onClick={this.handleReset}
            >
              <RotateCcw size={16} strokeWidth={1.85} aria-hidden="true" />
              <span>{copy.resetAction}</span>
            </button>
            <button
              type="button"
              className="kt-error-btn-secondary"
              data-testid="error-boundary-reload"
              onClick={this.handleReload}
            >
              <span>{copy.reloadAction}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
