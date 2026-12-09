/*
 * MIB (ミブ) — 3D guide character for satoscreator.com
 * Modeled from the official MIB art (assets/mib/mib.png) using only Three.js
 * primitives: no model files, no paid assets.
 *
 * Proportions are measured from the art (1 unit = head half-width).
 * Colors can be tuned on the stage element:
 *   data-body="#C2ED75" data-visor="#2E2D2D" data-eye="#F9F0E3" data-feet="#2E2D2D"
 *
 * Real 3D file: put it in assets/mib/ and set data-model on the stage, e.g.
 *   data-model="assets/mib/mib.glb"
 * It is loaded with GLTFLoader (.glb / .gltf), scaled to the same height, and
 * its first animation clip (or one named "idle") plays. If loading fails the
 * primitive model below stays on screen.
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
  };

  // ---------- renderer / scene ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.setAttribute("aria-hidden", "true");
  renderer.domElement.className = "mib-canvas";
  el.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  camera.position.set(0, 1.6, 7.6);
  camera.lookAt(0, 1.45, 0);

  // soft, bright light so the pastel green stays flat like the art
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8e6c0, 2.1));
  const key = new THREE.DirectionalLight(0xffffff, 1.05);
  key.position.set(-2.5, 5, 4);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.35);
  fill.position.set(3, 1, 3);
  scene.add(fill);

  const mGreen = new THREE.MeshStandardMaterial({ color: C.body, roughness: 0.85, metalness: 0 });
  const mFeet = new THREE.MeshStandardMaterial({ color: C.feet, roughness: 0.7, metalness: 0 });

  function lathe(profile, segments = 96, phiStart = 0) {
    const curve = new THREE.CatmullRomCurve3(profile.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, "centripetal");
    const pts = curve.getSpacedPoints(160).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
    pts[0].x = 0; pts[pts.length - 1].x = 0;
    return { geo: new THREE.LatheGeometry(pts, segments, phiStart), pts };
  }

  // ---------- layout (world units, ground = 0) ----------
  const FEET_TOP = 0.2, BODY_BOTTOM = 0.1, HEAD_BOTTOM = 0.84;

  const root = new THREE.Group();
  scene.add(root);
  const upper = new THREE.Group();   // body + arms + head: bobs gently
  root.add(upper);

  // ---------- feet: two dark rounded blocks ----------
  const foot = lathe([[0, 0], [0.15, 0], [0.18, 0.03], [0.18, 0.12], [0.14, 0.2], [0.06, 0.24], [0, 0.245]], 48).geo;
  for (const x of [-0.21, 0.21]) {
    const f = new THREE.Mesh(foot, mFeet);
    f.scale.set(1.0, 1, 1.15);
    f.position.set(x, 0, 0.02);
    root.add(f);
  }

  // ---------- body: small rounded bell ----------
  const body = new THREE.Mesh(lathe([[0, 0], [0.26, 0.01], [0.38, 0.08], [0.415, 0.22], [0.4, 0.4], [0.35, 0.58], [0.3, 0.72], [0, 0.8]], 64).geo, mGreen);
  body.scale.set(0.9, 0.95, 0.82);
  body.position.y = BODY_BOTTOM;
  upper.add(body);

  // stubby arms, hanging down and outward
  function arm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.28, BODY_BOTTOM + 0.6, 0);
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), mGreen);
    m.scale.set(0.1, 0.25, 0.1);
    m.position.y = -0.2;
    pivot.add(m);
    pivot.rotation.z = side * 0.42;
    upper.add(pivot);
    return pivot;
  }
  const armL = arm(-1), armR = arm(1);

  // ---------- head: onigiri / drop shape ----------
  const headProfile = [
    [0, 0], [0.55, 0], [0.8, 0.03], [0.93, 0.12], [0.99, 0.28], [1.0, 0.45], [0.98, 0.62],
    [0.93, 0.78], [0.84, 0.95], [0.72, 1.12], [0.57, 1.28], [0.4, 1.42], [0.22, 1.52], [0, 1.56],
  ];
  // phiStart = PI puts the front (+z) at u = 0.5 of the texture
  const H = lathe(headProfile, 128, Math.PI);
  const headPts = H.pts;

  // arc-length lookup so the face can be drawn in "front view" coordinates
  const arc = [0];
  for (let i = 1; i < headPts.length; i++) arc.push(arc[i - 1] + headPts[i].distanceTo(headPts[i - 1]));
  const arcLen = arc[arc.length - 1];
  function at(y) { // returns {r, v} on the front-facing side of the profile for height y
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
  const DEPTH = 0.88; // head is a little flatter front-to-back
  function toTex(x, y) {
    const { r, v } = at(y);
    const s = Math.max(-0.999, Math.min(0.999, x / (r || 1e-3)));
    const u = 0.5 + Math.asin(s) / (2 * Math.PI);
    return [u * TEX_W, (1 - v) * TEX_H];
  }
  function fillShape(outline) {
    g.beginPath();
    outline.forEach(([x, y], i) => { const [px, py] = toTex(x, y); i ? g.lineTo(px, py) : g.moveTo(px, py); });
    g.closePath();
    g.fill();
  }
  function stadium(cx, cy, w, h, n = 48) {
    const r = Math.min(w, h) / 2, out = [];
    const hx = w / 2 - r, hy = h / 2 - r;
    const corners = [[hx, hy, 0], [-hx, hy, Math.PI / 2], [-hx, -hy, Math.PI], [hx, -hy, 1.5 * Math.PI]];
    for (const [ox, oy, a0] of corners)
      for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * (Math.PI / 2); out.push([cx + ox + r * Math.cos(a), cy + oy + r * Math.sin(a)]); }
    return out;
  }

  // face, measured from the art (head bottom = 0)
  const FACE = {
    visor: { cx: 0.0, cy: 0.6, w: 1.66, h: 0.6 },
    eyeL: { cx: -0.36, cy: 0.61, w: 0.2, h: 0.2 },  // round dot
    eyeR: { cx: 0.4, cy: 0.61, w: 0.13, h: 0.34 },   // tall pill
  };
  function paintFace(open = 1) {
    // two-tone green like the art: a lighter cap above a soft diagonal edge
    g.fillStyle = C.body;
    g.fillRect(0, 0, TEX_W, TEX_H);
    g.fillStyle = C.bodyLight;
    fillShape([[-1.2, 1.6], [1.2, 1.6], [1.2, 1.25], [0.4, 1.1], [-0.4, 1.0], [-1.2, 0.95]]);
    g.fillStyle = C.visor;
    const V = FACE.visor;
    fillShape(stadium(V.cx, V.cy, V.w, V.h));
    g.fillStyle = C.eye;
    for (const e of [FACE.eyeL, FACE.eyeR]) {
      const h = Math.max(0.03, e.h * open), w = open < 0.35 ? Math.max(e.w, 0.16) : e.w;
      fillShape(stadium(e.cx, e.cy, w, h, 24));
    }
    headTex.needsUpdate = true;
  }
  const headTex = new THREE.CanvasTexture(tex);
  headTex.colorSpace = THREE.SRGBColorSpace;
  headTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  paintFace(1);

  const headPivot = new THREE.Group();
  headPivot.position.y = HEAD_BOTTOM;
  upper.add(headPivot);
  const head = new THREE.Mesh(H.geo, new THREE.MeshStandardMaterial({ map: headTex, roughness: 0.85, metalness: 0 }));
  head.scale.z = DEPTH;
  headPivot.scale.setScalar(1.1);
  headPivot.add(head);

  // ---------- sprout: rises from the crown and curls to the right ----------
  const sprout = new THREE.Group();
  sprout.position.set(0.04, 1.47, 0);
  headPivot.add(sprout);
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, -0.06, 0),
    new THREE.Vector3(0.05, 0.16, 0),
    new THREE.Vector3(0.14, 0.33, 0),
    new THREE.Vector3(0.3, 0.44, 0),
    new THREE.Vector3(0.48, 0.45, 0),
    new THREE.Vector3(0.62, 0.36, 0),
    new THREE.Vector3(0.67, 0.22, 0),
  ]);
  sprout.add(new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 64, 0.118, 28, false), mGreen));
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.118, 28, 18), mGreen);
  tip.position.copy(stemCurve.getPoint(1));
  sprout.add(tip);
  // flare where the stem meets the head
  const flare = new THREE.Mesh(lathe([[0, 0], [0.34, 0], [0.22, 0.06], [0.15, 0.13], [0.125, 0.22], [0, 0.24]], 48).geo, mGreen);
  flare.position.y = -0.1;
  sprout.add(flare);

  // ---------- soft ground shadow ----------
  const sc = document.createElement("canvas");
  sc.width = sc.height = 128;
  const sx = sc.getContext("2d");
  const grad = sx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, "rgba(18,20,15,0.30)");
  grad.addColorStop(1, "rgba(18,20,15,0)");
  sx.fillStyle = grad; sx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.002;
  scene.add(shadow);

  // ---------- optional: real model file (.glb / .gltf) ----------
  let model = null, mixer = null;
  const modelRig = new THREE.Group();
  root.add(modelRig);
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
        root.children.forEach((ch) => { if (ch !== modelRig) ch.visible = false; });
        modelRig.add(m);
        if (gltf.animations && gltf.animations.length) {
          mixer = new THREE.AnimationMixer(m);
          const clip = gltf.animations.find((a) => /idle/i.test(a.name)) || gltf.animations[0];
          mixer.clipAction(clip).play();
        }
        model = m;
        el.classList.add("mib-model");
        draw(performance.now()); kick();
      }, undefined, (err) => console.warn("MIB model not loaded, keeping the built-in one:", err));
    }).catch((err) => console.warn("GLTFLoader unavailable:", err));
  }

  // ---------- sizing ----------
  function resize() {
    const w = el.clientWidth || 300, h = el.clientHeight || 360;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(el);
  else window.addEventListener("resize", resize);

  // ---------- interaction ----------
  let lookX = 0, lookY = 0, tx = 0, ty = 0;
  window.addEventListener("pointermove", (e) => {
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height * 0.4;
    tx = Math.max(-1, Math.min(1, (e.clientX - cx) / (window.innerWidth / 2)));
    ty = Math.max(-1, Math.min(1, (e.clientY - cy) / (window.innerHeight / 2)));
    if (reduceMotion) draw(performance.now());
  }, { passive: true });

  let waveUntil = 0;
  function wave() { waveUntil = performance.now() + 1600; kick(); }
  el.addEventListener("click", wave);
  el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); wave(); } });
  window.addEventListener("mib:wave", wave);

  // ---------- animation ----------
  let nextBlink = 2200, blinkStart = -1, lastOpen = 1, lastT = 0;
  function draw(now) {
    const t = now / 1000;
    const dt = lastT ? Math.min(0.1, t - lastT) : 0;
    lastT = t;
    lookX += (tx - lookX) * 0.08;
    lookY += (ty - lookY) * 0.08;

    const bob = reduceMotion ? 0 : Math.sin(t * 2.0) * 0.025;
    upper.position.y = bob;
    shadow.scale.setScalar(1 - bob * 1.5);

    headPivot.rotation.y = lookX * 0.5;
    headPivot.rotation.x = lookY * 0.12;
    headPivot.rotation.z = reduceMotion ? 0 : Math.sin(t * 1.2) * 0.025;
    root.rotation.y = lookX * 0.2;

    if (model) {               // real model: gentle bob + turn + its own clip
      modelRig.position.y = bob;
      modelRig.rotation.x = lookY * 0.06;
      if (mixer) mixer.update(dt);
      renderer.render(scene, camera);
      return;
    }

    sprout.rotation.z = reduceMotion ? 0 : Math.sin(t * 2.6) * 0.06 - lookX * 0.08;

    armL.rotation.z = -0.42 - (reduceMotion ? 0 : Math.sin(t * 2.0) * 0.05);
    if (now < waveUntil) armR.rotation.z = 2.3 + Math.sin(now / 95) * 0.35;
    else armR.rotation.z += ((0.42 + (reduceMotion ? 0 : Math.sin(t * 2.0 + 1) * 0.05)) - armR.rotation.z) * 0.15;

    // blink (repaint the face only while blinking)
    if (blinkStart < 0 && now > nextBlink && !reduceMotion) blinkStart = now;
    let open = 1;
    if (blinkStart >= 0) {
      const p = (now - blinkStart) / 170;
      open = p < 1 ? Math.abs(1 - p * 2) : 1;
      if (p >= 1) { blinkStart = -1; nextBlink = now + 2400 + Math.random() * 2800; }
    }
    const q = Math.round(open * 6) / 6;
    if (q !== lastOpen) { paintFace(q); lastOpen = q; }

    renderer.render(scene, camera);
  }

  let visible = true, raf = 0;
  function loop(now) { raf = 0; if (!visible || document.hidden) return; draw(now); raf = requestAnimationFrame(loop); }
  function kick() { if (!raf && !reduceMotion) raf = requestAnimationFrame(loop); }
  if ("IntersectionObserver" in window)
    new IntersectionObserver((en) => { visible = en[0].isIntersecting; if (visible) kick(); }).observe(el);
  document.addEventListener("visibilitychange", kick);

  el.classList.add("mib-ready");
  draw(performance.now());
  if (!reduceMotion) { waveUntil = performance.now() + 1800; kick(); }
  else { draw(performance.now()); }
}
