/** Kleine gemeinsame Bausteine: Symbolknopf mit Tooltip, Tastenkürzel-Anzeige. */
import * as Tooltip from '@radix-ui/react-tooltip';
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Icon } from './icons';

export function Tip({ label, kbd, children, side = 'bottom' }: { label: ReactNode; kbd?: string; children: ReactNode; side?: 'top' | 'bottom' | 'left' | 'right' }) {
  return (
    <Tooltip.Root delayDuration={350}>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className="tip" side={side} sideOffset={6}>{label}{kbd && <kbd>{kbd}</kbd>}</Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

type IBProps = ButtonHTMLAttributes<HTMLButtonElement> & { icon: string; label: string; kbd?: string; pressed?: boolean; side?: 'top' | 'bottom' | 'left' | 'right'; size?: number };
/** Symbolknopf: hat immer einen zugänglichen Namen und einen Tooltip. */
export const IconButton = forwardRef<HTMLButtonElement, IBProps>(function IconButton({ icon, label, kbd, pressed, side, size = 16, className = '', ...rest }, ref) {
  return (
    <Tip label={label} kbd={kbd} side={side}>
      <button ref={ref} type="button" className={`ib ${className}`} aria-label={label} aria-pressed={pressed} {...rest}><Icon name={icon} size={size} /></button>
    </Tip>
  );
});

export const Kbd = ({ children }: { children: ReactNode }) => <kbd className="kbd">{children}</kbd>;
