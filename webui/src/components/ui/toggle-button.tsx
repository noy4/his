import { cn } from 'cn'
import type { ComponentProps } from 'react'

export function ToggleButton({ pressed = false, className, ...props }: ComponentProps<'button'> & { pressed?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      aria-pressed={pressed}
      className={cn(
        'inline-flex size-6.5 shrink-0 items-center justify-center rounded-sm transition-colors',
        pressed
          ? 'bg-bg-3 text-text'
          : 'text-muted hover:bg-bg-3 hover:text-text',
        className,
      )}
    />
  )
}
