import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { featureEdges } from '../core/edges';
import { formatGermanNumber } from '../core/expr';

/** Farben der 3D-Ansicht (passend zu den Design-Tokens) */
const COL = {
  light: { model: '#c3cad2', stale: '#e3e5e8', edges: '#2b3540', grid1: '#c4cad1', grid2: '#dfe2e6', dim: '#c2410c', ok: '#00707a', bad: '#b42318', warn: '#e0a800' },
  dark: { model: '#8d99a6', stale: '#4a525c', edges: '#0d1013', grid1: '#3b4249', grid2: '#2b3036', dim: '#ff8a4c', ok: '#3fb3bd', bad: '#ff7b6e', warn: '#f0c040' },
};

const HALF = 100;
export type ViewName = 'iso' | 'top' | 'front' | 'side';
export interface ViewerHandle { setView: (v: ViewName) => void }

export interface ViewerProps {
  triangles: Float32Array | null;
  bbox: { min: number[]; max: number[] } | null;
  fitKey: number;
  stale: boolean;
  dark: boolean;
  showDims: boolean;
  showEdges: boolean;
  showGrid: boolean;
  /** Vergleich: früherer Stand als transparente Überlagerung */
  ghost?: Float32Array | null;
  /** Schnittansicht: Achse und Position (0..1 über die Bounding Box) */
  clip?: { axis: 'x' | 'y' | 'z'; pos: number; flip: boolean } | null;
  /** Messwerkzeug: zwei Punkte auf der Oberfläche anklicken */
  measure?: boolean;
  onMeasure?: (m: Measurement | null) => void;
  /** Element-Platzierung: per Drag & Drop (immer) oder Klick, wenn ein Element ausgewählt ist */
  placing?: string | null;
  onPlace?: (hit: PlaceHit, itemId: string) => void;
  /** Klick ohne Ziehen im Werkzeug Drehen: Fläche als Kontext wählen (UX-040); null = ins Leere */
  onSelect?: (hit: PlaceHit | null) => void;
  /** Druckplatte des gewählten Druckers (X × Y in mm) und ob das Teil passt (UX-008) */
  bed?: [number, number, number] | null;
  fits?: boolean;
  /** Druckbarkeitsbefunde im Modell (UX-015): eingefärbte Dreiecke und Markierung einer Stelle */
  marks?: Float32Array | null;
  pin?: [number, number, number] | null;
}
export const DRAG_MIME = 'application/x-druckteil-element';
export interface PlaceHit { point: [number, number, number]; normal: [number, number, number]; thickness?: number }
export interface Measurement { a: [number, number, number]; b: [number, number, number] | null; dist: number; d: [number, number, number] }

interface Ctx {
  renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.OrthographicCamera; controls: OrbitControls;
  mesh: THREE.Mesh; back: THREE.Mesh; ghost: THREE.Mesh; ghostEdges: THREE.LineSegments; edges: THREE.LineSegments; grid: THREE.Group; dims: THREE.Group; meas: THREE.Group; plane: THREE.Plane; render: () => void;
  marks: THREE.Mesh; pin: THREE.Group;
}

export const Viewer = forwardRef<ViewerHandle, ViewerProps>(function Viewer(props, ref) {
  const { triangles, bbox, fitKey, stale, dark, showDims, showEdges, showGrid, ghost, clip, measure, onMeasure, placing, onPlace, bed, fits, marks, pin, onSelect } = props;
  const measLabel = useRef<HTMLSpanElement>(null);
  const measPts = useRef<THREE.Vector3[]>([]);
  const measureRef = useRef({ on: false, cb: onMeasure });
  measureRef.current = { on: !!measure, cb: onMeasure };
  const placeRef = useRef({ item: placing ?? null, cb: onPlace });
  placeRef.current = { item: placing ?? null, cb: onPlace };
  const selectRef = useRef(onSelect);
  selectRef.current = onSelect;
  const host = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const ctx = useRef<Ctx | null>(null);
  const boxRef = useRef(new THREE.Box3());
  const labelPos = useRef<{ el: HTMLElement; p: THREE.Vector3 }[]>([]);

  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.localClippingEnabled = true;
    const plane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
    renderer.setPixelRatio(window.devicePixelRatio);
    el.prepend(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-HALF, HALF, HALF, -HALF, 0.1, 100000);
    camera.up.set(0, 0, 1);
    camera.position.set(120, -160, 110);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.screenSpacePanning = true;
    controls.zoomToCursor = true;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x7c8796, 1.1));
    const sun = new THREE.DirectionalLight(0xffffff, 2.1); sun.position.set(0.5, -1, 1.6); scene.add(sun);
    const fill = new THREE.DirectionalLight(0xffffff, 0.7); fill.position.set(-1, 0.6, 0.4); scene.add(fill);
    scene.add(camera);
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: COL.light.model, roughness: 0.7, metalness: 0.02, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, side: THREE.FrontSide }));
    // Rückseiten sind nur im Schnitt sichtbar und markieren die Schnittfläche
    const back = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ color: COL.light.dim, side: THREE.BackSide }));
    const ghost = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: COL.light.dim, transparent: true, opacity: 0.1, depthWrite: false }));
    const ghostEdges = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: COL.light.dim, transparent: true, opacity: 0.85 }));
    ghost.renderOrder = 2; ghostEdges.renderOrder = 3;
    const edges = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: COL.light.edges, transparent: true, opacity: 0.55 }));
    const grid = new THREE.Group();
    const dims = new THREE.Group();
    const meas = new THREE.Group(); meas.renderOrder = 10;
    const marks = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: COL.light.warn, transparent: true, opacity: 0.75, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, side: THREE.DoubleSide }));
    marks.renderOrder = 4;
    const pinG = new THREE.Group(); pinG.renderOrder = 11;
    scene.add(grid, mesh, back, edges, ghost, ghostEdges, dims, meas, marks, pinG);
    const render = () => {
      renderer.render(scene, camera);
      const w = el.clientWidth, h = el.clientHeight;
      const ml = measLabel.current, pts = measPts.current;
      if (ml) {
        if (pts.length === 2) {
          const v = pts[0].clone().add(pts[1]).multiplyScalar(0.5).project(camera);
          ml.style.display = '';
          ml.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px) translate(-50%, -140%)`;
        } else ml.style.display = 'none';
      }
      for (const { el: l, p } of labelPos.current) {
        const v = p.clone().project(camera);
        l.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px) translate(-50%, -50%)`;
      }
    };
    controls.addEventListener('change', render);
    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight, a = w / Math.max(h, 1);
      renderer.setSize(w, h);
      camera.left = -HALF * a; camera.right = HALF * a; camera.top = HALF; camera.bottom = -HALF;
      camera.updateProjectionMatrix();
      render();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    ctx.current = { renderer, scene, camera, controls, mesh, back, ghost, ghostEdges, edges, grid, dims, meas, plane, render, marks, pin: pinG };

    // Messen: Klick ohne Ziehen wählt einen Punkt; Ecken in der Nähe rasten ein
    let down: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY }; };
    // Treffer unter dem Mauszeiger: Punkt, Flächennormale und Materialstärke entgegen der Normalen
    const pick = (clientX: number, clientY: number): PlaceHit | null => {
      const r = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
      const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, camera);
      const clipped = !!(mesh.material as THREE.Material).clippingPlanes?.length;
      const hit = ray.intersectObject(mesh, false).find((hh) => !clipped || plane.distanceToPoint(hh.point) >= 0);
      if (!hit || !hit.face) return null;
      const n = hit.face.normal.clone().normalize();
      if (n.dot(ray.ray.direction) > 0) n.negate();
      const inner = new THREE.Raycaster(hit.point.clone().addScaledVector(n, -0.005), n.clone().negate());
      // Rückseiten treffen: das Hilfsnetz „back“ (gleiche Geometrie, BackSide)
      const exit = inner.intersectObject(back, false).find((hh) => hh.distance > 0.02);
      return { point: hit.point.toArray() as [number, number, number], normal: n.toArray() as [number, number, number], thickness: exit ? exit.distance + 0.005 : undefined };
    };
    // Vorschau-Ring beim Ziehen
    const preview = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.2, 3, 40), new THREE.MeshBasicMaterial({ color: COL.light.ok, depthTest: false, side: THREE.DoubleSide, transparent: true, opacity: 0.95 }));
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.6, 20), ring.material);
    preview.add(ring, dot); preview.renderOrder = 12; ring.renderOrder = 12; dot.renderOrder = 12; preview.visible = false;
    scene.add(preview);
    const showPreview = (h: PlaceHit | null) => {
      if (!h) { if (preview.visible) { preview.visible = false; render(); } return; }
      const aligned = Math.max(...h.normal.map(Math.abs)) > 0.995;
      (ring.material as THREE.MeshBasicMaterial).color.set(aligned ? COL.light.ok : COL.light.bad);
      preview.position.set(...h.point);
      preview.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...h.normal));
      preview.position.addScaledVector(new THREE.Vector3(...h.normal), 0.02);
      preview.scale.setScalar(Math.max(0.6, (HALF / camera.zoom) / 40));
      preview.visible = true;
      render();
    };
    let rafPending = false;
    let dragging = false;
    const onDragOver = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes(DRAG_MIME)) return;
      dragging = true;
      e.preventDefault(); e.stopPropagation();
      e.dataTransfer.dropEffect = 'copy';
      if (rafPending) return;
      rafPending = true;
      const { clientX, clientY } = e;
      requestAnimationFrame(() => { rafPending = false; if (dragging) showPreview(pick(clientX, clientY)); });
    };
    const onDragLeave = () => { dragging = false; showPreview(null); };
    const onDrop = (e: DragEvent) => {
      const item = e.dataTransfer?.getData(DRAG_MIME);
      if (!item) return;
      e.preventDefault(); e.stopPropagation();
      dragging = false;
      showPreview(null);
      const h = pick(e.clientX, e.clientY);
      if (h) placeRef.current.cb?.(h, item);
      else placeRef.current.cb?.({ point: [0, 0, 0], normal: [0, 0, 0] }, item);
    };
    const onMove = (e: PointerEvent) => { if (placeRef.current.item && !e.buttons) showPreview(pick(e.clientX, e.clientY)); };
    el.addEventListener('dragover', onDragOver);
    el.addEventListener('dragleave', onDragLeave);
    el.addEventListener('drop', onDrop);
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerleave', () => showPreview(null));

    const onUp = (e: PointerEvent) => {
      if (placeRef.current.item && down && e.button === 0 && Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 4) {
        const h = pick(e.clientX, e.clientY);
        if (h) { showPreview(null); placeRef.current.cb?.(h, placeRef.current.item); }
        return;
      }
      if (!measureRef.current.on && selectRef.current && down && e.button === 0 && Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 4) {
        selectRef.current(pick(e.clientX, e.clientY));
        return;
      }
      if (!measureRef.current.on || !down || e.button !== 0 || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) return;
      const r = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, camera);
      const hits = ray.intersectObject(mesh, false).filter((hh) => !renderer.localClippingEnabled || !(mesh.material as THREE.Material).clippingPlanes?.length || plane.distanceToPoint(hh.point) >= 0);
      const hit = hits[0];
      if (!hit || !hit.face) return;
      let p = hit.point.clone();
      const pos = (mesh.geometry.getAttribute('position') as THREE.BufferAttribute);
      const toPx = (v: THREE.Vector3) => { const q = v.clone().project(camera); return new THREE.Vector2((q.x * 0.5 + 0.5) * r.width, (-q.y * 0.5 + 0.5) * r.height); };
      const hp = toPx(p);
      let best = 10;
      for (const i of [hit.face.a, hit.face.b, hit.face.c]) {
        const v = new THREE.Vector3().fromBufferAttribute(pos, i);
        const dpx = toPx(v).distanceTo(hp);
        if (dpx < best) { best = dpx; p = v; }
      }
      const pts = measPts.current.length >= 2 ? [] : [...measPts.current];
      pts.push(p);
      measPts.current = pts;
      drawMeasure();
      const a = pts[0], b = pts[1];
      measureRef.current.cb?.(b ? { a: a.toArray(), b: b.toArray(), dist: a.distanceTo(b), d: [Math.abs(b.x - a.x), Math.abs(b.y - a.y), Math.abs(b.z - a.z)] } : { a: a.toArray(), b: null, dist: 0, d: [0, 0, 0] });
    };
    const drawMeasure = () => {
      meas.children.forEach((o) => (o as THREE.Mesh).geometry?.dispose());
      meas.clear();
      const pts = measPts.current;
      const scale = ((HALF / camera.zoom) * 2 * 5) / Math.max(el.clientHeight, 1);
      for (const p of pts) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(scale, 16, 12), new THREE.MeshBasicMaterial({ color: COL.light.dim, depthTest: false }));
        s.position.copy(p); s.renderOrder = 11; meas.add(s);
      }
      if (pts.length === 2) {
        const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: COL.light.dim, depthTest: false }));
        l.renderOrder = 11; meas.add(l);
        if (measLabel.current) measLabel.current.textContent = `${formatGermanNumber(pts[0].distanceTo(pts[1]), 2)} mm`;
      }
      render();
    };
    (ctx.current as unknown as { clearMeasure: () => void }).clearMeasure = () => { measPts.current = []; drawMeasure(); };
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);
    if (import.meta.env.DEV) (window as unknown as { __viewer: unknown }).__viewer = { camera, controls, render };
    resize();
    return () => { ro.disconnect(); controls.dispose(); renderer.dispose(); renderer.domElement.remove(); ctx.current = null; };
  }, []);

  // Geometrie austauschen – Kamera bleibt unverändert
  useEffect(() => {
    const c = ctx.current; if (!c) return;
    c.mesh.geometry.dispose(); c.edges.geometry.dispose();
    const g = new THREE.BufferGeometry();
    if (triangles && triangles.length) {
      g.setAttribute('position', new THREE.BufferAttribute(triangles, 3));
      g.computeVertexNormals();
      g.computeBoundingBox();
      boxRef.current = g.boundingBox!.clone();
    }
    c.mesh.geometry = g;
    c.back.geometry = g;
    c.edges.geometry = edgeGeometry(triangles);
    c.render();
  }, [triangles]);

  useEffect(() => {
    const c = ctx.current; if (!c) return;
    const k = dark ? COL.dark : COL.light;
    (c.mesh.material as THREE.MeshStandardMaterial).color.set(stale ? k.stale : k.model);
    (c.edges.material as THREE.LineBasicMaterial).color.set(k.edges);
    (c.back.material as THREE.MeshBasicMaterial).color.set(k.dim);
    c.edges.visible = showEdges;
    c.grid.visible = showGrid;
    rebuildGrid(c.grid, boxRef.current, dark, bed ?? null, fits !== false, bbox);
    rebuildDims(c.dims, labels.current!, labelPos, bbox, showDims, k.dim);
    c.render();
  }, [stale, dark, showEdges, showGrid, showDims, bbox, triangles, bed, fits]);

  useEffect(() => {
    const c = ctx.current; if (!c) return;
    c.ghost.geometry.dispose(); c.ghostEdges.geometry.dispose();
    const g = new THREE.BufferGeometry();
    if (ghost && ghost.length) { g.setAttribute('position', new THREE.BufferAttribute(ghost, 3)); g.computeVertexNormals(); }
    c.ghost.geometry = g;
    c.ghostEdges.geometry = edgeGeometry(ghost ?? null);
    c.render();
  }, [ghost]);

  // Befunde: Flächen einfärben, Stelle markieren (Kugel mit Stiel)
  useEffect(() => {
    const c = ctx.current; if (!c) return;
    const k = dark ? COL.dark : COL.light;
    c.marks.geometry.dispose();
    const g = new THREE.BufferGeometry();
    if (marks && marks.length) g.setAttribute('position', new THREE.BufferAttribute(marks, 3));
    c.marks.geometry = g;
    (c.marks.material as THREE.MeshBasicMaterial).color.set(k.warn);
    c.pin.children.forEach((o) => (o as THREE.Mesh).geometry?.dispose());
    c.pin.clear();
    if (pin && bbox) {
      const diag = Math.hypot(bbox.max[0] - bbox.min[0], bbox.max[1] - bbox.min[1], bbox.max[2] - bbox.min[2]);
      const r = Math.max(0.5, diag * 0.018);
      const mat = new THREE.MeshBasicMaterial({ color: k.bad, depthTest: false });
      const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat);
      ball.position.set(pin[0], pin[1], pin[2] + r * 3);
      const stem = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...pin), ball.position.clone()]), new THREE.LineBasicMaterial({ color: k.bad, depthTest: false }));
      c.pin.add(stem, ball);
    }
    c.render();
  }, [marks, pin, dark, bbox]);

  useEffect(() => {
    const c = ctx.current; if (!c) return;
    const mats = [c.mesh.material, c.back.material, c.edges.material, c.ghost.material, c.ghostEdges.material] as THREE.Material[];
    c.back.visible = !!clip;
    if (clip && bbox) {
      const i = { x: 0, y: 1, z: 2 }[clip.axis];
      const at = bbox.min[i] + (bbox.max[i] - bbox.min[i]) * clip.pos;
      const n = new THREE.Vector3(); n.setComponent(i, clip.flip ? 1 : -1);
      c.plane.set(n, clip.flip ? -at : at);
      mats.forEach((m) => { m.clippingPlanes = [c.plane]; m.needsUpdate = true; });
    } else mats.forEach((m) => { m.clippingPlanes = null; m.needsUpdate = true; });
    c.render();
  }, [clip, bbox, triangles, ghost]);

  const setView = (v: ViewName) => {
    const c = ctx.current; if (!c) return;
    const box = boxRef.current.isEmpty() ? new THREE.Box3(new THREE.Vector3(-25, -25, 0), new THREE.Vector3(25, 25, 20)) : boxRef.current;
    const center = box.getCenter(new THREE.Vector3());
    const radius = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 5);
    const el = host.current!;
    const aspect = el.clientWidth / Math.max(el.clientHeight, 1);
    const dir = { iso: new THREE.Vector3(0.6, -1, 0.85), top: new THREE.Vector3(0, -0.0001, 1), front: new THREE.Vector3(0, -1, 0.0001), side: new THREE.Vector3(1, 0, 0.0001) }[v].normalize();
    c.camera.position.copy(center).addScaledVector(dir, radius * 20);
    c.camera.zoom = (HALF * Math.min(1, aspect)) / (radius * 1.3);
    c.camera.far = radius * 80;
    c.camera.updateProjectionMatrix();
    c.controls.target.copy(center);
    c.controls.update();
    c.render();
  };
  useImperativeHandle(ref, () => ({ setView }));
  /** Tastatur in der fokussierten Ansicht (UX-041): Pfeile drehen um 15°, Umschalt+Pfeile verschieben, +/− zoomen */
  const onKey = (e: React.KeyboardEvent) => {
    const c = ctx.current; if (!c || e.ctrlKey || e.metaKey || e.altKey) return;
    const { camera, controls } = c;
    const k = e.key;
    if (k === '+' || k === '=' || k === '-') {
      camera.zoom *= k === '-' ? 1 / 1.2 : 1.2; camera.updateProjectionMatrix();
    } else if (k.startsWith('Arrow') && e.shiftKey) {
      const w = (camera.right - camera.left) / camera.zoom * 0.05, h = (camera.top - camera.bottom) / camera.zoom * 0.05;
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0), up = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 1);
      const d = k === 'ArrowLeft' ? right.multiplyScalar(w) : k === 'ArrowRight' ? right.multiplyScalar(-w) : k === 'ArrowUp' ? up.multiplyScalar(-h) : up.multiplyScalar(h);
      camera.position.add(d); controls.target.add(d);
    } else if (k.startsWith('Arrow')) {
      const off = camera.position.clone().sub(controls.target);
      const r = off.length();
      let az = Math.atan2(off.y, off.x), pol = Math.acos(Math.min(1, Math.max(-1, off.z / r)));
      const step = Math.PI / 12;
      if (k === 'ArrowLeft') az -= step; else if (k === 'ArrowRight') az += step;
      else if (k === 'ArrowUp') pol = Math.max(0.01, pol - step); else pol = Math.min(Math.PI - 0.01, pol + step);
      off.set(r * Math.sin(pol) * Math.cos(az), r * Math.sin(pol) * Math.sin(az), r * Math.cos(pol));
      camera.position.copy(controls.target).add(off);
    } else return;
    e.preventDefault(); e.stopPropagation();
    controls.update(); c.render();
  };
  // Messung verwerfen, wenn das Werkzeug aus ist oder sich die Geometrie ändert
  useEffect(() => {
    const c = ctx.current as unknown as { clearMeasure?: () => void } | null;
    c?.clearMeasure?.();
    measureRef.current.cb?.(null);
  }, [measure, triangles]);
  useEffect(() => { if (host.current) host.current.style.cursor = measure || placing ? 'crosshair' : ''; }, [measure, placing]);
  useEffect(() => { if (fitKey > 0) setView('iso'); }, [fitKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="viewer-canvas" ref={host} data-testid="viewer" tabIndex={0} role="application" onKeyDown={onKey}
      aria-label="3D-Ansicht des Bauteils. Pfeiltasten drehen, Umschalt und Pfeiltasten verschieben, Plus und Minus zoomen.">
      <div className="dim-labels" ref={labels} />
      <div className="dim-labels"><span className="dimlabel meas" ref={measLabel} style={{ display: 'none' }} data-testid="measure-label" /></div>
    </div>
  );
});

function rebuildGrid(group: THREE.Group, box: THREE.Box3, dark: boolean, bed: [number, number, number] | null, fits: boolean, bbox: ViewerProps['bbox']) {
  group.children.forEach((o) => (o as THREE.LineSegments).geometry?.dispose());
  group.clear();
  const k = dark ? COL.dark : COL.light;
  const rect = (w: number, h: number, cx: number, cy: number, color: string, z = 0.02) => {
    const g = new THREE.BufferGeometry().setFromPoints([[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([x, y]) => new THREE.Vector3(cx + (x * w) / 2, cy + (y * h) / 2, z)));
    return new THREE.Line(g, new THREE.LineBasicMaterial({ color }));
  };
  if (bed) {
    // Echte Plattengröße mit 10-mm-Raster und Rand; passt das Teil nicht, rote Umrandung seiner Grundfläche
    const step = 10;
    const pts: number[] = [];
    for (let x = -bed[0] / 2; x <= bed[0] / 2 + 1e-6; x += step) pts.push(x, -bed[1] / 2, 0, x, bed[1] / 2, 0);
    for (let y = -bed[1] / 2; y <= bed[1] / 2 + 1e-6; y += step) pts.push(-bed[0] / 2, y, 0, bed[0] / 2, y, 0);
    const lines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), new THREE.LineBasicMaterial({ color: k.grid2 }));
    group.add(lines, rect(bed[0], bed[1], 0, 0, k.grid1));
    if (!fits && bbox) {
      group.add(rect(bbox.max[0] - bbox.min[0], bbox.max[1] - bbox.min[1], (bbox.max[0] + bbox.min[0]) / 2, (bbox.max[1] + bbox.min[1]) / 2, k.bad, 0.05));
      // Das zu große Teil verdeckt die Platte; ihr Rand wird deshalb durch das Teil hindurch gezeichnet
      const edge = rect(bed[0], bed[1], 0, 0, k.bad);
      const m = edge.material as THREE.LineBasicMaterial; m.depthTest = false; m.transparent = true; m.opacity = 0.85;
      edge.renderOrder = 10;
      group.add(edge);
    }
    return;
  }
  const span = box.isEmpty() ? 100 : Math.max(box.max.x - box.min.x, box.max.y - box.min.y) * 1.8;
  const step = span > 400 ? 50 : span > 120 ? 10 : 5;
  const size = Math.max(Math.ceil(span / step / 2) * step * 2, 40);
  const g = new THREE.GridHelper(size, size / step, k.grid1, k.grid2);
  g.rotation.x = Math.PI / 2;
  group.add(g);
}

function rebuildDims(group: THREE.Group, labelHost: HTMLDivElement, labelPos: React.MutableRefObject<{ el: HTMLElement; p: THREE.Vector3 }[]>, bbox: ViewerProps['bbox'], show: boolean, color: string) {
  group.children.forEach((o) => (o as THREE.Line).geometry?.dispose());
  group.clear();
  labelHost.innerHTML = '';
  labelPos.current = [];
  if (!show || !bbox) return;
  const [x0, y0, z0] = bbox.min, [x1, y1, z1] = bbox.max;
  const sx = x1 - x0, sy = y1 - y0, sz = z1 - z0;
  const o = Math.max(4, Math.max(sx, sy) * 0.08);
  const m = new THREE.LineBasicMaterial({ color });
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const seg = (a: THREE.Vector3, b: THREE.Vector3) => group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), m));
  // X entlang der Vorderkante
  seg(v(x0, y0 - o, z0), v(x1, y0 - o, z0)); seg(v(x0, y0, z0), v(x0, y0 - o * 1.25, z0)); seg(v(x1, y0, z0), v(x1, y0 - o * 1.25, z0));
  // Y entlang der rechten Kante
  seg(v(x1 + o, y0, z0), v(x1 + o, y1, z0)); seg(v(x1, y0, z0), v(x1 + o * 1.25, y0, z0)); seg(v(x1, y1, z0), v(x1 + o * 1.25, y1, z0));
  // Z an der vorderen rechten Ecke
  seg(v(x1 + o, y0 - o, z0), v(x1 + o, y0 - o, z1)); seg(v(x1, y0, z1), v(x1 + o * 1.25, y0 - o * 1.25, z1));
  const add = (text: string, p: THREE.Vector3, cls: string) => {
    const el = document.createElement('span');
    el.className = `dimlabel ${cls}`; el.textContent = `${formatGermanNumber(Number(text), 2)} mm`;
    labelHost.appendChild(el);
    labelPos.current.push({ el, p });
  };
  add(String(sx), v((x0 + x1) / 2, y0 - o, z0), 'x');
  add(String(sy), v(x1 + o, (y0 + y1) / 2, z0), 'y');
  add(String(sz), v(x1 + o, y0 - o, (z0 + z1) / 2), 'z');
}

function edgeGeometry(tris: Float32Array | null): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  if (tris && tris.length) g.setAttribute('position', new THREE.BufferAttribute(featureEdges(tris, 30), 3));
  return g;
}
