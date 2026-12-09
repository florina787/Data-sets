// Cinematic change-propagation view. Node states are driven ONLY by backend stage statuses passed to setState().
import * as THREE from 'three';

export const STAGES = [
  ['source', 'Document / connector / parameter'], ['ingest', 'Ingestion'], ['extract', 'Extraction'], ['validate', 'Validation & approval'],
  ['lake', 'Versioned scenario store'], ['engine', 'Scenario engine'], ['finance', 'Finance'], ['workforce', 'Workforce'], ['ai', 'AI economics'],
  ['risk', 'Bottlenecks & mandates'], ['twin', '3D digital twin'], ['dash', 'Executive dashboard'], ['copilot', 'Copilot recommendation'],
];
const POS = { source: [-15, 0], ingest: [-12, 0], extract: [-9, 0], validate: [-6, 0], lake: [-3, 0], engine: [0, 0], finance: [3.5, 4.5], workforce: [3.5, 1.5],
  ai: [3.5, -1.5], risk: [3.5, -4.5], twin: [7.5, 2], dash: [7.5, -2], copilot: [11.5, 0] };
const LINKS = [['source', 'ingest'], ['ingest', 'extract'], ['extract', 'validate'], ['validate', 'lake'], ['lake', 'engine'], ['engine', 'finance'], ['engine', 'workforce'],
  ['engine', 'ai'], ['engine', 'risk'], ['finance', 'dash'], ['workforce', 'twin'], ['ai', 'dash'], ['risk', 'dash'], ['twin', 'dash'], ['dash', 'copilot']];
const COL = { idle: 0x334155, running: 0xfbbf24, done: 0x22d3ee, failed: 0xf87171, waiting: 0x8b6cff };

export function mount(el, opts = {}) {
  const W = el.clientWidth, H = el.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(W, H); el.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0x060914, 30, 70);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 200); cam.position.set(-2, -9, 26); cam.lookAt(-1, 0, 0);
  scene.add(new THREE.AmbientLight(0xffffff, 0.5)); const pl = new THREE.PointLight(0x88aaff, 2, 80); pl.position.set(0, 0, 18); scene.add(pl);
  const nodes = {}, labels = [];
  const geo = new THREE.IcosahedronGeometry(0.9, 2);
  STAGES.forEach(([k, name], si) => {
    const m = new THREE.MeshStandardMaterial({ color: COL.idle, emissive: COL.idle, emissiveIntensity: 0.25, roughness: 0.35, metalness: 0.3 });
    const mesh = new THREE.Mesh(geo, m); mesh.position.set(POS[k][0], POS[k][1], 0); scene.add(mesh);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.05, 8, 48), new THREE.MeshBasicMaterial({ color: COL.idle, transparent: true, opacity: 0.0 }));
    ring.position.copy(mesh.position); scene.add(ring);
    nodes[k] = { mesh, ring, state: 'idle' };
    const d = document.createElement('div'); d.className = 'l3lab'; d.textContent = name; el.appendChild(d); labels.push([d, mesh, si < 6 && si % 2 ? 1 : -1]);
  });
  const curves = LINKS.map(([a, b]) => {
    const A = nodes[a].mesh.position, B = nodes[b].mesh.position;
    const c = new THREE.QuadraticBezierCurve3(A.clone(), new THREE.Vector3((A.x + B.x) / 2, (A.y + B.y) / 2, 1.6), B.clone());
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(c.getPoints(30)), new THREE.LineBasicMaterial({ color: 0x24314f, transparent: true, opacity: 0.8 }));
    scene.add(line); return { a, b, c, line };
  });
  // particles flow only along links whose source node is done (real state)
  const N = 260, pg = new THREE.BufferGeometry(), pos = new Float32Array(N * 3); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0x9ee7ff, size: 0.22, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(pts); const pstate = [...Array(N)].map((_, i) => ({ link: i % curves.length, t: Math.random() }));
  let raf, t0 = performance.now(), alive = true;
  function frame(now) {
    if (!alive) return; const t = (now - t0) / 1000;
    Object.values(nodes).forEach(n => {
      const s = n.state; n.mesh.rotation.y += 0.004;
      const pulse = s === 'running' ? 0.6 + 0.4 * Math.sin(t * 6) : s === 'done' ? 0.8 : s === 'failed' ? 0.9 : 0.25;
      n.mesh.material.emissiveIntensity = pulse; n.ring.material.opacity = s === 'running' ? 0.5 + 0.4 * Math.sin(t * 6) : s === 'done' ? 0.35 : s === 'failed' ? 0.8 : 0;
      n.ring.scale.setScalar(s === 'running' ? 1 + 0.15 * Math.sin(t * 6) : 1);
    });
    const active = curves.map(c => nodes[c.a].state === 'done' && nodes[c.b].state !== 'idle');
    pstate.forEach((p, i) => { const c = curves[p.link]; if (!active[p.link]) { pos[i * 3 + 2] = -999; p.t = Math.random(); return; }
      p.t += opts.reduced ? 0 : 0.008 + (i % 7) * 0.001; if (p.t > 1) p.t = 0; const v = c.c.getPoint(p.t); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z; });
    pg.attributes.position.needsUpdate = true;
    curves.forEach((c, i) => { c.line.material.color.setHex(active[i] ? 0x22d3ee : nodes[c.a].state === 'failed' ? 0xf87171 : 0x24314f); });
    if (!opts.reduced) cam.position.x = -2 + Math.sin(t * 0.15) * 1.5;
    cam.lookAt(-1, 0, 0); renderer.render(scene, cam);
    const r = el.getBoundingClientRect();
    labels.forEach(([d, m, up]) => { const v = m.position.clone(); v.y += up > 0 ? 1.9 : -1.5; v.project(cam); d.style.transform = `translate(${(v.x + 1) / 2 * r.width}px,${(1 - v.y) / 2 * r.height}px) translate(-50%,0)`; });
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return {
    setState(k, s) { const n = nodes[k]; if (!n) return; n.state = s; n.mesh.material.color.setHex(COL[s]); n.mesh.material.emissive.setHex(COL[s]); n.ring.material.color.setHex(COL[s]); },
    dispose() { alive = false; cancelAnimationFrame(raf); scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss(); el.innerHTML = ''; },
  };
}
