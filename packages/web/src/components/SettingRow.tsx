import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';

interface SettingRowProps {
  label: string;
  value?: ReactNode;
  onClick?: () => void;
}

export function SettingRow({ label, value, onClick }: SettingRowProps) {
  const inner = (
    <>
      <span className="text-[16px] text-ink">{label}</span>
      <span className="flex items-center gap-1.5 text-[15px] text-ink-quiet">
        {value}
        {onClick && <ChevronRight size={16} className="text-ink-hint" aria-hidden="true" />}
      </span>
    </>
  );

  const className = 'flex w-full items-center justify-between border-b border-hairline-soft py-3.5';

  return onClick ? (
    <button type="button" onClick={onClick} className={`${className} text-left`}>
      {inner}
    </button>
  ) : (
    <div className={className}>{inner}</div>
  );
}
