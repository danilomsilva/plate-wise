import { LoaderCircle } from 'lucide-react';
import { ScreenLayout } from './ScreenLayout';

export function AppLoading() {
  return (
    <ScreenLayout>
      <div className="flex flex-1 items-center justify-center">
        <LoaderCircle size={28} className="animate-spin text-ink-muted" aria-label="Loading" />
      </div>
    </ScreenLayout>
  );
}
