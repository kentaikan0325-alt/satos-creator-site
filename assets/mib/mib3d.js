/*
 * MIB (ミブ) — the little 3D guide of satoscreator.com
 *
 * Built only from Three.js primitives (no model files, no paid assets) and
 * measured from the official art (assets/mib/mib.png).
 *
 * MIB lives in the hero, among seven pillars of light. On its own it walks around, looks around,
 * taps the phone (apps), sits by the books, jumps, spins, and falls asleep
 * when nobody is around. Visitors can:
 *   - tap MIB            -> a reaction (wakes it up if it is sleeping)
 *   - tap the floor      -> MIB walks there
 *   - the random button  -> [data-mib-act="random"] (also: wave|jump|spin|walk|phone|books|sleep)
 *   - window event       -> window.dispatchEvent(new Event("mib:wave"))
 *
 * Colors (on the stage element):
 *   data-body="#C2ED75" data-visor="#2E2D2D" data-eye="#F9F0E3" data-feet="#2E2D2D"
 *
 * Real 3D file: put it in assets/mib/ and set data-model="assets/mib/mib.glb".
 * It is loaded with GLTFLoader, scaled to MIB's height and moved by the same
 * behaviours. Animation clips whose names contain idle / walk / sleep / wave /
 * jump play with the matching behaviour (otherwise "idle" or the first clip).
 */
import * as THREE from "three";

const stage = document.getElementById("mib-stage");
if (stage) {
  try { start(stage); }
  catch (err) { stage.classList.add("mib-no3d"); console.warn("MIB 3D disabled:", err); }
}

function start(el) {
  const probe = document.createElement("canvas");
  if (!(probe.getContext("webgl2") || probe.getContext("webgl"))) { el.classList.add("mib-no3d"); return; }

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const C = {
    body: el.dataset.body || "#C2ED75",
    bodyLight: el.dataset.bodyLight || "#CBF287",
    visor: el.dataset.visor || "#2E2D2D",
    eye: el.dataset.eye || "#F9F0E3",
    feet: el.dataset.feet || "#2E2D2D",
    ink: "#16170F",
  };
  const lang = () => (document.documentElement.lang === "en" ? "en" : "ja");
  const rand = (a, b) => a + Math.random() * (b - a);
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
  const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

  // ---------------------------------------------------------------- renderer
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.setAttribute("aria-hidden", "true");
  renderer.domElement.className = "mib-canvas";
  el.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 80);
  const CAM_Y = 3.6, CAM_Z = 14.5, LOOK_Y = 1.85;
  camera.position.set(0, CAM_Y, CAM_Z);
  camera.lookAt(0, LOOK_Y, 0);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xa99be0, 2.0));
  const key = new THREE.DirectionalLight(0xffffff, 1.05);
  key.position.set(-3, 6, 5);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.35);
  fill.position.set(4, 1.5, 4);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0x8b5cf6, 5);   // the pillars behind MIB
  rim.position.set(3, 3, -6);
  scene.add(rim);

  const mGreen = new THREE.MeshStandardMaterial({ color: C.body, roughness: 0.85, metalness: 0 });
  const mFeet = new THREE.MeshStandardMaterial({ color: C.feet, roughness: 0.7, metalness: 0 });
  const mInk = new THREE.MeshStandardMaterial({ color: C.ink, roughness: 0.6, metalness: 0 });

  function lathe(profile, segments = 96, phiStart = 0) {
    const curve = new THREE.CatmullRomCurve3(profile.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, "centripetal");
    const pts = curve.getSpacedPoints(160).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
    pts[0].x = 0; pts[pts.length - 1].x = 0;
    return { geo: new THREE.LatheGeometry(pts, segments, phiStart), pts };
  }

  function softDisc(alpha) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const x = c.getContext("2d");
    const gr = x.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, `rgba(18,20,15,${alpha})`);
    gr.addColorStop(1, "rgba(18,20,15,0)");
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
  }
  function shadowMesh(w, d, alpha) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), softDisc(alpha));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.003;
    m.renderOrder = 1;
    return m;
  }

  // ---------------------------------------------------------------- floor (dot grid, fades out)
  const floorTex = (() => {
    const c = document.createElement("canvas");
    c.width = 1024; c.height = 256;
    const x = c.getContext("2d");
    for (let j = 0; j < 9; j++) for (let i = 0; i < 48; i++) {
      const u = (i + 0.5) / 48, v = (j + 0.5) / 9;
      const side = Math.min(1, Math.min(u, 1 - u) * 5);
      const depth = Math.min(1, v * 1.6) * Math.min(1, (1 - v) * 4);
      x.fillStyle = `rgba(167,139,250,${0.55 * side * depth})`;
      x.beginPath(); x.arc(u * 1024, v * 256, 2.4, 0, Math.PI * 2); x.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 8;
    return t;
  })();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(32, 8), new THREE.MeshBasicMaterial({ map: floorTex, transparent: true, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -0.8);
  scene.add(floor);

  // ---------------------------------------------------------------- seven pillars of light
  function glowTex(w, h, paint) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const x = c.getContext("2d"), img = x.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) img.data.set(paint(i / (w - 1) * 2 - 1, j / (h - 1)), (j * w + i) * 4);
    x.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const beamTex = glowTex(128, 256, (u, v) => {           // v: 0 = top, 1 = floor
    const edge = 1 - Math.abs(u);
    const core = Math.exp(-u * u * 1100), halo = (Math.exp(-u * u * 60) * 0.4 + Math.exp(-u * u * 7) * 0.26) * edge;
    const fade = Math.min(1, (1 - v) * 40);
    return [lerp(132, 96, v) + 95 * core, lerp(66, 84, v) + 110 * core, 246 + 9 * core, 255 * Math.min(1, core + halo) * fade];
  });
  const poolTex = glowTex(128, 128, (u, v) => {
    const d = Math.hypot(u, v * 2 - 1);
    return [139, 92, 246, 255 * Math.pow(Math.max(0, 1 - d), 2.4)];
  });
  const glowMat = (map) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  // at: share of the screen width (wide / phone), z: depth, w: thickness, o: brightness
  const PILLARS = [
    { at: [0.05, 0.06], z: -7.0, w: 1.6, o: 0.35 },
    { at: [0.47, 0.24], z: -5.0, w: 1.3, o: 0.5 },
    { at: [0.565, 0.42], z: -1.1, w: 1.7, o: 0.85 },
    { at: [0.66, 0.6], z: -6.0, w: 2.6, o: 0.6 },
    { at: [0.765, 0.74], z: -2.4, w: 1.5, o: 0.9 },
    { at: [0.87, 0.86], z: -0.5, w: 1.9, o: 1 },
    { at: [0.965, 0.97], z: -4.0, w: 2.2, o: 0.7 },
  ].map((d) => {
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(d.w * 2, 30), glowMat(beamTex));
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(d.w * 2.6, d.w * 1.5), glowMat(poolTex));
    beam.position.set(0, 15, d.z);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.002, d.z);
    scene.add(beam, pool);
    return { ...d, beam, pool };
  });
  function lightPillars(t) {
    PILLARS.forEach((p, i) => {
      const near = Math.exp(-Math.pow(p.beam.position.x - actor.position.x, 2) * 0.9) * (p.z > -3 ? 0.45 : 0.15);
      const breathe = reduceMotion ? 0.9 : 0.84 + 0.16 * Math.sin(t * (0.5 + i * 0.07) + i * 1.9);
      const a = Math.min(1, p.o * dim * breathe + near);    // a pillar lights up when MIB walks past
      p.beam.material.opacity = a;
      p.pool.material.opacity = a * 0.8;
    });
  }

  // ---------------------------------------------------------------- MIB
  const actor = new THREE.Group();      // place on the floor + facing
  scene.add(actor);
  const rig = new THREE.Group();        // jumps and squash
  actor.add(rig);
  const body3d = new THREE.Group();     // all primitives (hidden when a model file loads)
  rig.add(body3d);
  const upper = new THREE.Group();      // body + arms + head: bobs, sits
  body3d.add(upper);

  const BODY_BOTTOM = 0.1, HEAD_BOTTOM = 0.84;

  const footGeo = lathe([[0, 0], [0.15, 0], [0.18, 0.03], [0.18, 0.12], [0.14, 0.2], [0.06, 0.24], [0, 0.245]], 48).geo;
  function makeFoot(x) {
    const p = new THREE.Group();
    p.position.set(x, 0, 0.02);
    const f = new THREE.Mesh(footGeo, mFeet);
    f.scale.set(1, 1, 1.15);
    p.add(f);
    body3d.add(p);
    return p;
  }
  const footL = makeFoot(-0.21), footR = makeFoot(0.21);

  const body = new THREE.Mesh(lathe([[0, 0], [0.26, 0.01], [0.38, 0.08], [0.415, 0.22], [0.4, 0.4], [0.35, 0.58], [0.3, 0.72], [0, 0.8]], 64).geo, mGreen);
  body.scale.set(0.9, 0.95, 0.82);
  body.position.y = BODY_BOTTOM;
  upper.add(body);

  function arm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.28, BODY_BOTTOM + 0.6, 0);
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), mGreen);
    m.scale.set(0.1, 0.25, 0.1);
    m.position.y = -0.2;
    pivot.add(m);
    upper.add(pivot);
    return pivot;
  }
  const armL = arm(-1), armR = arm(1);

  // head (onigiri / drop shape) with a painted face
  const headProfile = [
    [0, 0], [0.55, 0], [0.8, 0.03], [0.93, 0.12], [0.99, 0.28], [1.0, 0.45], [0.98, 0.62],
    [0.93, 0.78], [0.84, 0.95], [0.72, 1.12], [0.57, 1.28], [0.4, 1.42], [0.22, 1.52], [0, 1.56],
  ];
  const H = lathe(headProfile, 128, Math.PI); // front (+z) at u = 0.5
  const headPts = H.pts;
  const arc = [0];
  for (let i = 1; i < headPts.length; i++) arc.push(arc[i - 1] + headPts[i].distanceTo(headPts[i - 1]));
  const arcLen = arc[arc.length - 1];
  function at(y) {
    for (let i = 1; i < headPts.length; i++) {
      const a = headPts[i - 1], b = headPts[i];
      if ((a.y - y) * (b.y - y) <= 0 && a.y !== b.y) {
        const t = (y - a.y) / (b.y - a.y);
        return { r: a.x + (b.x - a.x) * t, v: (arc[i - 1] + (arc[i] - arc[i - 1]) * t) / arcLen };
      }
    }
    return { r: headPts[1].x, v: 0 };
  }
  const TEX_W = 2048, TEX_H = Math.round(TEX_W * arcLen / (2 * Math.PI));
  const tex = document.createElement("canvas");
  tex.width = TEX_W; tex.height = TEX_H;
  const g = tex.getContext("2d");
  function toTex(x, y) {
    const { r, v } = at(y);
    const s = Math.max(-0.999, Math.min(0.999, x / (r || 1e-3)));
    return [(0.5 + Math.asin(s) / (2 * Math.PI)) * TEX_W, (1 - v) * TEX_H];
  }
  function fillShape(outline) {
    g.beginPath();
    outline.forEach(([x, y], i) => { const [px, py] = toTex(x, y); i ? g.lineTo(px, py) : g.moveTo(px, py); });
    g.closePath();
    g.fill();
  }
  function stadium(cx, cy, w, h, n = 40) {
    const r = Math.min(w, h) / 2, out = [];
    const hx = w / 2 - r, hy = h / 2 - r;
    const corners = [[hx, hy, 0], [-hx, hy, Math.PI / 2], [-hx, -hy, Math.PI], [hx, -hy, 1.5 * Math.PI]];
    for (const [ox, oy, a0] of corners)
      for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * (Math.PI / 2); out.push([cx + ox + r * Math.cos(a), cy + oy + r * Math.sin(a)]); }
    return out;
  }
  // curved stroke on an ellipse (closed eyes), with round caps
  function stroke(cx, cy, rx, ry, a0, a1, th) {
    const out = [], inner = [];
    for (let i = 0; i <= 32; i++) {
      const a = a0 + (a1 - a0) * (i / 32);
      out.push([cx + (rx + th / 2) * Math.cos(a), cy + (ry + th / 2) * Math.sin(a)]);
      inner.push([cx + (rx - th / 2) * Math.cos(a), cy + (ry - th / 2) * Math.sin(a)]);
    }
    fillShape(out.concat(inner.reverse()));
    for (const a of [a0, a1]) fillShape(stadium(cx + rx * Math.cos(a), cy + ry * Math.sin(a), th, th, 10));
  }

  const FACE = {
    visor: { cx: 0.0, cy: 0.6, w: 1.66, h: 0.6 },
    eyeL: { cx: -0.36, cy: 0.61, w: 0.2, h: 0.2 },   // round dot
    eyeR: { cx: 0.4, cy: 0.61, w: 0.13, h: 0.34 },   // tall pill
  };
  let faceKey = "";
  const headTex = new THREE.CanvasTexture(tex);
  headTex.colorSpace = THREE.SRGBColorSpace;
  headTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  function paintFace(expr, open = 1) {
    const k = expr + ":" + open;
    if (k === faceKey) return;
    faceKey = k;
    g.fillStyle = C.body;
    g.fillRect(0, 0, TEX_W, TEX_H);
    g.fillStyle = C.bodyLight;
    fillShape([[-1.2, 1.6], [1.2, 1.6], [1.2, 1.25], [0.4, 1.1], [-0.4, 1.0], [-1.2, 0.95]]);
    g.fillStyle = C.visor;
    const V = FACE.visor;
    fillShape(stadium(V.cx, V.cy, V.w, V.h));
    g.fillStyle = C.eye;
    const L = FACE.eyeL, R = FACE.eyeR;
    if (expr === "sleep") {            // ‿ ‿
      for (const e of [L, R]) stroke(e.cx, e.cy + 0.04, 0.1, 0.07, Math.PI * 1.1, Math.PI * 1.9, 0.05);
    } else if (expr === "happy") {     // ^ ^
      for (const e of [L, R]) stroke(e.cx, e.cy - 0.06, 0.1, 0.1, Math.PI * 0.12, Math.PI * 0.88, 0.055);
    } else if (expr === "wow") {       // wide awake
      fillShape(stadium(L.cx, L.cy, 0.27, 0.27, 24));
      fillShape(stadium(R.cx, R.cy, 0.17, 0.42, 24));
    } else {
      for (const e of [L, R]) {
        const h = Math.max(0.03, e.h * open), w = open < 0.35 ? Math.max(e.w, 0.16) : e.w;
        fillShape(stadium(e.cx, e.cy, w, h, 24));
      }
    }
    headTex.needsUpdate = true;
  }
  paintFace("normal", 1);

  const headPivot = new THREE.Group();
  headPivot.position.y = HEAD_BOTTOM;
  upper.add(headPivot);
  const head = new THREE.Mesh(H.geo, new THREE.MeshStandardMaterial({ map: headTex, roughness: 0.85, metalness: 0 }));
  head.scale.z = 0.88;
  headPivot.scale.setScalar(1.1);
  headPivot.add(head);

  const sprout = new THREE.Group();
  sprout.position.set(0.04, 1.47, 0);
  headPivot.add(sprout);
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, -0.06, 0), new THREE.Vector3(0.05, 0.16, 0), new THREE.Vector3(0.14, 0.33, 0),
    new THREE.Vector3(0.3, 0.44, 0), new THREE.Vector3(0.48, 0.45, 0), new THREE.Vector3(0.62, 0.36, 0),
    new THREE.Vector3(0.67, 0.22, 0),
  ]);
  sprout.add(new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 64, 0.118, 28, false), mGreen));
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.118, 28, 18), mGreen);
  tip.position.copy(stemCurve.getPoint(1));
  sprout.add(tip);
  const flare = new THREE.Mesh(lathe([[0, 0], [0.34, 0], [0.22, 0.06], [0.15, 0.13], [0.125, 0.22], [0, 0.24]], 48).geo, mGreen);
  flare.position.y = -0.1;
  sprout.add(flare);

  const mibShadow = shadowMesh(1.9, 1.2, 0.3);
  scene.add(mibShadow);

  // ---------------------------------------------------------------- props
  // a big phone standing on the floor (the apps)
  const phone = new THREE.Group();
  scene.add(phone);
  const PW = 0.86, PH = 1.66;
  const phoneShape = new THREE.Shape();
  {
    const s = phoneShape, w = PW, h = PH, r = 0.14;
    s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2);
    s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  }
  const phoneBody = new THREE.Mesh(new THREE.ExtrudeGeometry(phoneShape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 3, curveSegments: 10 }), mInk);
  phoneBody.position.z = -0.04;
  const screenC = document.createElement("canvas");
  screenC.width = 256; screenC.height = 512;
  const sg = screenC.getContext("2d");
  const screenTex = new THREE.CanvasTexture(screenC);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  let litTile = -1;
  function rrect(x, y, w, h, r) {
    sg.beginPath(); sg.moveTo(x + r, y); sg.arcTo(x + w, y, x + w, y + h, r); sg.arcTo(x + w, y + h, x, y + h, r);
    sg.arcTo(x, y + h, x, y, r); sg.arcTo(x, y, x + w, y, r); sg.closePath(); sg.fill();
  }
  function paintScreen() {
    sg.fillStyle = "#23251C"; sg.fillRect(0, 0, 256, 512);
    sg.fillStyle = "#3A3D31"; rrect(98, 18, 60, 14, 7);
    const size = 78, gap = 32;
    for (let i = 0; i < 6; i++) {
      const cx = 34 + (i % 2) * (size + gap), cy = 66 + Math.floor(i / 2) * (size + gap + 22);
      sg.fillStyle = i === litTile ? "#FFFFFF" : ["#C2ED75", "#EEF7DC", "#8FBF4A"][i % 3];
      rrect(cx, cy, size, size, 20);
      sg.fillStyle = "rgba(255,255,255,.26)";
      rrect(cx + 8, cy + size + 9, size - 16, 6, 3);
    }
    screenTex.needsUpdate = true;
  }
  paintScreen();
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(PW - 0.1, PH - 0.1), new THREE.MeshBasicMaterial({ map: screenTex }));
  screen.position.z = 0.068;
  const phoneTilt = new THREE.Group();
  phoneTilt.add(phoneBody, screen);
  phoneTilt.position.y = PH / 2 + 0.06;
  phoneTilt.rotation.x = -0.1;
  const standM = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.08, 40), mInk);
  standM.position.y = 0.04;
  phone.add(phoneTilt, standM, shadowMesh(1.5, 0.9, 0.22));

  // two books lying flat (the Brain book + Japan Basics)
  const books = new THREE.Group();
  scene.add(books);
  const mPages = new THREE.MeshStandardMaterial({ color: "#F6F2E6", roughness: 0.9 });
  function book(w, h, d, cover, y, ry) {
    const mc = new THREE.MeshStandardMaterial({ color: cover, roughness: 0.75 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [mPages, mc, mc, mc, mPages, mPages]);
    m.position.y = y + h / 2;
    m.rotation.y = ry;
    books.add(m);
  }
  book(1.6, 0.3, 1.15, C.ink, 0, 0.12);
  book(1.42, 0.26, 1.02, C.body, 0.3, -0.1);
  books.add(shadowMesh(2.0, 1.4, 0.2));

  // ---------------------------------------------------------------- layout
  // The canvas fills the whole hero, so the view is set in pixels: how tall MIB is,
  // how far the floor sits above the bottom edge, and which part MIB walks in.
  let phoneX = 3, booksX = -3, dim = 1;
  const bounds = { x0: -3, x1: 3, z0: -2, z1: 0.9 };
  function layout(w, h) {
    const wide = w >= 860;
    const mibPx = wide ? clamp(h * 0.33, 210, 320) : clamp(w * 0.46, 140, 230);
    const floorPx = wide ? 120 : 112;
    const centerX = wide ? w * 0.7 : w * 0.5;
    const halfPx = wide ? Math.min(w * 0.27, 520) : w * 0.5;
    const unit = 2.9 / mibPx;                             // world units per pixel at MIB's distance
    const dist = Math.hypot(CAM_Z, CAM_Y - LOOK_Y);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan((h * unit) / 2 / dist));
    camera.aspect = w / h;
    camera.setViewOffset(w, h, w / 2 - centerX, h / 2 - (h - floorPx - LOOK_Y / unit), w, h);

    const usable = Math.max(0.9, halfPx * unit - 1.0);
    phoneX = usable; booksX = -usable;
    phone.position.set(phoneX, 0, -0.75);
    phone.rotation.y = -0.38;
    books.position.set(booksX, 0, -0.55);
    bounds.x0 = -usable; bounds.x1 = usable;
    floor.scale.x = Math.max(0.5, (w * unit * 1.5) / 32);
    dim = wide ? 1 : 0.7;
    for (const p of PILLARS) {
      const x = (p.at[wide ? 0 : 1] * w - centerX) * unit * ((dist - p.z) / dist);
      p.beam.position.x = p.pool.position.x = x;
    }
  }

  // ---------------------------------------------------------------- bubble + Zzz (HTML, so text stays crisp)
  const bubble = document.createElement("div");
  bubble.className = "mib-bubble";
  bubble.setAttribute("aria-live", "polite");
  el.appendChild(bubble);
  let bubbleUntil = 0;
  const LINES = {
    hello: ["こんにちは、MIBです！", "Hi, I'm MIB!"],
    walk: ["いくよー", "On my way!"],
    phone: ["アプリ、作ってます", "Building apps here."],
    books: ["本とガイドも出してます", "I made these, too."],
    sleep: ["おやすみ…", "Nap time…"],
    wake: ["はっ！起きてます！", "I'm up! I'm up!"],
    jump: ["ぴょん！", "Boing!"],
    spin: ["くるっ", "Whee!"],
    wave: ["やあ！", "Hey there!"],
  };
  function say(key, ms = 2200) {
    const l = LINES[key];
    if (!l) return;
    bubble.textContent = l[lang() === "en" ? 1 : 0];
    bubble.classList.add("on");
    bubbleUntil = performance.now() + ms;
  }
  const tmpV = new THREE.Vector3();
  function screenOf(x, y, z) {
    tmpV.set(x, y, z).project(camera);
    return [(tmpV.x * 0.5 + 0.5) * el.clientWidth, (-tmpV.y * 0.5 + 0.5) * el.clientHeight];
  }
  let lastZ = 0;
  function spawnZ(now) {
    if (now - lastZ < 1100) return;
    lastZ = now;
    const z = document.createElement("span");
    z.className = "mib-z";
    z.textContent = "z";
    const [sx, sy] = screenOf(actor.position.x + 0.75, 2.35, actor.position.z);
    z.style.left = sx + "px"; z.style.top = sy + "px";
    z.style.fontSize = (13 + Math.random() * 8) + "px";
    el.appendChild(z);
    setTimeout(() => z.remove(), 2600);
  }
  function ping(p) {
    const [sx, sy] = screenOf(p.x, 0, p.z);
    const m = document.createElement("span");
    m.className = "mib-ping";
    m.style.left = sx + "px"; m.style.top = sy + "px";
    el.appendChild(m);
    setTimeout(() => m.remove(), 900);
  }

  // ---------------------------------------------------------------- optional model file
  let model = null, mixer = null, playing = null;
  const clips = {};
  const modelUrl = el.dataset.model;
  if (modelUrl) {
    import("../vendor/addons/loaders/GLTFLoader.js").then(({ GLTFLoader }) => {
      new GLTFLoader().load(modelUrl, (gltf) => {
        const m = gltf.scene;
        const box = new THREE.Box3().setFromObject(m);
        const size = box.getSize(new THREE.Vector3());
        m.scale.setScalar(2.75 / (size.y || 1));
        box.setFromObject(m);
        const c = box.getCenter(new THREE.Vector3());
        m.position.set(-c.x, -box.min.y, -c.z);
        body3d.visible = false;
        rig.add(m);
        model = m;
        if (gltf.animations && gltf.animations.length) {
          mixer = new THREE.AnimationMixer(m);
          for (const a of gltf.animations) clips[a.name.toLowerCase()] = mixer.clipAction(a);
          const idleName = Object.keys(clips).find((n) => /idle/.test(n));
          clips.__default = idleName ? clips[idleName] : mixer.clipAction(gltf.animations[0]);
          playClip(act ? act.clip : "idle");
        }
        el.classList.add("mib-model");
        kick();
      }, undefined, (err) => console.warn("MIB model not loaded, keeping the built-in one:", err));
    }).catch((err) => console.warn("GLTFLoader unavailable:", err));
  }
  function playClip(name) {
    if (!mixer) return;
    const k = Object.keys(clips).find((n) => n !== "__default" && n.includes(name || "idle"));
    const next = (k && clips[k]) || clips.__default;
    if (next === playing) return;
    next.reset().fadeIn(0.25).play();
    if (playing) playing.fadeOut(0.25);
    playing = next;
  }

  // ---------------------------------------------------------------- pose
  // each frame the behaviour writes a target pose; the body eases toward it
  const pose = { sit: 0, hy: 0, hp: 0, hr: 0, aLz: -0.42, aRz: 0.42, aLx: 0, aRx: 0, droop: 0 };
  const cur = { ...pose };
  let expr = "normal";
  let yawTarget = 0, walkPhase = 0, walkAmt = 0;
  let lookX = 0, lookTX = 0, pointerIn = false;
  let sleeping = false;
  let lastInput = performance.now();

  // ---------------------------------------------------------------- behaviours
  let act = null, actT = 0;
  function setAct(a) {
    if (act && act.exit) act.exit();
    act = a; actT = 0;
    if (a.enter) a.enter();
    playClip(a.clip);
    kick();
  }

  function idle(dur = rand(2, 4)) {
    let nextGlance = 0, glance = 0;
    return {
      name: "idle", clip: "idle",
      enter() { yawTarget = 0; },
      update(dt, t) {
        if (t > nextGlance) { glance = Math.random() < 0.4 ? 0 : rand(-0.7, 0.7); nextGlance = t + rand(0.9, 1.8); }
        pose.hy = pointerIn ? lookX : glance;
        return t > dur;
      },
    };
  }
  function walkTo(x, z, then, speech) {
    x = clamp(x, bounds.x0, bounds.x1); z = clamp(z, bounds.z0, bounds.z1);
    return {
      name: "walk", clip: "walk",
      enter() { if (speech) say(speech, 1400); },
      update(dt) {
        const dx = x - actor.position.x, dz = z - actor.position.z, d = Math.hypot(dx, dz);
        pose.hy = -angDiff(0, actor.rotation.y) * 0.62; // keep the face toward the visitor
        if (d < 0.05) {
          walkAmt = Math.max(0, walkAmt - dt * 6);
          if (walkAmt > 0.05) return false;
          if (then) { setAct(then()); return false; }
          return true;
        }
        yawTarget = Math.atan2(dx, dz);
        walkAmt = Math.min(1, walkAmt + dt * 5);
        if (Math.abs(angDiff(actor.rotation.y, yawTarget)) < 0.9) {
          const sp = Math.min(d, 2.1 * dt);
          actor.position.x += (dx / d) * sp;
          actor.position.z += (dz / d) * sp;
          walkPhase += sp * 5.2;
        }
        return false;
      },
    };
  }
  function wave(line = "wave", ms = 1700) {
    return {
      name: "wave", clip: "wave",
      enter() { yawTarget = 0; say(line, ms); },
      update(dt, t) {
        expr = "happy";
        pose.aRz = 2.35 + Math.sin(t * 11) * 0.35;
        pose.hr = -0.08;
        return t > 1.8;
      },
    };
  }
  function jump(line = "jump", face) {
    return {
      name: "jump", clip: "jump",
      enter() { yawTarget = 0; say(line, 1500); },
      exit() { rig.position.y = 0; rig.scale.set(1, 1, 1); },
      update(dt, t) {
        const p = t / 0.95;
        let y = 0, sy = 1;
        const air = p > 0.22 && p < 0.78;
        if (p < 0.22) sy = 1 - 0.16 * Math.sin((p / 0.22) * Math.PI / 2);
        else if (air) { const q = (p - 0.22) / 0.56; y = 4.2 * q * (1 - q); sy = 1 + 0.08 * Math.sin(q * Math.PI); }
        else if (p < 1) sy = 1 - 0.12 * Math.sin(((p - 0.78) / 0.22) * Math.PI);
        rig.position.y = y;
        rig.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
        expr = face || (air ? "happy" : "normal");
        if (air) { pose.aLz = -1.8; pose.aRz = 1.8; }
        return p >= 1;
      },
    };
  }
  function spin() {
    let base = 0;
    return {
      name: "spin", clip: "jump",
      enter() { base = actor.rotation.y; say("spin", 1100); },
      exit() { actor.rotation.y = base; yawTarget = 0; rig.position.y = 0; },
      update(dt, t) {
        const p = Math.min(1, t / 0.9);
        actor.rotation.y = base + ease(p) * Math.PI * 2;
        rig.position.y = Math.sin(p * Math.PI) * 0.35;
        expr = "happy";
        pose.aLz = -1.3; pose.aRz = 1.3;
        return p >= 1;
      },
    };
  }
  function tapPhone(speech) {
    return walkTo(phoneX - 1.75, -0.25, () => ({
      name: "phone", clip: "idle",
      enter() { yawTarget = 0.95; say("phone", 2600); },
      exit() { litTile = -1; paintScreen(); },
      update(dt, t) {
        pose.aRx = -1.25 + (Math.sin(t * 13) > 0.3 ? 0.25 : 0);
        pose.aRz = 0.2; pose.hp = 0.05; pose.hy = -0.55;
        const tile = Math.floor(t * 2.2) % 6;
        if (tile !== litTile) { litTile = tile; paintScreen(); }
        expr = t > 1.6 ? "happy" : "normal";
        return t > 3;
      },
    }), speech);
  }
  function readBooks(speech) {
    return walkTo(booksX + 1.55, -0.2, () => ({
      name: "books", clip: "idle",
      enter() { yawTarget = -0.5; say("books", 2600); },
      update(dt, t) {
        pose.sit = 1; pose.hp = 0.22; pose.hy = 0.15 + Math.sin(t * 0.8) * 0.12;
        pose.aLx = -0.5; pose.aLz = -0.25;
        return t > 3.4;
      },
    }), speech);
  }
  function sleep(maxT = rand(10, 16)) {
    return {
      name: "sleep", clip: "sleep",
      enter() { yawTarget = 0; sleeping = true; say("sleep", 1500); },
      exit() { sleeping = false; upper.scale.set(1, 1, 1); },
      update(dt, t, now) {
        const breathe = Math.sin(t * 1.7);
        pose.sit = 1; pose.hp = 0.32; pose.hr = 0.16 + breathe * 0.02;
        pose.aLz = -0.25; pose.aRz = 0.25; pose.droop = 1;
        upper.scale.set(1 - breathe * 0.012, 1 + breathe * 0.022, 1 - breathe * 0.012);
        expr = t > 0.5 ? "sleep" : "normal";
        if (t > 1 && !reduceMotion) spawnZ(now);
        return t > maxT;
      },
    };
  }
  const wake = () => jump("wake", "wow");

  function nextAuto() {
    if (reduceMotion) return idle(1e9);
    if (performance.now() - lastInput > 22000 && Math.random() < 0.6) return sleep();
    const r = Math.random();
    if (r < 0.36) return walkTo(rand(bounds.x0, bounds.x1), rand(bounds.z0, bounds.z1 * 0.6));
    if (r < 0.56) return idle();
    if (r < 0.68) return tapPhone();
    if (r < 0.8) return readBooks();
    if (r < 0.87) return jump();
    if (r < 0.92) return spin();
    return sleep(rand(6, 9));
  }

  // ---------------------------------------------------------------- input
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hitBox = new THREE.Box3();
  function aim(e) {
    const r = el.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
  }
  function hitsMib() {
    hitBox.setFromObject(model || body3d).expandByScalar(0.1);
    return ray.ray.intersectsBox(hitBox);
  }
  function react() {
    lastInput = performance.now();
    if (sleeping) { setAct(wake()); return; }
    randomAct();
  }
  const hit = new THREE.Vector3();
  el.addEventListener("pointermove", (e) => {
    aim(e);
    pointerIn = true;
    if (ray.ray.intersectPlane(groundPlane, hit)) lookTX = clamp((hit.x - actor.position.x) * 0.25, -0.8, 0.8);
  }, { passive: true });
  el.addEventListener("pointerleave", () => { pointerIn = false; });
  // the viewpoint drifts with the pointer or finger, so the pillars move in depth
  let camTX = 0, camTY = 0, camX = 0, camY = 0;
  if (!reduceMotion) window.addEventListener("pointermove", (e) => {
    camTX = (e.clientX / window.innerWidth - 0.5) * 2;
    camTY = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });
  el.addEventListener("click", (e) => {
    if (e.target.closest("[data-mib-act]")) return;
    aim(e);
    lastInput = performance.now();
    if (hitsMib()) { react(); return; }
    if (sleeping) { setAct(wake()); return; }
    if (ray.ray.intersectPlane(groundPlane, hit)) {
      const x = clamp(hit.x, bounds.x0, bounds.x1), z = clamp(hit.z, bounds.z0, bounds.z1);
      setAct(walkTo(x, z, null, "walk"));
      ping({ x, z });
    }
  });
  el.addEventListener("keydown", (e) => {
    if (e.target !== el) return;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); react(); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      setAct(walkTo(actor.position.x + (e.key === "ArrowLeft" ? -1.6 : 1.6), actor.position.z));
    }
  });
  ["pointerdown", "keydown", "scroll", "touchstart"].forEach((t) =>
    window.addEventListener(t, () => { lastInput = performance.now(); }, { passive: true }));
  window.addEventListener("mib:wave", () => { lastInput = performance.now(); setAct(sleeping ? wake() : wave()); });

  const ACTS = {
    wave: () => wave(), jump: () => jump(), spin,
    sleep: () => sleep(rand(9, 13)),
    phone: () => tapPhone("walk"), books: () => readBooks("walk"),
    walk: () => walkTo(actor.position.x > 0 ? rand(bounds.x0, -0.6) : rand(0.6, bounds.x1), rand(bounds.z0, 0.5), null, "walk"),
  };
  // a random motion, never the same one twice in a row
  let lastPick = "";
  function randomAct() {
    const names = Object.keys(ACTS).filter((n) => n !== lastPick);
    lastPick = names[Math.floor(Math.random() * names.length)];
    setAct(ACTS[lastPick]());
  }
  document.querySelectorAll("[data-mib-act]").forEach((b) => b.addEventListener("click", (e) => {
    e.stopPropagation();
    lastInput = performance.now();
    const name = b.getAttribute("data-mib-act");
    if (sleeping) { setAct(wake()); return; }
    if (name === "random") randomAct();
    else if (ACTS[name]) setAct(ACTS[name]());
  }));

  // ---------------------------------------------------------------- frame
  let lastT = 0, nextBlink = 2000, blinkStart = -1;
  function draw(now) {
    const t = now / 1000;
    const dt = lastT ? Math.min(0.05, t - lastT) : 0;
    lastT = t;

    pose.sit = 0; pose.hy = 0; pose.hp = 0; pose.hr = 0; pose.aLz = -0.42; pose.aRz = 0.42;
    pose.aLx = 0; pose.aRx = 0; pose.droop = 0;
    expr = "normal";
    lookX += (lookTX - lookX) * 0.1;

    if (act) {
      actT += dt;
      if (act.update(dt, actT, now)) setAct(nextAuto());
    }
    if (!act || act.name !== "walk") walkAmt = Math.max(0, walkAmt - dt * 5);
    if (!act || act.name !== "spin") actor.rotation.y += angDiff(actor.rotation.y, yawTarget) * (dt ? 1 - Math.exp(-dt * 9) : 1);

    const k = dt ? 1 - Math.exp(-dt * 10) : 1;
    for (const n in pose) cur[n] += (pose[n] - cur[n]) * k;

    const s = Math.sin(walkPhase), w = walkAmt;
    const idleBob = reduceMotion ? 0 : Math.sin(t * 2.0) * 0.025 * (1 - w) * (1 - cur.sit);
    upper.position.y = idleBob + Math.abs(s) * 0.07 * w - 0.14 * cur.sit;
    upper.position.z = 0.04 * cur.sit;
    upper.rotation.z = s * 0.06 * w;
    upper.rotation.x = 0.06 * w;
    footL.position.y = Math.max(0, s) * 0.16 * w;
    footR.position.y = Math.max(0, -s) * 0.16 * w;
    footL.position.z = 0.02 + Math.cos(walkPhase) * 0.13 * w + 0.16 * cur.sit;
    footR.position.z = 0.02 - Math.cos(walkPhase) * 0.13 * w + 0.16 * cur.sit;
    footL.rotation.x = footR.rotation.x = -0.35 * cur.sit;

    headPivot.rotation.y = cur.hy;
    headPivot.rotation.x = cur.hp + (reduceMotion ? 0 : Math.sin(t * 1.3) * 0.015);
    headPivot.rotation.z = cur.hr + (reduceMotion ? 0 : Math.sin(t * 1.2) * 0.02) - s * 0.04 * w;
    sprout.rotation.z = (reduceMotion ? 0 : Math.sin(t * 2.6) * 0.06) - cur.hy * 0.1 - s * 0.12 * w - 0.45 * cur.droop;
    sprout.rotation.x = 0.25 * cur.droop;

    armL.rotation.z = cur.aLz - (reduceMotion ? 0 : Math.sin(t * 2.0) * 0.04);
    armR.rotation.z = cur.aRz + (reduceMotion ? 0 : Math.sin(t * 2.0 + 1) * 0.04);
    armL.rotation.x = cur.aLx + s * 0.6 * w;
    armR.rotation.x = cur.aRx - s * 0.6 * w;

    if (expr === "normal") {
      if (blinkStart < 0 && now > nextBlink && !reduceMotion) blinkStart = now;
      let open = 1;
      if (blinkStart >= 0) {
        const p = (now - blinkStart) / 170;
        open = p < 1 ? Math.abs(1 - p * 2) : 1;
        if (p >= 1) { blinkStart = -1; nextBlink = now + 2200 + Math.random() * 2800; }
      }
      paintFace("normal", Math.round(open * 5) / 5);
    } else paintFace(expr, 1);

    mibShadow.position.set(actor.position.x, 0.004, actor.position.z);
    mibShadow.scale.setScalar(1 - Math.min(0.5, rig.position.y * 0.45));

    if (mixer) mixer.update(dt);
    const follow = 1 - Math.exp(-dt * 3);
    camX += (camTX - camX) * follow; camY += (camTY - camY) * follow;
    const sway = reduceMotion ? 0 : Math.sin(t * 0.35) * 0.35;
    camera.position.set(camX * 1.5 + sway, CAM_Y - camY * 0.5, CAM_Z);
    camera.lookAt(0, LOOK_Y, 0);
    camera.updateMatrixWorld();
    lightPillars(t);
    renderer.render(scene, camera);

    if (bubbleUntil) {
      if (now > bubbleUntil) { bubble.classList.remove("on"); bubbleUntil = 0; }
      else {
        const [bx, by] = screenOf(actor.position.x, 3.3 + rig.position.y - 0.2 * cur.sit, actor.position.z);
        const half = bubble.offsetWidth / 2 + 8;
        bubble.style.transform = `translate(${clamp(bx, half, el.clientWidth - half)}px, ${Math.max(bubble.offsetHeight + 6, by)}px) translate(-50%, -100%)`;
      }
    }
  }

  // ---------------------------------------------------------------- loop
  let visible = true, raf = 0, running = false;
  function loop(now) {
    raf = 0;
    if (!visible || document.hidden) { running = false; lastT = 0; return; }
    running = true;
    draw(now);
    if (reduceMotion && act && act.name === "idle") { running = false; lastT = 0; return; }
    raf = requestAnimationFrame(loop);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(loop); }
  if ("IntersectionObserver" in window)
    new IntersectionObserver((en) => { visible = en[0].isIntersecting; if (visible) kick(); }).observe(el);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) kick(); });

  function resize() {
    const w = el.clientWidth || 600, h = el.clientHeight || 280;
    renderer.setSize(w, h, false);
    layout(w, h);
    actor.position.x = clamp(actor.position.x, bounds.x0, bounds.x1);
    if (!running) draw(performance.now());
  }
  resize();
  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(el);
  else window.addEventListener("resize", resize);

  actor.position.set(reduceMotion ? 0 : -Math.min(1.4, bounds.x1 * 0.35), 0, 0.15);
  el.classList.add("mib-ready");
  const hideHint = () => el.classList.add("mib-used");
  setTimeout(hideHint, 9000);
  el.addEventListener("pointerdown", hideHint, { once: true });
  setAct(reduceMotion ? idle(1e9) : wave("hello", 2600));
  draw(performance.now());

  // for testing: document.getElementById("mib-stage").mib.act("sleep")
  el.mib = { act: (n) => { if (ACTS[n]) setAct(ACTS[n]()); }, get state() { return act && act.name; } };
}
