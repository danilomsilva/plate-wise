import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';

interface ScreenLayoutProps {
  onBack?: () => void;
  headerRight?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}

export function ScreenLayout({ onBack, headerRight, footer, children }: ScreenLayoutProps) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-page">
      {(onBack || headerRight) && (
        <div className="flex items-center justify-between px-5 pt-4">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="-ml-1 p-1 text-icon"
            >
              <ChevronLeft size={22} strokeWidth={1.8} aria-hidden="true" />
            </button>
          ) : (
            <span />
          )}
          {headerRight}
        </div>
      )}
      <main className="flex flex-1 flex-col px-7 pt-6">{children}</main>
      {footer && (
        <div className="border-t border-hairline-soft bg-raised px-5 pt-4 pb-[30px]">{footer}</div>
      )}
    </div>
  );
}
