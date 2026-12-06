/**
 * Mitte: 3D-Ansicht mit Werkzeugleiste (exklusiv), Maß- und Druckstatus, Ansichten, Werkzeugleisten unten.
 */
import * as Popover from '@radix-ui/react-popover';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { boundsOf } from '../core/geometry';
import { formatGermanNumber, parseGermanNumber } from '../core/expr';
import { fitsBed } from '../core/printers';
import type { PrintCheck } from '../core/checks';
import { holeDefaultDiameter, holeDiameterSource, holeMaxDiameter } from '../core/holes';
import { HOLE_STANDARDS } from '../core/model';
import { faceHit, listFaces, PALETTE, type Arrangement } from '../core/place';
import { Icon } from './icons';
import * as A from './state/actions';
import { set, useApp, type Tool } from './state/store';
import { IconButton, Kbd, useRovingToolbar } from './ui';
import { DRAG_MIME, Viewer, type ViewerHandle, type ViewName } from './Viewer';
import './styles/stage.css';

const fmt = (n: number, d = 1) => formatGermanNumber(n, d);

export function Stage({ children }: { children?: ReactNode }) {
  const shown = useApp((s) => s.shown);
  const tool = useApp((s) => s.tool);
  const insert = useApp((s) => s.insert);
  const clip = useApp((s) => s.clip);
  const compare = useApp((s) => s.compare);
  const selection = useApp((s) => s.selection);
  const display = useApp((s) => s.display);
  const fitKey = useApp((s) => s.fitKey);
  const dark = useApp((s) => s.dark);
  const stale = useApp((s) => !!s.shown && (s.paramErrors.length > 0 || s.unreadable.length > 0));
  const computing = useApp((s) => s.computing);
  const importing = useApp((s) => s.importing);
  const viewer = useRef<ViewerHandle>(null);
  const bed = useApp((s) => s.settings.printer?.bed ?? null);
  const checksAll = useApp((s) => s.checks);
  const focusId = useApp((s) => s.focusCheck);
  const showOver = useApp((s) => s.display.overhangs);
  const focused = focusId ? checksAll?.find((c) => c.id === focusId) : undefined;
  const marks = useMemo(() => {
    if (focused?.marks) return focused.marks;
    if (!showOver || !checksAll) return null;
    const parts = checksAll.filter((c) => c.marks?.length).map((c) => c.marks!);
    if (!parts.length) return null;
    const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  }, [focused, showOver, checksAll]);
  useEffect(() => { A.registerViewer((v) => viewer.current?.setView(v)); return () => A.registerViewer(null); }, []);
  // Vergleich an einem älteren Schritt: dieser Stand wird vorübergehend gezeigt (UX-071)
  const viewTris = compare?.view ?? shown?.triangles ?? null;
  const viewBox = useMemo(() => (compare?.view ? boundsOf(compare.view) : shown?.result.bbox ?? null), [compare, shown]);

  return (
    <main className={`stage ${tool === 'insert' && shown ? 'inserting' : ''}`} aria-label="Ansicht">
      <Viewer ref={viewer} triangles={viewTris} bbox={viewBox} fitKey={fitKey} stale={stale} dark={dark}
        showDims={display.dims && tool !== 'cut'} showEdges={display.edges} showGrid={display.grid} ghost={compare?.triangles ?? null}
        clip={tool === 'cut' ? clip : null} measure={tool === 'measure'} onMeasure={(m) => set({ measurement: m })}
        placing={tool === 'insert' ? insert.item : null} onPlace={(hit, item) => void A.placeAt(hit, item)} onSelect={tool === 'orbit' ? A.selectAt : undefined}
        bed={bed} fits={!bed || !shown || fitsBed(shown.result.bbox.size, bed) === 'ok'} marks={marks} pin={focused?.at ?? selection?.point ?? null} />
      {children}
      {shown && (
        <>
          <ToolRail />
          {tool === 'insert' && <InsertFlyout />}
          <Readout />
          <ViewControls />
          <div className="bottom-bars">
            {tool === 'insert' && <InsertHint />}
            {tool === 'measure' && <MeasureBar />}
            {tool === 'cut' && <ClipBar />}
            {compare && <CompareBar />}
          </div>
          {stale && <StaleBadge />}
        </>
      )}
      {(computing || importing) && <div className="busy-chip" data-testid="computing" role="status"><span className="spin" />{importing ? `Lese „${importing}“` : 'Berechne Geometrie'}</div>}
    </main>
  );
}

const TOOLS: { id: Tool; icon: string; label: string; kbd: string }[] = [
  { id: 'orbit', icon: 'orbit', label: 'Drehen und Verschieben', kbd: 'V' },
  { id: 'insert', icon: 'plus', label: 'Einfügen: Bohrung oder Form', kbd: 'I' },
  { id: 'measure', icon: 'measure', label: 'Messen: zwei Punkte anklicken', kbd: 'M' },
  { id: 'cut', icon: 'cut', label: 'Schnittansicht', kbd: 'S' },
];
function ToolRail() {
  const tool = useApp((s) => s.tool);
  const bar = useRovingToolbar<HTMLDivElement>('vertical');
  return (
    <div className="rail" role="toolbar" aria-label="Werkzeuge" aria-orientation="vertical" ref={bar}>
      {TOOLS.map((t) => <IconButton key={t.id} icon={t.icon} label={t.label} kbd={t.kbd} side="right" pressed={tool === t.id} className={tool === t.id ? 'on' : ''}
        onClick={() => A.setTool(t.id)} data-testid={`tool-${t.id}`} />)}
    </div>
  );
}

/** Kleine Schnittbilder der Elemente, bewusst schlicht */
const G: Record<string, ReactNode> = {
  hole: <><rect x="4" y="8" width="24" height="16" rx="2" /><rect className="cut" x="13" y="8" width="6" height="16" /></>,
  countersink: <><rect x="4" y="8" width="24" height="16" rx="2" /><path className="cut" d="M9 8h14l-4 5v11h-6V13z" /></>,
  counterbore: <><rect x="4" y="8" width="24" height="16" rx="2" /><path className="cut" d="M10 8h12v6h-3v10h-6V14h-3z" /></>,
  nut: <><rect x="4" y="8" width="24" height="16" rx="2" /><path className="cut" d="M9.5 8h13v5h-3.5v11h-6V13H9.5z" /></>,
  insert: <><rect x="4" y="8" width="24" height="16" rx="2" /><rect className="cut" x="12" y="8" width="8" height="10" /><path d="M12 10.5h8M12 13h8M12 15.5h8" className="thread" /></>,
  tap: <><rect x="4" y="8" width="24" height="16" rx="2" /><rect className="cut" x="14" y="8" width="4" height="12" /></>,
  circle: <><rect x="4" y="4" width="24" height="24" rx="3" /><circle className="cut" cx="16" cy="16" r="6" /></>,
  slot: <><rect x="4" y="4" width="24" height="24" rx="3" /><rect className="cut" x="8" y="12.5" width="16" height="7" rx="3.5" /></>,
  pocket: <><rect x="4" y="4" width="24" height="24" rx="3" /><rect className="cut" x="9" y="10" width="14" height="12" rx="2" /></>,
  boss: <><rect x="4" y="18" width="24" height="8" rx="2" /><rect className="add" x="11" y="7" width="10" height="11.5" rx="1" /></>,
};

function InsertFlyout() {
  const insert = useApp((s) => s.insert);
  const item = PALETTE.find((x) => x.id === insert.item)!;
  const isHole = item.spec.kind === 'hole';
  const kind = item.spec.holeKind ?? 'durchgang';
  const tol = useApp((s) => s.settings.tolerances);
  const profile = tol ? { screw: tol.screw } : null;
  const norm = holeDefaultDiameter(insert.standard, kind, profile);
  const max = holeMaxDiameter(insert.standard, kind);
  // Text wird beim Wechsel von Element oder Größe sofort auf den Normwert gesetzt (nicht erst nach dem Rendern)
  const key = `${insert.item}|${insert.standard}|${norm}`;
  const [state, setState] = useState({ key, text: fmt(insert.diameter ?? norm, 2) });
  const text = state.key === key ? state.text : fmt(insert.diameter ?? norm, 2);
  const setText = (t: string) => setState({ key, text: t });
  const n = parseGermanNumber(text);
  const err = Number.isNaN(n) ? 'Bitte eine Zahl eingeben' : n < 0.5 ? 'Mindestens 0,5 mm' : max !== undefined && n > max ? `Höchstens ${fmt(max, 1)} mm, sonst ist der Kopf zu klein` : null;
  const onDia = (t: string) => {
    setText(t);
    const v = parseGermanNumber(t);
    const ok = !Number.isNaN(v) && v >= 0.5 && (max === undefined || v <= max);
    A.setInsert({ diameter: ok && Math.abs(v - norm) > 1e-9 ? v : null });
  };
  const pick = (id: string) => A.setInsert({ item: id, diameter: null });
  const holes = PALETTE.filter((x) => x.spec.kind === 'hole');
  const shapes = PALETTE.filter((x) => x.spec.kind !== 'hole');

  return (
    <div className="flyout" role="dialog" aria-label="Einfügen" data-testid="palette">
      <div className="fly-h"><b>Einfügen</b><IconButton icon="x" size={14} label="Schließen (Esc)" onClick={() => A.setTool('orbit')} /></div>
      <div className="fly-l" id="fly-std">Schraubengröße</div>
      <div className="seg std" role="radiogroup" aria-labelledby="fly-std">
        {HOLE_STANDARDS.map((s) => <button key={s} type="button" role="radio" aria-checked={insert.standard === s} className={insert.standard === s ? 'on' : ''} onClick={() => A.setInsert({ standard: s, diameter: null })}>{s}</button>)}
      </div>
      {isHole && (
        <div className="fly-dia">
          <label htmlFor="fly-dia-in">{kind === 'kernloch' ? 'Kernloch Ø' : kind === 'einschmelz' ? 'Loch für Einsatz Ø' : 'Bohrung Ø'}</label>
          <span className={`num ${err ? 'err' : ''}`}><input id="fly-dia-in" inputMode="decimal" value={text} onChange={(e) => onDia(e.target.value)} aria-invalid={!!err} aria-describedby="fly-dia-hint" data-testid="insert-diameter"
            onKeyDown={(e) => {
              const v = parseGermanNumber(text); if (Number.isNaN(v)) return;
              if (e.key === 'ArrowUp') { e.preventDefault(); onDia(fmt(Math.round((v + 0.1) * 10) / 10, 2)); }
              if (e.key === 'ArrowDown') { e.preventDefault(); onDia(fmt(Math.max(0.5, Math.round((v - 0.1) * 10) / 10), 2)); }
            }} /><span className="unit">mm</span></span>
          {insert.diameter !== null && <button type="button" className="linklike small" onClick={() => onDia(fmt(norm, 2))}>Norm</button>}
          <div className="fly-hint" id="fly-dia-hint">{err ?? `${fmt(norm, 2)} mm: ${holeDiameterSource(insert.standard, kind, profile)}. Später rechts änderbar.`}</div>
        </div>
      )}
      <div className="fly-l">Für Schrauben</div>
      <div className="pal-grid">{holes.map((it) => <PalItem key={it.id} id={it.id} on={insert.item === it.id} onPick={pick} />)}</div>
      <div className="fly-l">Formen</div>
      <div className="pal-grid">{shapes.map((it) => <PalItem key={it.id} id={it.id} on={insert.item === it.id} onPick={pick} />)}</div>
      <ArrangeForm />
      <PlaceByForm />
    </div>
  );
}

/** Anordnung beim Einfügen (UX-025): einzeln, gespiegelt, Reihe, Raster */
function ArrangeForm() {
  const ar = useApp((s) => s.insert.arrange);
  const upd = (p: Partial<Arrangement>) => A.setInsert({ arrange: { ...ar, ...p } });
  const numIn = (v: number | undefined, onV: (n: number) => void, label: string, tid: string, unit?: string) => (
    <label><span>{label}</span><span className="num"><input inputMode="decimal" defaultValue={fmt(v ?? 0, 2)} aria-label={label} data-testid={tid}
      onChange={(e) => { const n = parseGermanNumber(e.target.value); if (Number.isFinite(n) && n > 0) onV(n); }} />{unit && <span className="unit">{unit}</span>}</span></label>
  );
  return (
    <div className="fly-form" data-testid="arrange">
      <div className="fly-l" id="fly-arr">Anordnung</div>
      <div className="seg" role="radiogroup" aria-labelledby="fly-arr">
        {([['single', 'Einzeln'], ['mirror', 'Gespiegelt'], ['row', 'Reihe'], ['grid', 'Raster']] as const).map(([k, l]) => (
          <button key={k} type="button" role="radio" aria-checked={ar.kind === k} className={ar.kind === k ? 'on' : ''} onClick={() => upd({ kind: k })} data-arrange={k}>{l}</button>
        ))}
      </div>
      {ar.kind !== 'single' && (
        <div className="fly-row two">
          <label><span>{ar.kind === 'mirror' ? 'Spiegeln in' : ar.kind === 'row' ? 'Richtung' : 'Erste Richtung'}</span>
            <select className="txt" value={ar.axis ?? 'X'} onChange={(e) => upd({ axis: e.target.value as 'X' | 'Y' | 'Z' })} data-testid="arrange-axis">
              {['X', 'Y', 'Z'].map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </label>
          {ar.kind !== 'mirror' && numIn(ar.n1, (n) => upd({ n1: Math.round(n) }), 'Anzahl', 'arrange-n1')}
          {ar.kind !== 'mirror' && numIn(ar.pitch1, (n) => upd({ pitch1: n }), 'Abstand', 'arrange-p1', 'mm')}
          {ar.kind === 'grid' && numIn(ar.n2, (n) => upd({ n2: Math.round(n) }), 'Anzahl quer', 'arrange-n2')}
          {ar.kind === 'grid' && numIn(ar.pitch2, (n) => upd({ pitch2: n }), 'Abstand quer', 'arrange-p2', 'mm')}
        </div>
      )}
      {ar.kind === 'mirror' && <div className="fly-hint">Zwei Elemente symmetrisch zur Flächenmitte, mit einem gemeinsamen Abstand. Liegt die Richtung nicht in der Fläche, gilt deren erste Achse.</div>}
    </div>
  );
}

/** Einfügen ohne Maus (UX-024): Fläche wählen, Abstand zur Flächenmitte, Enter oder „Einfügen“ */
function PlaceByForm() {
  const shown = useApp((s) => s.shown);
  const item = useApp((s) => s.insert.item);
  const faces = useMemo(() => (shown ? listFaces(shown.model, shown.result.scope, shown.triangles) : []), [shown]);
  const [faceId, setFaceId] = useState<string>('');
  const [d, setD] = useState(['0', '0']);
  const face = faces.find((f) => f.id === faceId) ?? faces[0];
  if (!face) return null;
  const nums = d.map(parseGermanNumber);
  const bad = nums.some((n) => Number.isNaN(n));
  const go = () => { if (!bad) void A.placeAt(faceHit(face, nums[0], nums[1]), item); };
  const AXN = ['X', 'Y', 'Z'];
  const key = (e: React.KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
  return (
    <div className="fly-form" data-testid="place-form">
      <div className="fly-l">Ohne Maus einfügen</div>
      <label className="fly-row"><span>Fläche</span>
        <select className="txt" value={face.id} onChange={(e) => setFaceId(e.target.value)} data-testid="place-face">
          {faces.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
      </label>
      <div className="fly-row two">
        {face.others.map((a, k) => (
          <label key={a}><span>Abstand {AXN[a]}</span>
            <span className={`num ${Number.isNaN(nums[k]) ? 'err' : ''}`}><input inputMode="decimal" value={d[k]} onChange={(e) => setD(k ? [d[0], e.target.value] : [e.target.value, d[1]])} onKeyDown={key} data-testid={`place-d${k + 1}`} aria-label={`Abstand ${AXN[a]} von der Flächenmitte in mm`} /><span className="unit">mm</span></span>
          </label>
        ))}
      </div>
      <button type="button" className="btn small" onClick={go} disabled={bad} data-testid="place-go"><Icon name="plus" size={13} />Einfügen</button>
    </div>
  );
}
function PalItem({ id, on, onPick }: { id: string; on: boolean; onPick: (id: string) => void }) {
  const it = PALETTE.find((x) => x.id === id)!;
  return (
    <button type="button" className={`pal-item ${on ? 'on' : ''}`} aria-pressed={on} draggable data-element={it.id} title={it.hint}
      onDragStart={(e) => { e.dataTransfer.setData(DRAG_MIME, it.id); e.dataTransfer.effectAllowed = 'copy'; onPick(it.id); }}
      onClick={() => onPick(it.id)}>
      <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">{G[it.icon]}</svg>
      <span>{it.label.replace(/(\p{L}{5,})(bohrung|mutter|tasche)/u, '$1\u00ad$2')}</span>
    </button>
  );
}

function InsertHint() {
  const insert = useApp((s) => s.insert);
  const item = PALETTE.find((x) => x.id === insert.item)!;
  const hole = item.spec.kind === 'hole';
  return (
    <div className="bar" data-testid="placebar" role="status">
      <span><b>{item.label}{hole ? ` ${insert.standard}` : ''}{hole && insert.diameter ? `, Ø ${fmt(insert.diameter, 2)} mm` : ''}</b>: ebene Fläche anklicken</span>
      <span className="small"><Kbd>Esc</Kbd> beendet</span>
    </div>
  );
}

function MeasureBar() {
  const m = useApp((s) => s.measurement);
  return (
    <div className="bar" data-testid="measurebar" role="status">
      {!m ? <span>Ersten Punkt anklicken, Ecken rasten ein</span> : !m.b ? <span>Zweiten Punkt anklicken</span>
        : <><b className="dimc">{fmt(m.dist, 2)} mm</b><span className="small">ΔX {fmt(m.d[0], 2)} · ΔY {fmt(m.d[1], 2)} · ΔZ {fmt(m.d[2], 2)}</span></>}
      <span className="small"><Kbd>Esc</Kbd> beendet</span>
    </div>
  );
}

function ClipBar() {
  const clip = useApp((s) => s.clip);
  const bbox = useApp((s) => s.shown?.result.bbox);
  if (!bbox) return null;
  const i = { x: 0, y: 1, z: 2 }[clip.axis];
  const setClip = (p: Partial<typeof clip>) => set((s) => ({ clip: { ...s.clip, ...p } }));
  return (
    <div className="bar" data-testid="clipbar">
      <b>Schnitt</b>
      <div className="seg" role="radiogroup" aria-label="Schnittachse">
        {(['x', 'y', 'z'] as const).map((a) => <button key={a} type="button" role="radio" aria-checked={clip.axis === a} className={clip.axis === a ? 'on' : ''} onClick={() => setClip({ axis: a })}>{a.toUpperCase()}</button>)}
      </div>
      <input type="range" min={0} max={1} step={0.005} value={clip.pos} onChange={(e) => setClip({ pos: Number(e.target.value) })} aria-label="Schnittposition" />
      <span className="num-label">{clip.axis.toUpperCase()} = {fmt(bbox.min[i] + (bbox.max[i] - bbox.min[i]) * clip.pos, 1)} mm</span>
      <IconButton icon="compare" size={14} label="Andere Seite zeigen" onClick={() => setClip({ flip: !clip.flip })} side="top" />
      <IconButton icon="x" size={14} label="Schnitt beenden (Esc)" onClick={() => A.setTool('orbit')} side="top" />
    </div>
  );
}

function CompareBar() {
  const c = useApp((s) => s.compare)!;
  return (
    <div className="bar" data-testid="comparebar">
      {c.view && <b data-testid="compare-view">Ansicht von Stand {c.after}</b>}
      <span><span className="sw now" aria-hidden="true" />Stand {c.after}</span>
      <span><span className="sw before" aria-hidden="true" />Stand {c.before} (vorher)</span>
      <button type="button" className="btn small" onClick={A.endCompare}>{c.view ? 'Zurück zu aktuell' : 'Vergleich beenden'}</button>
    </div>
  );
}

function StaleBadge() {
  const unreadable = useApp((s) => s.unreadable.length);
  const errors = useApp((s) => s.paramErrors);
  return (
    <div className="stale" data-testid="stale" role="alert">
      <Icon name="warn" size={14} />
      <div><b>Vorschau zeigt den letzten gültigen Stand.</b> {unreadable > 0 ? 'Eine Eingabe ist keine gültige Zahl.' : errors[0]}</div>
      <button type="button" className="btn small" onClick={A.revertDraft}>Eingabe verwerfen</button>
    </div>
  );
}

function Readout() {
  const shown = useApp((s) => s.shown)!;
  const checks = useApp((s) => s.checks);
  const size = shown.result.bbox.size;
  const lichte = shown.result.derived.find((d) => /licht/i.test(d.label));
  const warn = checks?.filter((c) => c.level !== 'ok') ?? [];
  return (
    <div className="readout" data-testid="dims">
      <span className="val">{fmt(size[0])} × {fmt(size[1])} × {fmt(size[2])} <small>mm</small></span>
      {lichte && <span className="sub">{lichte.label} {fmt(lichte.value, 2)} mm</span>}
      {/* Plakette öffnet die Befunde als Aufklapper, auch wenn die Bauteil-Spalte ausgeblendet ist (UX-032) */}
      <Popover.Root>
        <Popover.Trigger asChild>
          <button type="button" className={`pill ${!checks ? '' : warn.length ? 'warn' : 'ok'}`} data-testid="print-pill"
            onClick={() => document.getElementById('sec-checks')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
            {!checks ? 'Prüfe Druckbarkeit' : warn.length ? <><Icon name="warn" size={12} />{warn.length} {warn.length === 1 ? 'Hinweis' : 'Hinweise'}</> : <><Icon name="check" size={12} />Druckbar</>}
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className="pop checks-pop" align="start" sideOffset={6} data-testid="checks-pop" aria-label="Druckbarkeit">
            <b>Druckbarkeit</b>
            <ul className="checks">
              {!checks && <li className="check pending"><span className="spin" />Wird geprüft</li>}
              {checks?.map((c) => <CheckItem key={c.id} c={c} />)}
            </ul>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}

/** Befund als Listeneintrag; mit Stelle im Modell anklickbar (UX-015) */
export function CheckItem({ c }: { c: PrintCheck }) {
  const on = useApp((s) => s.focusCheck === c.id);
  const icon = <Icon name={c.level === 'ok' ? 'check' : 'warn'} size={14} />;
  if (!c.at && !c.marks?.length) return <li className={`check ${c.level}`}>{icon}{c.text}</li>;
  return (
    <li className={`check ${c.level}`}>
      <button type="button" className={`check-btn ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => A.focusCheck(c.id)} title={on ? 'Markierung ausblenden' : 'Im Modell zeigen'} data-check={c.id}>
        {icon}<span>{c.text}</span><Icon name="eye" size={12} />
      </button>
    </li>
  );
}

const VIEWS: [ViewName, string, string][] = [['iso', 'cube', 'Iso'], ['top', 'top', 'Oben'], ['front', 'front', 'Vorne'], ['side', 'side', 'Seite']];
function ViewControls() {
  const view = useApp((s) => s.view);
  const display = useApp((s) => s.display);
  const inspectorOpen = useApp((s) => s.inspectorOpen);
  const bar = useRovingToolbar<HTMLDivElement>('horizontal');
  return (
    <div className="views" role="toolbar" aria-label="Ansicht und Anzeige" ref={bar}>
      <div className="seg icons" role="group" aria-label="Ansicht">
        {VIEWS.map(([v, ic, l], i) => <IconButton key={v} icon={ic} label={`Ansicht ${l}`} kbd={String(i + 1)} pressed={view === v} className={view === v ? 'on' : ''} onClick={() => A.setView(v)} />)}
        <IconButton icon="fit" label="Einpassen" kbd="F" onClick={() => A.setView(view)} />
      </div>
      <Popover.Root>
        <Popover.Trigger asChild><button type="button" className="btn ghost small" data-testid="display"><Icon name="eye" size={14} />Anzeige</button></Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className="pop" align="end" sideOffset={6}>
            {([['dims', 'Maße im Modell'], ['edges', 'Kanten'], ['grid', 'Druckplatte'], ['overhangs', 'Überhänge einfärben']] as const).map(([k, l]) => (
              <label key={k} className="check-row"><input type="checkbox" checked={display[k]} onChange={() => A.toggleDisplay(k)} />{l}</label>
            ))}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {!inspectorOpen && <IconButton icon="panelR" label="Bauteil-Spalte einblenden" onClick={() => set({ inspectorOpen: true })} />}
    </div>
  );
}
