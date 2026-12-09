// 3D organisation twin: one instanced block per (unit, layer) cell. Sizes and links are the engine's counts.
import * as THREE from 'three';
import { OrbitControls } from '/vendor/OrbitControls.js';

const PAL = [0x4f8cff, 0x8b6cff, 0x22d3ee, 0x34d399, 0xfbbf24, 0xf87171, 0xf472b6, 0xa3e635, 0x38bdf8, 0xc084fc, 0xfb923c, 0x94a3b8, 0x2dd4bf, 0xe879f9];

export function mount(el, data, opt) {
  const c = document.createElement('canvas');
  const gl = c.getContext('webgl2') || c.getContext('webgl');
  if (!gl) throw new Error('WebGL not available');
  el.innerHTML = '';
  const W = el.clientWidth, H = el.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(W, H); el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 500); cam.position.set(3, -6, 36);
  const ctl = new OrbitControls(cam, renderer.domElement); ctl.enableDamping = true; ctl.target.set(0, -12, 0);
  scene.add(new THREE.AmbientLight(0xffffff, 0.55)); const dl = new THREE.DirectionalLight(0xffffff, 1.1); dl.position.set(10, 20, 30); scene.add(dl);

  const units = [...new Set([...data.twin.baseline.nodes, ...data.twin.future.nodes].map(n => n.unit))];
  const key = (u, l) => `${u}|${l}`;
  const cells = {};
  for (const side of ['baseline', 'future']) for (const n of data.twin[side].nodes) {
    const k = key(n.unit, n.layer); cells[k] = cells[k] || { unit: n.unit, layer: n.layer, baseline: null, future: null }; cells[k][side] = n;
  }
  const list = Object.values(cells);
  const pos = (u, l) => new THREE.Vector3((units.indexOf(u) - (units.length - 1) / 2) * 2.6, -(l - 1) * 1.7, 0);
  const size = n => n ? 0.25 + Math.log10(n.n + 1) * 0.42 : 0.0001;
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ metalness: 0.2, roughness: 0.35, transparent: true, opacity: 0.95 });
  const mesh = new THREE.InstancedMesh(geo, mat, list.length);
  const col = new THREE.Color();
  list.forEach((c, i) => mesh.setColorAt(i, col.set(PAL[units.indexOf(c.unit) % PAL.length])));
  scene.add(mesh);

  // layer-7 plane
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(units.length * 2.6 + 2, 0.06), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
  plane.position.set(0, -(7 - 1) * 1.7 - 0.85, 0); scene.add(plane);
  const lbl = (txt, x, y) => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d'); g.fillStyle = '#c9d3f0'; g.font = '26px sans-serif'; g.fillText(txt, 4, 40);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true })); sp.scale.set(4, 1, 1); sp.position.set(x, y, 0); scene.add(sp); };
  units.forEach((u, i) => lbl(u, pos(u, 1).x + 1.4, 1.6 + (i % 2) * 0.9));
  lbl('layer 7 limit', -(units.length * 1.3) - 1.5, plane.position.y + 0.6);

  // edges: one LineSegments per state, cross-faded
  const edges = side => {
    const pts = [], cl = [];
    for (const e of data.twin[side].edges) {
      if (e.from_unit === e.to_unit && e.from_layer === e.to_layer) continue;
      const a = pos(e.from_unit, e.from_layer), b = pos(e.to_unit, e.to_layer);
      pts.push(a.x, a.y, a.z, b.x, b.y, b.z);
      const s = Math.min(1, Math.log10(e.n + 1) / 4); cl.push(s * .5, s * .8, s, s * .5, s * .8, s);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
    const ls = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: side === 'baseline' ? 0.7 : 0 })); scene.add(ls); return ls;
  };
  const eB = edges('baseline'), eF = edges('future');

  let t = 0, target = 0, filter = '';
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  const apply = () => {
    list.forEach((c, i) => {
      const sb = size(c.baseline), sf = size(c.future); let s = sb + (sf - sb) * t;
      if (filter && c.unit !== filter) s *= 0.25;
      const p = pos(c.unit, c.layer);
      m4.compose(p, q, new THREE.Vector3(s, s, s)); mesh.setMatrixAt(i, m4);
    });
    mesh.instanceMatrix.needsUpdate = true; eB.material.opacity = 0.7 * (1 - t); eF.material.opacity = 0.7 * t;
  };
  apply();
  opt.setFilter(f => { filter = f; apply(); });
  const setBtn = () => { opt.btnB.className = 'btn' + (target === 0 ? '' : ' ghost'); opt.btnF.className = 'btn' + (target === 1 ? '' : ' ghost'); };
  opt.btnB.onclick = () => { target = 0; if (opt.reduced) { t = 0; apply(); } setBtn(); };
  opt.btnF.onclick = () => { target = 1; if (opt.reduced) { t = 1; apply(); } setBtn(); };

  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  renderer.domElement.addEventListener('pointermove', ev => {
    const r = renderer.domElement.getBoundingClientRect(); mouse.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, cam); const h = ray.intersectObject(mesh)[0];
    if (h) { const c = list[h.instanceId]; const f = v => v ? v.n.toLocaleString() + ' people, ' + v.managers.toLocaleString() + ' managers' : 'none';
      opt.info(`<b>${c.unit} · layer ${c.layer}</b><br>Current: ${f(c.baseline)}<br>Future: ${f(c.future)}<br><span class="muted">${c.layer > 7 && !c.future ? 'Layer removed by the design' : ''}</span>`); }
  });
  const loop = () => {
    if (!el.isConnected) { renderer.dispose(); return; }
    if (Math.abs(t - target) > 1e-3) { t += (target - t) * 0.06; apply(); }
    ctl.update(); renderer.render(scene, cam); requestAnimationFrame(loop);
  };
  loop();
}
