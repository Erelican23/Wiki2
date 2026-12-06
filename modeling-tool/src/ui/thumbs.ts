import * as THREE from 'three';
import { EDGE_LIMIT } from '../core/edges';

let renderer: THREE.WebGLRenderer | null = null;
/** Kleines Vorschaubild (PNG-Data-URL) aus Dreiecken. */
export function renderThumb(tris: Float32Array, size = 220): string {
  renderer ??= new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(size, size);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x7c8796, 1.2));
  const sun = new THREE.DirectionalLight(0xffffff, 2); sun.position.set(0.5, -1, 1.6); scene.add(sun);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(tris, 3)); g.computeVertexNormals(); g.computeBoundingBox();
  scene.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#c3cad2', roughness: 0.55, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })));
  // Kantensuche kostet bei sehr feinen Netzen Sekunden (gemessen 2,1 s bei 800k Dreiecken)
  if (tris.length / 9 <= EDGE_LIMIT) scene.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 25), new THREE.LineBasicMaterial({ color: '#2b3540', transparent: true, opacity: 0.55 })));
  const b = g.boundingBox!; const c = b.getCenter(new THREE.Vector3()); const r = b.getSize(new THREE.Vector3()).length() / 2;
  const cam = new THREE.OrthographicCamera(-r * 1.15, r * 1.15, r * 1.15, -r * 1.15, 0.1, r * 100);
  cam.up.set(0, 0, 1); cam.position.copy(c).addScaledVector(new THREE.Vector3(0.6, -1, 0.85).normalize(), r * 20); cam.lookAt(c);
  renderer.render(scene, cam);
  const url = renderer.domElement.toDataURL('image/png');
  g.dispose();
  return url;
}
