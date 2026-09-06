import type { ButtonHTMLAttributes } from 'react';

export function Button({ className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={`flex h-[52px] w-full items-center justify-center rounded-field bg-accent text-[17px] font-semibold text-page transition-colors hover:bg-accent-hover disabled:opacity-50 ${className}`}
      {...rest}
    />
  );
}
