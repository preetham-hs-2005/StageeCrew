import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const roles = ["mastermind", "workhorse", "reviewer"];
const colors = [0xffa74c, 0x77d9b5, 0xc3a0ff];

function buildStage(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const metal = new THREE.MeshStandardMaterial({
    color: 0x92999a,
    metalness: 0.85,
    roughness: 0.35,
  });
  const black = new THREE.MeshStandardMaterial({
    color: 0x222622,
    metalness: 0.55,
    roughness: 0.5,
  });
  const panel = new THREE.MeshStandardMaterial({
    color: 0x393b34,
    roughness: 0.7,
  });
  function box(x, y, z, w, h, d, mat = black) {
    const obj = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    obj.position.set(x, y, z);
    group.add(obj);
    return obj;
  }
  function strut(a, b, r = 0.034, mat = metal) {
    const start = new THREE.Vector3(...a),
      end = new THREE.Vector3(...b);
    const axis = end.clone().sub(start);
    const obj = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, axis.length(), 6),
      mat,
    );
    obj.position.copy(start).addScaledVector(axis, 0.5);
    obj.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      axis.normalize(),
    );
    group.add(obj);
  }
  function tower(x, z) {
    for (const dx of [-0.16, 0.16])
      for (const dz of [-0.16, 0.16])
        strut([x + dx, 0.5, z + dz], [x + dx, 4.65, z + dz]);
    for (let i = 0; i < 7; i++) {
      const y = 0.5 + i * 0.59;
      for (const dz of [-0.16, 0.16]) {
        strut([x - 0.16, y, z + dz], [x + 0.16, y + 0.59, z + dz], 0.021);
        strut([x + 0.16, y, z + dz], [x - 0.16, y + 0.59, z + dz], 0.021);
      }
      strut([x + 0.16, y, z - 0.16], [x + 0.16, y + 0.59, z + 0.16], 0.022);
    }
  }
  function gantry(z) {
    for (const dy of [0, 0.31])
      for (const dz of [-0.15, 0.15])
        strut([-4.1, 4.4 + dy, z + dz], [4.1, 4.4 + dy, z + dz]);
    for (let i = 0; i < 16; i++) {
      const x = -4.1 + i * 0.5125;
      strut([x, 4.4, z + 0.15], [x + 0.5125, 4.71, z + 0.15], 0.024);
      strut([x, 4.71, z + 0.15], [x + 0.5125, 4.4, z + 0.15], 0.024);
    }
  }

  box(0, 0.2, 0, 8.8, 0.38, 4.5);
  const warm = new THREE.MeshStandardMaterial({
    color: 0xf66b35,
    emissive: 0xff6938,
    emissiveIntensity: 0.9,
  });
  box(0, 0.35, 2.24, 8.75, 0.055, 0.04, warm);
  for (let i = 0; i < 9; i++)
    for (let j = 0; j < 4; j++)
      box(-3.9 + i * 0.978, 0.405, -1.68 + j * 1.12, 0.96, 0.035, 1.1, panel);
  for (let i = 0; i < 3; i++)
    box(
      1.9,
      0.065 + i * 0.055,
      3 - i * 0.23,
      1.75,
      0.12 + i * 0.11,
      0.28,
      panel,
    );
  for (const z of [-1.85, 1.7]) {
    for (const x of [-4.05, 4.05]) tower(x, z);
    gantry(z);
  }
  for (const x of [-4.05, 4.05])
    for (const dx of [-0.15, 0.15])
      strut([x + dx, 4.55, -1.85], [x + dx, 4.55, 1.7], 0.042);
  // A pixel-built LED wall, with a warm sweep and scan lines like a concert LED screen.
  const led = document.createElement("canvas");
  led.width = 600;
  led.height = 220;
  const ctx = led.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#130b0a";
    ctx.fillRect(0, 0, 600, 220);
    for (let x = 0; x < 600; x += 5)
      for (let y = 0; y < 220; y += 5) {
        const band =
          0.5 +
          0.5 * Math.cos(x * 0.023 + y * 0.016 + 1.7 * Math.sin(y * 0.018));
        ctx.fillStyle = `rgb(${Math.floor(70 + 182 * band)},${Math.floor(18 + 90 * band ** 2)},${Math.floor(10 + 20 * band)})`;
        ctx.fillRect(x, y, 4, 4);
      }
  }
  const tex = new THREE.CanvasTexture(led);
  tex.colorSpace = THREE.SRGBColorSpace;
  box(0, 2.47, -1.83, 6.45, 2.86, 0.18);
  box(
    0,
    2.47,
    -1.72,
    6.28,
    2.69,
    0.025,
    new THREE.MeshBasicMaterial({ map: tex }),
  );
  for (const x of [-3.6, 3.6]) {
    for (let j = 0; j < 4; j++) {
      box(x, 3.95 - j * 0.3, 0.85, 0.54, 0.26, 0.42);
      box(x, 3.95 - j * 0.3, 1.07, 0.47, 0.175, 0.025, panel);
    }
    box(x, 0.78, 1.52, 0.72, 0.7, 0.52);
  }
  const lamps = [],
    figures = [];
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 2.22,
      color = colors[i];
    const bulb = new THREE.MeshBasicMaterial({ color });
    box(x, 4.22, 1.36, 0.28, 0.28, 0.36);
    box(x, 4.07, 1.36, 0.21, 0.035, 0.25, bulb);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.085,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(0.73, 3.72, 32, 1, true),
      mat,
    );
    beam.position.set(x, 2.27, 0.96);
    beam.rotation.x = 0.16;
    group.add(beam);
    lamps.push(beam);
    const pod = box(x, 0.54, 0.82, 0.75, 0.22, 0.7);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.33, 0.035, 8, 36),
      bulb,
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, 0.675, 0.82);
    group.add(ring);
    const member = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.23, 0),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.3,
        metalness: 0.55,
        roughness: 0.25,
      }),
    );
    member.position.set(x, 0.99, 0.82);
    member.userData.role = roles[i];
    group.add(member);
    pod.userData.role = roles[i];
    figures.push(member);
  }
  // The truss has hundreds of struts. Draw its static geometry in material batches.
  const staticMeshes = group.children.filter(
    (mesh) => !mesh.userData.role && !lamps.includes(mesh),
  );
  const batches = new Map();
  for (const mesh of staticMeshes) {
    mesh.updateMatrix();
    mesh.geometry.applyMatrix4(mesh.matrix);
    if (!batches.has(mesh.material)) batches.set(mesh.material, []);
    batches.get(mesh.material).push(mesh.geometry);
    group.remove(mesh);
  }
  for (const [material, geometries] of batches) {
    const merged = mergeGeometries(geometries);
    group.add(new THREE.Mesh(merged, material));
    geometries.forEach((geometry) => geometry.dispose());
  }
  const signal = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xfff0aa }),
  );
  signal.visible = false;
  group.add(signal);
  return { group, lamps, figures, signal };
}

export default function Stage({ active, onSelect }) {
  const host = useRef(null),
    state = useRef({ active, onSelect });
  state.current = { active, onSelect };
  useEffect(() => {
    const el = host.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
      });
    } catch {
      el.classList.add("fallback");
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    renderer.setClearColor(0x000000, 0);
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene(),
      cam = new THREE.OrthographicCamera(-5.7, 5.7, 3.4, -3.4, 0.1, 100);
    cam.position.set(8, 6.1, 10);
    cam.lookAt(0, 2.1, 0);
    const pmrem = new THREE.PMREMGenerator(renderer),
      room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04);
    scene.environment = env.texture;
    scene.environmentIntensity = 0.95;
    scene.add(new THREE.HemisphereLight(0xffe3ce, 0x555b66, 2.2));
    const sun = new THREE.DirectionalLight(0xffc08f, 3.2);
    sun.position.set(-2, 8, 5);
    scene.add(sun);
    const { group, lamps, figures, signal } = buildStage(scene);
    let previousRole = -1,
      sourceRole = -1,
      handoffAt = 0;
    const ray = new THREE.Raycaster();
    let pointer = 0,
      frame = 0,
      visible = true;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const resize = new ResizeObserver(() => {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      const vertical = Math.max(4.08, (5.55 * h) / w);
      cam.top = vertical;
      cam.bottom = -vertical;
      cam.left = (-vertical * w) / h;
      cam.right = (vertical * w) / h;
      cam.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resize.observe(el);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    observer.observe(el);
    function move(e) {
      const r = el.getBoundingClientRect();
      pointer = (e.clientX - r.left) / r.width - 0.5;
    }
    function select(e) {
      const r = el.getBoundingClientRect();
      ray.setFromCamera(
        new THREE.Vector2(
          ((e.clientX - r.left) / r.width) * 2 - 1,
          (-(e.clientY - r.top) / r.height) * 2 + 1,
        ),
        cam,
      );
      const hit = ray
        .intersectObjects(group.children)
        .find((h) => h.object.userData.role);
      if (hit) state.current.onSelect?.(hit.object.userData.role);
    }
    el.addEventListener("pointermove", move);
    el.addEventListener("click", select);
    function draw(ms) {
      frame = requestAnimationFrame(draw);
      if (!visible || document.hidden) return;
      const t = reduced.matches ? 0 : ms * 0.001;
      const activeRole = roles.indexOf(state.current.active);
      if (activeRole !== previousRole) {
        sourceRole = previousRole;
        previousRole = activeRole;
        handoffAt = ms;
      }
      const progress = (ms - handoffAt) / 1100;
      signal.visible =
        !reduced.matches && activeRole >= 0 && sourceRole >= 0 && progress < 1;
      if (signal.visible) {
        signal.position.lerpVectors(
          figures[sourceRole].position,
          figures[activeRole].position,
          progress,
        );
        signal.position.y += 1.3 * Math.sin(progress * Math.PI);
      }
      group.rotation.y +=
        ((reduced.matches ? 0 : pointer * 0.22 + Math.sin(t * 0.25) * 0.035) -
          group.rotation.y) *
        0.045;
      figures.forEach((f, i) => {
        f.rotation.y = t * 0.6 + i;
        f.position.y = 0.99 + 0.045 * Math.sin(t * 1.7 + i);
        lamps[i].material.opacity =
          state.current.active === roles[i] ? 0.19 : 0.08;
      });
      renderer.render(scene, cam);
    }
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      observer.disconnect();
      el.removeEventListener("pointermove", move);
      el.removeEventListener("click", select);
      scene.traverse((o) => {
        o.geometry?.dispose();
        if (o.material) {
          for (const m of [].concat(o.material)) {
            m.map?.dispose();
            m.dispose();
          }
        }
      });
      env.dispose();
      pmrem.dispose();
      room.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);
  return (
    <div
      className="stage-canvas"
      ref={host}
      role="img"
      aria-label="A miniature concert stage with three illuminated agents"
    />
  );
}
