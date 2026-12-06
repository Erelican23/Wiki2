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

/** Spaltenbreiten (UX-058): 220–420 px, gespeichert; als CSS-Variablen --hist-w / --insp-w */
const COL_KEY = { hist: 'ms.histW', insp: 'ms.inspW' } as const;
export function applySavedColumns() {
  for (const k of ['hist', 'insp'] as const) {
    const v = Number(localStorage.getItem(COL_KEY[k]));
    if (v >= 220 && v <= 420) document.documentElement.style.setProperty(`--${k}-w`, `${v}px`);
  }
}
const colWidth = (k: 'hist' | 'insp') => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(`--${k}-w`)) || (k === 'hist' ? 260 : 320);
function setColWidth(k: 'hist' | 'insp', w: number) {
  const v = Math.round(Math.min(420, Math.max(220, w)));
  document.documentElement.style.setProperty(`--${k}-w`, `${v}px`);
  try { localStorage.setItem(COL_KEY[k], String(v)); } catch { /* egal */ }
  window.dispatchEvent(new Event('resize'));
  return v;
}

/** Ziehbare Trennlinie mit Tastaturbedienung (Fokus + Pfeiltasten, Pos1/Ende) */
export function ColumnSplitter({ col, label }: { col: 'hist' | 'insp'; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const sync = (v: number) => ref.current?.setAttribute('aria-valuenow', String(v));
  useEffect(() => { sync(Math.round(colWidth(col))); }, [col]);
  const dir = col === 'hist' ? 1 : -1; // Verlauf wächst nach rechts, Bauteil-Spalte nach links
  const onDown = (e: React.PointerEvent) => {
    e.preventDefault();
    const x0 = e.clientX, w0 = colWidth(col);
    const move = (m: PointerEvent) => sync(setColWidth(col, w0 + dir * (m.clientX - x0)));
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); document.body.classList.remove('resizing'); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    document.body.classList.add('resizing');
  };
  const onKey = (e: React.KeyboardEvent) => {
    const w = colWidth(col);
    const to = e.key === 'ArrowLeft' ? w - dir * 16 : e.key === 'ArrowRight' ? w + dir * 16 : e.key === 'Home' ? 220 : e.key === 'End' ? 420 : null;
    if (to === null) return;
    e.preventDefault(); sync(setColWidth(col, to));
  };
  // display:contents-Hülle als Region: die Trennlinie liegt zwischen zwei Landmarken und braucht selbst eine (axe „region“)
  return <div role="region" aria-label={label} style={{ display: 'contents' }}><div ref={ref} className={`splitter ${col}`} role="separator" aria-orientation="vertical" aria-label={label} aria-valuemin={220} aria-valuemax={420} tabIndex={0}
    onPointerDown={onDown} onKeyDown={onKey} data-testid={`splitter-${col}`} /></div>;
}

