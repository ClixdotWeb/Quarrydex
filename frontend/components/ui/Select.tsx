import * as React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { ChevronDown } from 'lucide-react';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {}

const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <div className="relative w-full">
        <select
          className={twMerge(
            clsx(
              'w-full h-10 appearance-none rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-zinc-900 px-3.5 pr-9 text-xs font-medium text-zinc-900 dark:text-zinc-100 shadow-sm transition-all hover:border-black/20 dark:hover:border-white/20 focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-white disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer',
              className,
            ),
          )}
          ref={ref}
          {...props}
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
      </div>
    );
  },
);
Select.displayName = 'Select';

export { Select };
