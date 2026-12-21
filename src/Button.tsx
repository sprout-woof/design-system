import type { ButtonHTMLAttributes } from 'react';

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement>;

/** Figma Button/Primary (original_id: 2:5). */
export function Button({ children = 'Button', className = '', type = 'button', ...props }: ButtonProps) {
  return (
    <button type={type} className={['sprout-button', className].filter(Boolean).join(' ')} {...props}>
      {children}
    </button>
  );
}
