import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const HALF = 100;

export interface ViewerHandle { setView: (v: 'iso' | 'top' | 'front' | 'side') => void; }

interface Props {
  /** Dreiecke in mm (identisch mit dem STL-Export) */
  triangles: Float32Array | null;
  /** Ändert sich nur bei neuem Modell → Kamera an Größe anpassen */
  fitKey: number;
  stale: boolean;
}

export const Viewer = forwardRef<ViewerHandle, Props>(function Viewer({ triangles, fitKey, stale }, ref) {
  const host = useRef<HTMLDivElement>(null);
  const ctx = useRef<{
    renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.OrthographicCamera; controls: OrbitControls;
    mesh: THREE.Mesh; edges: THREE.LineSegments; grid: THREE.Group; render: () => void;
  } | null>(null);
  const sizeRef = useRef(new THREE.Box3());

  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#eef1f5');
    // Orthografische Kamera: Draufsicht/Ansichten ohne Perspektivverzerrung, wie in CAD üblich
    const camera = new THREE.OrthographicCamera(-HALF, HALF, HALF, -HALF, 0.1, 100000);
    camera.up.set(0, 0, 1);
    camera.position.set(120, -160, 110);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = false;
    controls.screenSpacePanning = true;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(1, -1.5, 2);
    camera.add(sun);
    scene.add(camera);
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: '#3d7bd9', roughness: 0.55, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
    const edges = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#173a6b' }));
    scene.add(mesh, edges);
    const grid = new THREE.Group();
    scene.add(grid);
    const axes = new THREE.AxesHelper(15);
    scene.add(axes);

    const render = () => renderer.render(scene, camera);
    controls.addEventListener('change', render);
    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      renderer.setSize(w, h);
      const aspect = w / Math.max(h, 1);
      camera.left = -HALF * aspect; camera.right = HALF * aspect; camera.top = HALF; camera.bottom = -HALF;
      camera.updateProjectionMatrix();
      render();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    ctx.current = { renderer, scene, camera, controls, mesh, edges, grid, render };
    if (import.meta.env.DEV) (window as unknown as { __viewer: unknown }).__viewer = { camera, controls, render };
    resize();
    return () => { ro.disconnect(); controls.dispose(); renderer.dispose(); el.removeChild(renderer.domElement); ctx.current = null; };
  }, []);

  // Geometrie austauschen – Kamera bleibt unverändert
  useEffect(() => {
    const c = ctx.current;
    if (!c) return;
    c.mesh.geometry.dispose();
    c.edges.geometry.dispose();
    const g = new THREE.BufferGeometry();
    if (triangles && triangles.length) {
      g.setAttribute('position', new THREE.BufferAttribute(triangles, 3));
      g.computeVertexNormals();
      g.computeBoundingBox();
      sizeRef.current = g.boundingBox!.clone();
    }
    c.mesh.geometry = g;
    c.edges.geometry = g.getAttribute('position') ? new THREE.EdgesGeometry(g, 25) : new THREE.BufferGeometry();
    rebuildGrid(c.grid, sizeRef.current);
    c.render();
  }, [triangles]);

  useEffect(() => {
    (c => { if (c) (c.mesh.material as THREE.MeshStandardMaterial).color.set(stale ? '#8b9bb3' : '#3d7bd9'); c?.render(); })(ctx.current);
  }, [stale, triangles]);

  const setView = (v: 'iso' | 'top' | 'front' | 'side') => {
    const c = ctx.current;
    if (!c) return;
    const box = sizeRef.current.isEmpty() ? new THREE.Box3(new THREE.Vector3(-25, -25, 0), new THREE.Vector3(25, 25, 20)) : sizeRef.current;
    const center = box.getCenter(new THREE.Vector3());
    const radius = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 5);
    const el = host.current!;
    const aspect = el.clientWidth / Math.max(el.clientHeight, 1);
    const dist = radius * 20;
    c.camera.zoom = (HALF * Math.min(1, aspect)) / (radius * 1.15);
    const dir = { iso: new THREE.Vector3(0.75, -1, 0.75), top: new THREE.Vector3(0, -0.0001, 1), front: new THREE.Vector3(0, -1, 0.0001), side: new THREE.Vector3(1, 0, 0.0001) }[v].normalize();
    c.camera.position.copy(center).addScaledVector(dir, dist);
    c.camera.near = 0.1; c.camera.far = dist * 4;
    c.camera.updateProjectionMatrix();
    c.controls.target.copy(center);
    c.controls.update();
    c.render();
  };
  useImperativeHandle(ref, () => ({ setView }));

  useEffect(() => { if (fitKey > 0) setView('iso'); }, [fitKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div className="viewer-canvas" ref={host} data-testid="viewer" />;
});

function rebuildGrid(group: THREE.Group, box: THREE.Box3) {
  group.children.forEach((o) => { (o as THREE.LineSegments).geometry?.dispose(); });
  group.clear();
  const span = box.isEmpty() ? 100 : Math.max(box.max.x - box.min.x, box.max.y - box.min.y) * 1.6;
  const step = span > 400 ? 50 : span > 120 ? 10 : 5;
  const size = Math.ceil(span / step / 2) * step * 2 || 100;
  const fine = new THREE.GridHelper(size, size / step, '#b9c3d0', '#d5dbe3');
  fine.rotation.x = Math.PI / 2;
  group.add(fine);
}
