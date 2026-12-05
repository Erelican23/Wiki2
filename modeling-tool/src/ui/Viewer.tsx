import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { formatGermanNumber } from '../core/expr';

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
}

interface Ctx {
  renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.OrthographicCamera; controls: OrbitControls;
  mesh: THREE.Mesh; back: THREE.Mesh; ghost: THREE.Mesh; ghostEdges: THREE.LineSegments; edges: THREE.LineSegments; grid: THREE.Group; dims: THREE.Group; plane: THREE.Plane; render: () => void;
}

export const Viewer = forwardRef<ViewerHandle, ViewerProps>(function Viewer(props, ref) {
  const { triangles, bbox, fitKey, stale, dark, showDims, showEdges, showGrid, ghost, clip } = props;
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
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: '#6f9ff7', roughness: 0.55, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, side: THREE.FrontSide }));
    // Rückseiten sind nur im Schnitt sichtbar und markieren die Schnittfläche
    const back = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ color: '#e0662b', side: THREE.BackSide }));
    const ghost = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#f08a3c', transparent: true, opacity: 0.22, depthWrite: false }));
    const ghostEdges = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#e0662b', transparent: true, opacity: 0.8 }));
    ghost.renderOrder = 2; ghostEdges.renderOrder = 3;
    const edges = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#1e3a6e', transparent: true, opacity: 0.5 }));
    const grid = new THREE.Group();
    const dims = new THREE.Group();
    scene.add(grid, mesh, back, edges, ghost, ghostEdges, dims);
    const render = () => {
      renderer.render(scene, camera);
      const w = el.clientWidth, h = el.clientHeight;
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
    ctx.current = { renderer, scene, camera, controls, mesh, back, ghost, ghostEdges, edges, grid, dims, plane, render };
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
    c.edges.geometry = g.getAttribute('position') ? new THREE.EdgesGeometry(g, 25) : new THREE.BufferGeometry();
    c.render();
  }, [triangles]);

  useEffect(() => {
    const c = ctx.current; if (!c) return;
    (c.mesh.material as THREE.MeshStandardMaterial).color.set(stale ? '#9aa6b8' : '#6f9ff7');
    (c.edges.material as THREE.LineBasicMaterial).color.set(dark ? '#0b1730' : '#1e3a6e');
    c.edges.visible = showEdges;
    c.grid.visible = showGrid;
    rebuildGrid(c.grid, boxRef.current, dark);
    rebuildDims(c.dims, labels.current!, labelPos, bbox, showDims);
    c.render();
  }, [stale, dark, showEdges, showGrid, showDims, bbox, triangles]);

  useEffect(() => {
    const c = ctx.current; if (!c) return;
    c.ghost.geometry.dispose(); c.ghostEdges.geometry.dispose();
    const g = new THREE.BufferGeometry();
    if (ghost && ghost.length) { g.setAttribute('position', new THREE.BufferAttribute(ghost, 3)); g.computeVertexNormals(); }
    c.ghost.geometry = g;
    c.ghostEdges.geometry = g.getAttribute('position') ? new THREE.EdgesGeometry(g, 25) : new THREE.BufferGeometry();
    c.render();
  }, [ghost]);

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
  useEffect(() => { if (fitKey > 0) setView('iso'); }, [fitKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="viewer-canvas" ref={host} data-testid="viewer">
      <div className="dim-labels" ref={labels} />
    </div>
  );
});

function rebuildGrid(group: THREE.Group, box: THREE.Box3, dark: boolean) {
  group.children.forEach((o) => (o as THREE.LineSegments).geometry?.dispose());
  group.clear();
  const span = box.isEmpty() ? 100 : Math.max(box.max.x - box.min.x, box.max.y - box.min.y) * 1.8;
  const step = span > 400 ? 50 : span > 120 ? 10 : 5;
  const size = Math.max(Math.ceil(span / step / 2) * step * 2, 40);
  const g = new THREE.GridHelper(size, size / step, dark ? '#334152' : '#b9c3d0', dark ? '#222c39' : '#d9dfe6');
  g.rotation.x = Math.PI / 2;
  group.add(g);
}

function rebuildDims(group: THREE.Group, labelHost: HTMLDivElement, labelPos: React.MutableRefObject<{ el: HTMLElement; p: THREE.Vector3 }[]>, bbox: ViewerProps['bbox'], show: boolean) {
  group.children.forEach((o) => (o as THREE.Line).geometry?.dispose());
  group.clear();
  labelHost.innerHTML = '';
  labelPos.current = [];
  if (!show || !bbox) return;
  const [x0, y0, z0] = bbox.min, [x1, y1, z1] = bbox.max;
  const sx = x1 - x0, sy = y1 - y0, sz = z1 - z0;
  const o = Math.max(4, Math.max(sx, sy) * 0.08);
  const m = new THREE.LineBasicMaterial({ color: '#e0662b' });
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
