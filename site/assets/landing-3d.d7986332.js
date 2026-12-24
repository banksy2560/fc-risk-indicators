import * as THREE from './three.module.min.71dcc669.js';
import { RoomEnvironment } from './RoomEnvironment.85002c4d.js';
import { RoundedBoxGeometry } from './RoundedBoxGeometry.e4d979a8.js';

/* one canvas, three places to show it: it moves to whichever slot is on screen */
const slots = [...document.querySelectorAll('[data-scene]')];
let wrap = slots[0];
const canvas = wrap && wrap.querySelector('canvas');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 720px)').matches;
let renderer = null;
/* Probe on a spare canvas. three.js logs a console error if WebGLRenderer itself fails,
   and the site check treats console errors as failures. The hero canvas stays unused so
   the static drawing can remain. */
const webgl = (() => {
  try {
    const probe = document.createElement('canvas');
    return !!(probe.getContext('webgl2') || probe.getContext('webgl'));
  } catch (e) { return false; }
})();
try { if (canvas && webgl) renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { /* no WebGL: the drawing stays */ }

if (renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0.5, 7);
  camera.lookAt(0, 0, 0);
  const key = new THREE.DirectionalLight('#ffffff', 2);
  key.position.set(3, 4, 5);
  scene.add(key);

  const css = getComputedStyle(document.documentElement);
  const token = (name) => new THREE.Color(css.getPropertyValue(name).trim());

  /* rig follows the pointer, tilt sets the resting angle, model turns slowly
     around its long axis so red stays on the left and indigo on the right */
  const rig = new THREE.Group(), tilt = new THREE.Group(), model = new THREE.Group();
  tilt.rotation.set(0, -0.3, 0.14);
  scene.add(rig);
  rig.add(tilt);
  tilt.add(model);

  const core = new THREE.Mesh(
    new RoundedBoxGeometry(1, 1, 1, 6, 0.22),
    new THREE.MeshPhysicalMaterial({ color: token('--ink'), roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.1 })
  );
  model.add(core);

  /* the same spheres play two parts: the linked indicators and controls of one
     typology, or every typology in the catalogue beside the domains list */
  const steps = [...document.querySelectorAll('.steps li')];
  const rows = [...document.querySelectorAll('.rows li')];
  const band = rows.flatMap((row, i) => Array(+row.dataset.n).fill(i));
  const FLAGS = 13, CONTROLS = 19, LINKS = FLAGS + CONTROLS, TOTAL = Math.max(LINKS, band.length);
  const ball = small ? new THREE.SphereGeometry(1, 20, 16) : new THREE.SphereGeometry(1, 32, 24);
  const balls = new THREE.InstancedMesh(ball, new THREE.MeshStandardMaterial({ roughness: 0.32 }), TOTAL);
  const rods = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 10), new THREE.MeshStandardMaterial({ roughness: 0.5 }), TOTAL);
  const flag = token('--flag'), control = token('--indigo'), ink = token('--ink'), pale = new THREE.Color('#8898aa');
  const nodes = [];
  for (let i = 0; i < TOTAL; i++) {
    const paint = i < FLAGS ? flag : control;
    balls.setColorAt(i, paint);
    rods.setColorAt(i, paint);
    nodes.push({ pos: new THREE.Vector3(), goal: new THREE.Vector3(), size: 0, goalSize: 0, rod: 0, goalRod: 0, color: paint.clone(), paint });
  }
  balls.frustumCulled = rods.frustumCulled = false;
  model.add(rods, balls);

  /* one typology: red on the left, indigo on the right, only the first few lit while scrolling */
  const web = (flags, controls, litFlags = flags, litControls = controls) => nodes.forEach((n, i) => {
    const left = i < FLAGS, k = left ? i : i - FLAGS, count = left ? flags : controls;
    if (i >= LINKS || k >= Math.min(count, left ? litFlags : litControls)) {
      n.goal.set(0, 0, 0);
      n.goalSize = n.goalRod = 0;
      return;
    }
    const x = 0.16 + 0.84 * (k + 0.5) / count, r = Math.sqrt(1 - x * x), a = k * 2.39996;
    n.goal.set(left ? -x : x, r * Math.cos(a), r * Math.sin(a)).multiplyScalar(1.2 + 0.36 * ((k * 0.618) % 1));
    n.goalSize = 0.1 + 0.075 * ((k * 0.382) % 1);
    n.goalRod = 0.014;
    n.paint = left ? flag : control;
  });

  /* the whole catalogue: a globe where each domain is one slice, the active slice lifted out */
  const globe = (active) => nodes.forEach((n, i) => {
    const on = band[i] === active;
    const x = (2 * i + 1) / TOTAL - 1, r = Math.sqrt(1 - x * x), a = i * 2.39996;
    n.goal.set(x, r * Math.cos(a), r * Math.sin(a)).multiplyScalar(on ? 1.56 : 1.24);
    n.goalSize = on ? 0.115 : 0.07;
    n.goalRod = on ? 0.012 : 0;
    n.paint = on ? ink : pale;
  });

  const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), mid = new THREE.Vector3(), size = new THREE.Vector3();
  const turn = new THREE.Quaternion(), matrix = new THREE.Matrix4();
  const place = (dt) => {                                   /* dt null: jump straight to the goal */
    nodes.forEach((n, i) => {
      const f = dt === null ? 1 : 1 - Math.exp(-(1.8 + (i % 6) * 0.45) * dt);
      n.pos.lerp(n.goal, f);
      n.size += (n.goalSize - n.size) * f;
      n.rod += (n.goalRod - n.rod) * f;
      n.color.lerp(n.paint, f);
      balls.setColorAt(i, n.color);
      rods.setColorAt(i, n.color);
      const len = n.pos.length();
      balls.setMatrixAt(i, matrix.compose(n.pos, turn.identity(), size.setScalar(n.size)));
      turn.setFromUnitVectors(up, len > 0.001 ? dir.copy(n.pos).divideScalar(len) : up);
      rods.setMatrixAt(i, matrix.compose(mid.copy(n.pos).multiplyScalar(0.5), turn, size.set(n.rod, len, n.rod)));
    });
    balls.instanceMatrix.needsUpdate = rods.instanceMatrix.needsUpdate = true;
    balls.instanceColor.needsUpdate = rods.instanceColor.needsUpdate = true;
  };

  const pressed = document.querySelector('#tabs [aria-pressed="true"]');
  const pick = pressed ? { i: +pressed.dataset.i, c: +pressed.dataset.c } : { i: FLAGS, c: CONTROLS };
  web(pick.i, pick.c);
  if (reduce) place(null);

  const fit = () => {
    const w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = Math.max(7, 6.6 / (w / h));
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  };
  const sizes = new ResizeObserver(fit);
  slots.forEach((s) => sizes.observe(s));
  fit();

  document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => {
    pick.i = +b.dataset.i;
    pick.c = +b.dataset.c;
    if (reduce) { web(pick.i, pick.c); place(null); renderer.render(scene, camera); }
  }));

  const pointer = { x: 0, y: 0 };
  addEventListener('pointermove', (e) => {
    pointer.x = (e.clientX / innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / innerHeight) * 2 + 1;
  }, { passive: true });

  const pause = document.querySelector('#pause');
  const { damp, clamp } = THREE.MathUtils;
  const mark = (list, now) => list.forEach((el, i) => el.classList.toggle('now', i === now));
  let yaw = 0, coreSize = 1, hover = -1;

  /* turn the scroll position into a pose for whichever slot the model is in */
  const follow = () => {
    const line = innerHeight * 0.55, slot = wrap.dataset.scene;
    const past = (el) => { const b = el.getBoundingClientRect(); return (line - b.top) / b.height; };
    if (slot === 'how' && steps.length === 3) {
      const p = steps.map(past);
      const now = Math.max(0, p.filter((v) => v > 0).length - 1);
      mark(steps, now);
      web(pick.i, pick.c, Math.ceil(clamp(p[1] / 0.6, 0, 1) * pick.i), Math.ceil(clamp(p[2] / 0.6, 0, 1) * pick.c));
      coreSize = now ? 1 : 1.7;
      yaw = [0, 0.8, -0.3][now];
    } else if (slot === 'domains' && rows.length) {
      const now = hover >= 0 ? hover : Math.max(0, rows.filter((r) => past(r) > 0).length - 1);
      mark(rows, now);
      globe(now);
      coreSize = 0.55;
      yaw = 0.3 - ((band.indexOf(now) + band.lastIndexOf(now) + 1) / TOTAL - 1) * 0.9;
    } else {
      web(pick.i, pick.c);
      coreSize = 1;
      yaw = clamp(scrollY / innerHeight, 0, 1) * 1.2;
    }
  };

  /* drag to spin: carries on a little after release, then settles back */
  const drag = { on: false, x: 0, y: 0, moveX: 0, moveY: 0, flingX: 0, flingY: 0 };
  const lean = { x: 0, y: 0 };
  const FULL = Math.PI * 2;
  let spin = 0, settle = 0, grow = 1, last = 0;

  const tick = (time) => {
    const dt = clamp((time - last) / 1000, 0.001, 0.1);
    last = time;
    follow();
    if (drag.on) {
      drag.flingX = damp(drag.flingX, drag.moveX / dt, 18, dt);
      drag.flingY = damp(drag.flingY, drag.moveY / dt, 18, dt);
      spin += drag.moveX;
      model.rotation.x += drag.moveY;
      drag.moveX = drag.moveY = settle = 0;
    } else {
      drag.flingX = damp(drag.flingX, 0, 2.5, dt);
      drag.flingY = damp(drag.flingY, 0, 2.5, dt);
      spin += drag.flingX * dt;
      model.rotation.x += drag.flingY * dt;
      settle = damp(settle, 1.8, 0.8, dt);
      spin = damp(spin, Math.round(spin / FULL) * FULL, settle, dt);
    }
    lean.y = damp(lean.y, pointer.x * 0.4 + yaw, 4, dt);
    lean.x = damp(lean.x, -pointer.y * 0.25, 4, dt);
    rig.rotation.set(lean.x, lean.y + spin, 0);
    grow = damp(grow, 1, 3.5, dt);
    rig.scale.setScalar(grow);
    core.scale.setScalar(damp(core.scale.x, coreSize, 4, dt));
    if (!pause || pause.getAttribute('aria-pressed') !== 'true') model.rotation.x += dt * 0.14;
    place(dt);
    renderer.render(scene, camera);
    wrap.classList.add('is-live');
  };

  /* move the one canvas into another slot; the slot it leaves shows its drawing again */
  const hop = (next) => {
    wrap.classList.remove('is-live', 'is-held');
    drag.on = false;
    wrap = next;
    wrap.appendChild(canvas);
    canvas.setAttribute('aria-label', wrap.dataset.label);
    grow = 0.5;
    fit();
  };

  if (reduce) { renderer.render(scene, camera); wrap.classList.add('is-live'); }
  else {
    document.documentElement.classList.add('has-3d');
    rows.forEach((row, i) => {
      row.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hover = i; });
      row.addEventListener('pointerleave', () => { if (hover === i) hover = -1; });
    });

    /* The supplied file ended here. The rest restores drag, slot hopping and the frame loop
       from the variables and comments already declared above. */
    const onDown = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      drag.on = true;
      drag.x = e.clientX;
      drag.y = e.clientY;
      drag.moveX = drag.moveY = 0;
      wrap.classList.add('is-held');
      try { wrap.setPointerCapture(e.pointerId); } catch (err) {}
    };
    const onMove = (e) => {
      if (!drag.on) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX;
      drag.y = e.clientY;
      drag.moveX = dx * 0.008;
      drag.moveY = dy * 0.008;
    };
    const onUp = () => {
      if (!drag.on) return;
      drag.on = false;
      wrap.classList.remove('is-held');
    };
    slots.forEach((slot) => {
      slot.addEventListener('pointerdown', onDown);
      slot.addEventListener('pointermove', onMove);
      slot.addEventListener('pointerup', onUp);
      slot.addEventListener('pointercancel', onUp);
    });

    const seen = new Map();
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => seen.set(entry.target, entry.intersectionRatio));
      let best = wrap, score = seen.get(wrap) || 0;
      slots.forEach((slot) => {
        const ratio = seen.get(slot) || 0;
        if (ratio > score + 0.05) { best = slot; score = ratio; }
      });
      if (best !== wrap && score > 0.2) hop(best);
    }, { threshold: [0, 0.2, 0.4, 0.6, 0.8, 1] });
    slots.forEach((slot) => spy.observe(slot));

    const loop = (time) => {
      tick(time);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}
