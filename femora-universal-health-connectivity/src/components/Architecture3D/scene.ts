// Imperative Three.js scene for the connectivity architecture. React owns the UI; this class owns WebGL.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CLUSTERS, type Cluster } from "../../data/architecture";

export interface Pickable { cluster: Cluster["id"]; label: string; integration?: string; dataType: string }
interface Stream { curve: THREE.QuadraticBezierCurve3; points: THREE.Points; offsets: Float32Array; speed: number; item: Pickable; line: THREE.Line }

const CLUSTER_POS: Record<Cluster["id"], THREE.Vector3> = {
  hospitals: new THREE.Vector3(-9, 2.2, 0), wearables: new THREE.Vector3(9, 2.2, 0), apps: new THREE.Vector3(0, -1.6, 9), labs: new THREE.Vector3(0, -1.6, -9),
};
const PARTICLES = 14;

function labelSprite(text: string, color = "#ffffff", size = 64, sub?: string) {
  const c = document.createElement("canvas"); const ctx = c.getContext("2d")!;
  const font = `600 ${size}px Inter, system-ui, sans-serif`; ctx.font = font;
  const w = Math.max(ctx.measureText(text).width, sub ? ctx.measureText(sub).width * 0.55 : 0) + 40; const h = size * (sub ? 2.1 : 1.4);
  c.width = Math.ceil(w); c.height = Math.ceil(h);
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0,0,0,0.6)"; ctx.shadowBlur = 8;
  ctx.fillText(text, c.width / 2, sub ? size * 0.75 : c.height / 2);
  if (sub) { ctx.font = `500 ${size * 0.5}px Inter, system-ui, sans-serif`; ctx.fillStyle = "#e8d5b0"; ctx.fillText(sub, c.width / 2, size * 1.6); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  const scale = 0.011; sp.scale.set(c.width * scale, c.height * scale, 1);
  return sp;
}

function objectFor(cluster: Cluster["id"], color: THREE.Color, k: number): THREE.Object3D {
  const mat = new THREE.MeshStandardMaterial({ color, metalness: 0.35, roughness: 0.35, emissive: color, emissiveIntensity: 0.18 });
  const g = new THREE.Group();
  if (cluster === "hospitals") {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1.4 + (k % 2) * 0.5, 0.8), mat); b.position.y = 0.2; g.add(b);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.05), new THREE.MeshBasicMaterial({ color: "#ffffff" })); cross.position.set(0, 0.6 + (k % 2) * 0.25, 0.43); g.add(cross);
    const cross2 = cross.clone(); cross2.rotation.z = Math.PI / 2; g.add(cross2);
  } else if (cluster === "wearables") {
    if (k === 2) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.16, 20, 48), mat); g.add(ring); }
    else { const face = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.95, 0.22), mat); g.add(face);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 2, 0.08), new THREE.MeshStandardMaterial({ color: "#2a2f4a", roughness: 0.8 })); strap.position.z = -0.12; g.add(strap);
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.76), new THREE.MeshBasicMaterial({ color: "#0b1020" })); screen.position.z = 0.115; g.add(screen); }
  } else if (cluster === "apps") {
    const card = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 0.12), mat); g.add(card);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.28, 32), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.85 })); dot.position.z = 0.07; g.add(dot);
  } else {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.5, 24), new THREE.MeshPhysicalMaterial({ color, transmission: 0.4, roughness: 0.15, metalness: 0, transparent: true, opacity: 0.9 })); g.add(tube);
    const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.7, 24), new THREE.MeshBasicMaterial({ color: "#c0485a" })); fill.position.y = -0.35; g.add(fill);
  }
  return g;
}

export class ConnectivityScene {
  private renderer: THREE.WebGLRenderer; private scene = new THREE.Scene(); private camera: THREE.PerspectiveCamera; private controls: OrbitControls;
  private clock = new THREE.Timer(); private raf = 0; private streams: Stream[] = []; private pickables: THREE.Object3D[] = []; private clusterGroups: THREE.Group[] = [];
  private hub = new THREE.Group(); private ray = new THREE.Raycaster(); private mouse = new THREE.Vector2(); private hovered: THREE.Object3D | null = null;
  private layerRings: THREE.Mesh[] = [];
  paused = false; showFlow = true; expanded = false; private expandT = 0;
  onPick?: (p: Pickable) => void; onHover?: (p: Pickable | null, x: number, y: number) => void;

  constructor(private host: HTMLElement, reduceMotion: boolean) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(this.renderer.domElement);
    this.renderer.domElement.setAttribute("aria-hidden", "true");
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true; this.controls.minDistance = 8; this.controls.maxDistance = 48; this.controls.autoRotate = !reduceMotion; this.controls.autoRotateSpeed = 0.5;
    this.paused = reduceMotion;
    this.build(); this.resetView(); this.resize();
    this.renderer.domElement.addEventListener("pointermove", this.onMove);
    this.renderer.domElement.addEventListener("click", this.onClick);
    this.loop();
  }

  private build() {
    const s = this.scene;
    s.fog = new THREE.FogExp2("#0a0f1f", 0.018);
    s.add(new THREE.AmbientLight("#8d86c9", 0.7));
    const key = new THREE.PointLight("#e8d5b0", 60, 60); key.position.set(0, 8, 6); s.add(key);
    const rim = new THREE.PointLight("#c9b8f5", 40, 60); rim.position.set(-8, -4, -6); s.add(rim);
    // starfield
    const stars = new THREE.BufferGeometry(); const sp = new Float32Array(900 * 3);
    for (let i = 0; i < sp.length; i++) sp[i] = (Math.random() - 0.5) * 120;
    stars.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    s.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: "#c9b8f5", size: 0.08, transparent: true, opacity: 0.5 })));
    // hub
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.25, 3), new THREE.MeshStandardMaterial({ color: "#e8d5b0", emissive: "#c9b8f5", emissiveIntensity: 0.55, metalness: 0.6, roughness: 0.25 }));
    core.name = "core"; this.hub.add(core);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(2.1, 32, 32), new THREE.MeshBasicMaterial({ color: "#c9b8f5", transparent: true, opacity: 0.08 })); glow.name = "glow"; this.hub.add(glow);
    [2.6, 3.3, 4.0].forEach((r, k) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.03 + k * 0.01, 12, 128), new THREE.MeshBasicMaterial({ color: k === 1 ? "#e3b7bd" : "#c9b8f5", transparent: true, opacity: 0.55 - k * 0.12 }));
      ring.rotation.x = Math.PI / 2 + (k - 1) * 0.35; ring.rotation.y = k * 0.4; ring.name = `ring${k}`; this.hub.add(ring);
    });
    const label = labelSprite("FEMORA", "#ffffff", 72, "CONNECTIVITY ENGINE"); label.position.y = 3.2; this.hub.add(label);
    s.add(this.hub);
    // layer rings shown in expanded mode
    ["Connectivity hub", "Normalization", "Longitudinal engine", "Intelligence", "Muse AI"].forEach((name, k) => {
      const m = new THREE.Mesh(new THREE.RingGeometry(5 + k * 1.1, 5.04 + k * 1.1, 128), new THREE.MeshBasicMaterial({ color: "#c9b8f5", transparent: true, opacity: 0, side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2; m.position.y = -3 - k * 0.6; this.layerRings.push(m); s.add(m);
      const l = labelSprite(name, "#c9b8f5", 44); l.position.set(5.6 + k * 1.1, -3 - k * 0.6, 0); (l.material as THREE.SpriteMaterial).opacity = 0; m.userData.label = l; s.add(l);
    });
    // clusters
    for (const c of CLUSTERS) {
      const g = new THREE.Group(); const base = CLUSTER_POS[c.id]; g.position.copy(base); g.userData.base = base.clone();
      const color = new THREE.Color(c.color);
      const plat = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.6, 0.12, 64), new THREE.MeshStandardMaterial({ color: "#151d40", metalness: 0.4, roughness: 0.6, transparent: true, opacity: 0.85 }));
      plat.position.y = -1.3; g.add(plat);
      const edge = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.025, 8, 96), new THREE.MeshBasicMaterial({ color })); edge.rotation.x = Math.PI / 2; edge.position.y = -1.22; g.add(edge);
      const title = labelSprite(c.name.toUpperCase(), c.color, 46); title.position.y = 2.7; g.add(title);
      c.items.forEach((it, k) => {
        const a = (k / c.items.length) * Math.PI * 2; const obj = objectFor(c.id, color, k);
        obj.position.set(Math.cos(a) * 2.1, 0, Math.sin(a) * 2.1); obj.userData = { pick: { cluster: c.id, ...it } as Pickable, baseY: 0, phase: k * 1.3 };
        obj.traverse((o) => { o.userData.root = obj; });
        const lab = labelSprite(it.label, "#f1ecff", 38); lab.position.y = 1.45; obj.add(lab);
        g.add(obj); this.pickables.push(obj);
      });
      this.clusterGroups.push(g); this.scene.add(g);
    }
    this.buildStreams();
  }

  private buildStreams() {
    for (const g of this.clusterGroups) for (const obj of g.children.filter((o) => o.userData.pick)) {
      const start = new THREE.Vector3(); obj.getWorldPosition(start);
      const mid = start.clone().multiplyScalar(0.5).add(new THREE.Vector3(0, 3.2, 0));
      const curve = new THREE.QuadraticBezierCurve3(start, mid, new THREE.Vector3(0, 0, 0));
      const cluster = CLUSTERS.find((c) => c.id === (obj.userData.pick as Pickable).cluster)!;
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(40)), new THREE.LineBasicMaterial({ color: cluster.color, transparent: true, opacity: 0.18 }));
      this.scene.add(line);
      const geo = new THREE.BufferGeometry(); const pos = new Float32Array(PARTICLES * 3); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: cluster.color, size: 0.16, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
      const offsets = new Float32Array(PARTICLES).map((_, i) => i / PARTICLES);
      this.scene.add(pts);
      this.streams.push({ curve, points: pts, offsets, speed: 0.12 + Math.random() * 0.08, item: obj.userData.pick, line });
    }
  }

  private refreshCurves() {
    let k = 0;
    for (const g of this.clusterGroups) for (const obj of g.children.filter((o) => o.userData.pick)) {
      const s = this.streams[k++]; const start = new THREE.Vector3(); obj.getWorldPosition(start);
      s.curve.v0.copy(start); s.curve.v1.copy(start.clone().multiplyScalar(0.5).add(new THREE.Vector3(0, 3.2, 0)));
      s.line.geometry.setFromPoints(s.curve.getPoints(40));
    }
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    this.clock.update(); const dt = Math.min(this.clock.getDelta(), 0.05); const t = this.clock.getElapsed();
    if (!this.paused) {
      this.hub.rotation.y += dt * 0.25;
      (this.hub.getObjectByName("ring0") as THREE.Mesh).rotation.z += dt * 0.4;
      (this.hub.getObjectByName("ring2") as THREE.Mesh).rotation.z -= dt * 0.3;
      const glow = this.hub.getObjectByName("glow") as THREE.Mesh; const p = 1 + Math.sin(t * 2) * 0.06; glow.scale.setScalar(p);
      for (const o of this.pickables) { o.position.y = Math.sin(t * 1.1 + o.userData.phase) * 0.18; o.rotation.y += dt * 0.3; }
    }
    // expand / collapse animation
    const target = this.expanded ? 1 : 0; this.expandT += (target - this.expandT) * Math.min(1, dt * 4);
    let moved = false;
    for (const g of this.clusterGroups) { const want = (g.userData.base as THREE.Vector3).clone().multiplyScalar(1 + this.expandT * 0.45); if (g.position.distanceToSquared(want) > 1e-5) { g.position.copy(want); moved = true; } }
    this.layerRings.forEach((r) => { (r.material as THREE.MeshBasicMaterial).opacity = this.expandT * 0.45; ((r.userData.label as THREE.Sprite).material as THREE.SpriteMaterial).opacity = this.expandT; });
    if (moved || !this.paused) this.refreshCurves();
    for (const s of this.streams) {
      s.points.visible = this.showFlow; s.line.visible = this.showFlow;
      if (!this.showFlow) continue;
      const arr = (s.points.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array;
      for (let i = 0; i < PARTICLES; i++) {
        if (!this.paused) s.offsets[i] = (s.offsets[i] + dt * s.speed) % 1;
        const v = s.curve.getPoint(s.offsets[i]); arr[i * 3] = v.x; arr[i * 3 + 1] = v.y; arr[i * 3 + 2] = v.z;
      }
      s.points.geometry.attributes.position.needsUpdate = true;
    }
    this.controls.autoRotate = !this.paused && this.autoRotate;
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };
  autoRotate = true;

  private hit(e: PointerEvent | MouseEvent) {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.mouse, this.camera);
    const h = this.ray.intersectObjects(this.pickables, true).find((x) => !(x.object instanceof THREE.Sprite));
    return h ? (h.object.userData.root as THREE.Object3D) : null;
  }
  private onMove = (e: PointerEvent) => {
    const o = this.hit(e);
    if (o !== this.hovered) { this.hovered?.scale.setScalar(1); this.hovered = o; o?.scale.setScalar(1.18); this.renderer.domElement.style.cursor = o ? "pointer" : "grab"; }
    const r = this.renderer.domElement.getBoundingClientRect();
    this.onHover?.(o ? (o.userData.pick as Pickable) : null, e.clientX - r.left, e.clientY - r.top);
  };
  private onClick = (e: MouseEvent) => { const o = this.hit(e); if (o) this.onPick?.(o.userData.pick as Pickable); };

  resize() { const w = this.host.clientWidth || 800, h = this.host.clientHeight || 560; this.renderer.setSize(w, h, false); this.renderer.domElement.style.width = "100%"; this.renderer.domElement.style.height = "100%"; this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  resetView() { this.camera.position.set(0, 11, 24); this.controls.target.set(0, 0, 0); this.controls.update(); }
  zoom(f: number) { const d = this.camera.position.clone().sub(this.controls.target); const len = Math.min(this.controls.maxDistance, Math.max(this.controls.minDistance, d.length() * f)); this.camera.position.copy(this.controls.target.clone().add(d.setLength(len))); }
  setVisible(v: boolean) { if (v && !this.raf) this.loop(); if (!v && this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; } }
  dispose() {
    cancelAnimationFrame(this.raf); this.raf = 0;
    this.renderer.domElement.removeEventListener("pointermove", this.onMove); this.renderer.domElement.removeEventListener("click", this.onClick);
    this.controls.dispose();
    this.scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); const mat = m.material as THREE.Material | THREE.Material[] | undefined; (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => { (x as THREE.SpriteMaterial).map?.dispose(); x.dispose(); }); });
    this.renderer.dispose(); this.renderer.domElement.remove();
  }
}

export { webglAvailable } from "./webgl";
