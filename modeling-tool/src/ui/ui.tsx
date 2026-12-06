/** Kleine gemeinsame Bausteine: Symbolknopf mit Tooltip, Tastenkürzel-Anzeige. */
import * as Tooltip from '@radix-ui/react-tooltip';
import { forwardRef, useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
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

/**
 * Werkzeugleiste mit einem Tab-Stopp (UX-065): Tab springt hinein (auf das aktive Werkzeug) und wieder heraus,
 * Pfeiltasten, Pos1 und Ende wählen innerhalb.
 */
export function useRovingToolbar<T extends HTMLElement>(orientation: 'horizontal' | 'vertical') {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const items = () => [...el.querySelectorAll<HTMLElement>('button:not(:disabled)')];
    const sync = (cur?: HTMLElement | null) => {
      const it = items();
      const active = (cur && it.includes(cur) && cur) || it.find((b) => b.getAttribute('aria-pressed') === 'true') || it[0];
      it.forEach((b) => { b.tabIndex = b === active ? 0 : -1; });
    };
    sync();
    const next = orientation === 'vertical' ? 'ArrowDown' : 'ArrowRight', prev = orientation === 'vertical' ? 'ArrowUp' : 'ArrowLeft';
    const onKey = (e: KeyboardEvent) => {
      const it = items(); const i = it.indexOf(document.activeElement as HTMLElement); if (i < 0) return;
      const to = e.key === next ? (i + 1) % it.length : e.key === prev ? (i - 1 + it.length) % it.length : e.key === 'Home' ? 0 : e.key === 'End' ? it.length - 1 : -1;
      if (to < 0) return;
      e.preventDefault(); e.stopPropagation();
      sync(it[to]); it[to].focus();
    };
    const onFocus = (e: FocusEvent) => sync(e.target as HTMLElement);
    const mo = new MutationObserver(() => { if (!el.contains(document.activeElement)) sync(); });
    mo.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed', 'disabled'] });
    el.addEventListener('keydown', onKey); el.addEventListener('focusin', onFocus);
    return () => { mo.disconnect(); el.removeEventListener('keydown', onKey); el.removeEventListener('focusin', onFocus); };
  }, [orientation]);
  return ref;
}

