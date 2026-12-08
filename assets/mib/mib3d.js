/*
 * MIB (ミブ) — 3D guide character for satoscreator.com
 * Built only from Three.js primitives (no model files, no paid assets).
 *
 * Colors can be tuned without touching this file: set data attributes
 * on the stage element, e.g.
 *   <div id="mib-stage" data-body="#F5F3EC" data-accent="#223FE0" data-visor="#12140F" data-eye="#8FF5FF">
 * When the character image is added to assets/mib/, match these colors to it.
 */
import * as THREE from "../vendor/three.module.min.js";

const stage = document.getElementById("mib-stage");
if (stage) {
  try { start(stage); }
  catch (err) { stage.classList.add("mib-no3d"); console.warn("MIB 3D disabled:", err); }
}

function start(el) {
  const probe = document.createElement("canvas");
  const gl = probe.getContext("webgl2") || probe.getContext("webgl");
  if (!gl) { el.classList.add("mib-no3d"); return; }

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const C = {
    body: el.dataset.body || "#F5F3EC",
    accent: el.dataset.accent || "#223FE0",
    visor: el.dataset.visor || "#12140F",
    eye: el.dataset.eye || "#9FF3FF",
  };

  // ---------- renderer / scene ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.setAttribute("aria-hidden", "true");
  renderer.domElement.className = "mib-canvas";
  el.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 1.55, 7.4);
  camera.lookAt(0, 1.3, 0);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9b4a0, 1.35));
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(2.5, 4, 3.5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9db1ff, 1.1);
  rim.position.set(-3, 2, -2.5);
  scene.add(rim);

  // ---------- materials ----------
  const mBody = new THREE.MeshStandardMaterial({ color: C.body, roughness: 0.45, metalness: 0.05 });
  const mAccent = new THREE.MeshStandardMaterial({ color: C.accent, roughness: 0.35, metalness: 0.15 });
  const mVisor = new THREE.MeshStandardMaterial({ color: C.visor, roughness: 0.12, metalness: 0.4 });
  const mEye = new THREE.MeshBasicMaterial({ color: C.eye });
  const mGlow = new THREE.MeshBasicMaterial({ color: C.eye });
  const mCheek = new THREE.MeshBasicMaterial({ color: 0xff9aa8, transparent: true, opacity: 0.55 });

  // ---------- character ----------
  const root = new THREE.Group();
  scene.add(root);

  const hips = new THREE.Group();          // everything above the feet bobs with this
  hips.position.y = 0.62;
  root.add(hips);

  // body
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.34, 8, 24), mBody);
  body.scale.set(1, 1, 0.9);
  body.position.y = 0.32;
  hips.add(body);

  // chest light (ring + core)
  const chest = new THREE.Group();
  chest.position.set(0, 0.36, 0.38);
  hips.add(chest);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 12, 32), mAccent);
  chest.add(ring);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 16), mGlow);
  core.scale.z = 0.5;
  chest.add(core);

  // belt
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.405, 0.035, 10, 40), mAccent);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1, 0.9, 1);
  belt.position.y = 0.06;
  hips.add(belt);

  // head
  const neck = new THREE.Group();
  neck.position.y = 0.86;
  hips.add(neck);
  const head = new THREE.Group();
  head.position.y = 0.36;
  neck.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.56, 36, 28), mBody);
  skull.scale.set(1.12, 0.92, 1);
  head.add(skull);

  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.5, 36, 24), mVisor);
  visor.scale.set(0.98, 0.62, 0.62);
  visor.position.set(0, -0.02, 0.24);
  head.add(visor);

  const eyes = [];
  for (const x of [-0.17, 0.17]) {
    const eye = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.07, 6, 12), mEye);
    eye.position.set(x, 0.0, 0.535);
    eye.rotation.x = -0.08;
    head.add(eye);
    eyes.push(eye);
    const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.055, 20), mCheek);
    cheek.position.set(x * 1.75, -0.14, 0.47);
    cheek.lookAt(new THREE.Vector3(x * 6, -0.6, 3));
    head.add(cheek);
  }

  // ear discs
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 28), mAccent);
    ear.rotation.z = Math.PI / 2;
    ear.position.set(s * 0.62, 0.0, 0);
    head.add(ear);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.12, 24), mBody);
    cap.rotation.z = Math.PI / 2;
    cap.position.set(s * 0.65, 0.0, 0);
    head.add(cap);
  }

  // antenna
  const antenna = new THREE.Group();
  antenna.position.set(0, 0.5, 0);
  head.add(antenna);
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.26, 10), mAccent);
  stalk.position.y = 0.13;
  antenna.add(stalk);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 16), mGlow);
  bulb.position.y = 0.29;
  antenna.add(bulb);

  // arms (pivot at shoulder)
  function makeArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.47, 0.5, 0);
    hips.add(shoulder);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.26, 6, 14), mBody);
    upper.position.y = -0.2;
    shoulder.add(upper);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.105, 18, 14), mAccent);
    hand.position.y = -0.42;
    shoulder.add(hand);
    shoulder.rotation.z = side * 0.32;
    return shoulder;
  }
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // legs + feet (stay on the ground)
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.22, 6, 12), mBody);
    leg.position.set(s * 0.17, 0.3, 0);
    root.add(leg);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), mAccent);
    foot.scale.set(1, 0.55, 1.3);
    foot.position.set(s * 0.17, 0.08, 0.05);
    root.add(foot);
  }

  // soft ground shadow
  const sc = document.createElement("canvas");
  sc.width = sc.height = 128;
  const sx = sc.getContext("2d");
  const grad = sx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, "rgba(18,20,15,0.32)");
  grad.addColorStop(1, "rgba(18,20,15,0)");
  sx.fillStyle = grad;
  sx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 1.7),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.002;
  scene.add(shadow);

  root.rotation.y = 0;

  // ---------- sizing ----------
  function resize() {
    const w = el.clientWidth || 300;
    const h = el.clientHeight || 360;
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
    const cx = r.left + r.width / 2, cy = r.top + r.height * 0.3;
    tx = Math.max(-1, Math.min(1, (e.clientX - cx) / (window.innerWidth / 2)));
    ty = Math.max(-1, Math.min(1, (e.clientY - cy) / (window.innerHeight / 2)));
    if (reduceMotion) draw(performance.now());
  }, { passive: true });

  let waveUntil = 0;
  function wave() { waveUntil = performance.now() + 1600; }
  el.addEventListener("click", wave);
  el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); wave(); } });
  window.addEventListener("mib:wave", wave);

  // ---------- animation ----------
  let nextBlink = 1800, blinkStart = -1;
  function draw(now) {
    const t = now / 1000;
    lookX += (tx - lookX) * 0.08;
    lookY += (ty - lookY) * 0.08;

    const bob = reduceMotion ? 0 : Math.sin(t * 2.1) * 0.035;
    hips.position.y = 0.62 + bob;
    shadow.scale.setScalar(1 - bob * 1.5);

    head.rotation.y = lookX * 0.55;
    head.rotation.x = lookY * 0.28;
    neck.rotation.z = reduceMotion ? 0 : Math.sin(t * 1.3) * 0.04;
    root.rotation.y = lookX * 0.25;

    antenna.rotation.z = reduceMotion ? 0 : Math.sin(t * 3.2) * 0.12 - lookX * 0.15;
    const pulse = 0.75 + 0.25 * Math.sin(t * 3);
    core.scale.set(pulse, pulse, 0.5 * pulse);

    // arms: idle sway, right arm waves when asked
    armL.rotation.z = -0.32 - (reduceMotion ? 0 : Math.sin(t * 2.1) * 0.06);
    if (now < waveUntil) {
      armR.rotation.z = 2.5 + Math.sin(now / 90) * 0.35;
    } else {
      armR.rotation.z += ((0.32 + (reduceMotion ? 0 : Math.sin(t * 2.1 + 1) * 0.06)) - armR.rotation.z) * 0.15;
    }

    // blink
    if (blinkStart < 0 && now > nextBlink) blinkStart = now;
    let open = 1;
    if (blinkStart >= 0) {
      const p = (now - blinkStart) / 160;
      open = p < 1 ? Math.abs(1 - p * 2) : 1;
      if (p >= 1) { blinkStart = -1; nextBlink = now + 2200 + Math.random() * 2600; }
    }
    for (const e of eyes) e.scale.y = Math.max(0.12, open);

    renderer.render(scene, camera);
  }

  let visible = true, raf = 0;
  function loop(now) { raf = 0; if (!visible || document.hidden) return; draw(now); raf = requestAnimationFrame(loop); }
  function kick() { if (!raf && !reduceMotion) raf = requestAnimationFrame(loop); }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver((en) => { visible = en[0].isIntersecting; if (visible) kick(); }).observe(el);
  }
  document.addEventListener("visibilitychange", kick);

  el.classList.add("mib-ready");
  draw(performance.now());
  if (!reduceMotion) { waveUntil = performance.now() + 1800; kick(); }
}
