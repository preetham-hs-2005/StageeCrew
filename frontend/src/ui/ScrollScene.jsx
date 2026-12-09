import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

function labelTexture(title, subtitle, color) {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 480;
  const c = canvas.getContext("2d");
  c.fillStyle = color;
  c.fillRect(0, 0, 768, 480);
  c.fillStyle = "#161630";
  c.font = "bold 24px Arial";
  c.fillText("STAGECREW / EVENT OPERATIONS", 46, 58);
  c.fillRect(46, 88, 676, 2);
  c.font = "bold 68px Arial";
  c.fillText(title, 46, 230);
  c.font = "24px Arial";
  c.fillText(subtitle, 46, 285);
  for (let i = 0; i < 38; i++) c.fillRect(48 + i * 7, 355, 2 + (i % 3), 65);
  c.font = "bold 20px Arial";
  c.fillText("CREATED TO COME TOGETHER.", 365, 402);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
function cardShape() {
  const s = new THREE.Shape(),
    w = 2.8,
    h = 1.75,
    r = 0.13;
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}
export default function ScrollScene({ progress, paused }) {
  const ref = useRef(null);
  const motionPaused = useRef(paused);
  motionPaused.current = paused;
  useEffect(() => {
    const el = ref.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      el.classList.add("scene-fallback");
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene(),
      camera = new THREE.PerspectiveCamera(36, 1, 0.1, 80);
    camera.position.set(0, 0, 10);
    const pmrem = new THREE.PMREMGenerator(renderer),
      room = new RoomEnvironment(),
      env = pmrem.fromScene(room, 0.02);
    scene.environment = env.texture;
    scene.environmentIntensity = 1.2;
    const light = new THREE.DirectionalLight(0xffffff, 4);
    light.position.set(-3, 4, 5);
    scene.add(light);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x343582, 2));
    const root = new THREE.Group();
    scene.add(root);
    const colors = ["#c8ff72", "#c5baff", "#ffffff"];
    const titles = ["The big idea.", "The whole plan.", "You’re invited."];
    const sub = [
      "Your event starts here.",
      "Three agents. Every detail.",
      "One link. Everyone together.",
    ];
    const objects = [];
    for (let i = 0; i < 3; i++) {
      const group = new THREE.Group();
      const face = new THREE.Mesh(
        new THREE.PlaneGeometry(2.8, 1.75),
        new THREE.MeshBasicMaterial({
          map: labelTexture(titles[i], sub[i], colors[i]),
        }),
      );
      face.position.z = 0.151;
      const body = new THREE.Mesh(
        new THREE.ExtrudeGeometry(cardShape(), {
          depth: 0.12,
          bevelEnabled: true,
          bevelSegments: 3,
          steps: 1,
          bevelSize: 0.025,
          bevelThickness: 0.025,
        }),
        new THREE.MeshStandardMaterial({
          color: colors[i],
          roughness: 0.23,
          metalness: 0.2,
        }),
      );
      group.add(body, face);
      root.add(group);
      objects.push(group);
    }
    const orbit = new THREE.Mesh(
      new THREE.TorusGeometry(2.5, 0.018, 12, 150),
      new THREE.MeshBasicMaterial({
        color: 0x3a30ed,
        transparent: true,
        opacity: 0.35,
      }),
    );
    root.add(orbit);
    const beads = [];
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(
        i % 3 === 0
          ? new THREE.TorusGeometry(0.13, 0.044, 8, 20)
          : new THREE.SphereGeometry(0.075 + (i % 3) * 0.025, 14, 10),
        new THREE.MeshStandardMaterial({
          color: i % 2 ? 0x7562ff : 0xc8ff72,
          metalness: 0.5,
          roughness: 0.2,
        }),
      );
      root.add(m);
      beads.push(m);
    }
    const positions = [
      [
        [-0.1, 0.3, 1.1],
        [0.55, -0.15, 0.2],
        [-0.6, -0.65, -0.7],
      ],
      [
        [-1.18, 0.95, 0.1],
        [1.25, 0.1, 0.35],
        [-0.65, -1.22, 0.6],
      ],
      [
        [-1.5, -0.6, 0.1],
        [0.0, 0.38, 0.6],
        [1.5, -0.25, 0.1],
      ],
      [
        [-0.8, -0.55, -0.5],
        [0.65, 0.45, -0.6],
        [0, 0.05, 1.4],
      ],
    ];
    const rotations = [
      [
        [0.1, -0.35, -0.2],
        [0.16, -0.3, -0.02],
        [0.16, -0.3, 0.2],
      ],
      [
        [0.2, 0.32, -0.3],
        [-0.12, -0.38, 0.15],
        [0.18, 0.25, 0.17],
      ],
      [
        [0.15, 0.5, -0.3],
        [0.0, -0.2, 0.15],
        [-0.1, -0.5, 0.28],
      ],
      [
        [0.25, 0.4, -0.4],
        [-0.2, -0.4, 0.32],
        [0, -0.1, -0.06],
      ],
    ];
    let frame,
      last = 0,
      current = 0,
      visible = true,
      drag = null,
      yaw = 0,
      pointer = 0;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const resize = new ResizeObserver(() => {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.position.z = w < 500 ? 11.8 : 9.2;
      camera.updateProjectionMatrix();
    });
    resize.observe(el);
    const obs = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    obs.observe(el);
    function move(e) {
      const r = el.getBoundingClientRect();
      pointer = (e.clientX - r.left) / r.width - 0.5;
      if (drag) yaw = drag.yaw + (e.clientX - drag.x) * 0.006;
    }
    function down(e) {
      drag = { x: e.clientX, yaw };
      el.setPointerCapture(e.pointerId);
    }
    function up() {
      drag = null;
    }
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    let elapsed = 0;
    function draw(ms) {
      frame = requestAnimationFrame(draw);
      const dt = Math.min((ms - last) / 1000, 0.06);
      last = ms;
      if (!visible || document.hidden) return;
      if (!motionPaused.current && !reduced.matches) elapsed += dt;
      const blend = reduced.matches ? 1 : 1 - Math.exp(-dt * 9);
      current = THREE.MathUtils.lerp(current, progress.current, blend);
      const p = Math.min(current * 3, 2.9999),
        index = Math.floor(p),
        t = p - index,
        eased = t * t * (3 - 2 * t);
      objects.forEach((obj, i) => {
        for (let axis = 0; axis < 3; axis++) {
          const name = ["x", "y", "z"][axis];
          obj.position[name] = THREE.MathUtils.lerp(
            positions[index][i][axis],
            positions[index + 1][i][axis],
            eased,
          );
          obj.rotation[name] = THREE.MathUtils.lerp(
            rotations[index][i][axis],
            rotations[index + 1][i][axis],
            eased,
          );
        }
        if (!reduced.matches)
          obj.position.y += Math.sin(elapsed * 0.65 + i) * 0.045;
      });
      root.rotation.y = yaw + pointer * 0.08 + (current - 0.5) * 0.38;
      root.rotation.z = -0.07 + current * 0.12;
      orbit.rotation.set(
        0.35 + current * 1.8,
        0.3 + current * 0.5,
        current * Math.PI,
      );
      orbit.scale.setScalar(1 + Math.sin(current * Math.PI) * 0.25);
      beads.forEach((bead, i) => {
        const a = (i / 14) * Math.PI * 2 + current * Math.PI * 0.8;
        const radius = 2.5 + 0.3 * Math.sin(i + current * 3);
        bead.position.set(
          Math.cos(a) * radius,
          Math.sin(a) * radius * 0.85,
          Math.sin(i * 2 + current * 4) * 0.8,
        );
        bead.rotation.set(current * 5, i + current * 4, 0);
      });
      renderer.render(scene, camera);
    }
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      obs.disconnect();
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      const geometries = new Set(),
        materials = new Set();
      scene.traverse((o) => {
        if (o.geometry) geometries.add(o.geometry);
        if (o.material) materials.add(o.material);
      });
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
      env.dispose();
      pmrem.dispose();
      room.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, []);
  return (
    <div
      className="scroll-scene"
      ref={ref}
      role="img"
      aria-label="Event passes separate, orbit and reunite as you scroll through the planning process"
    />
  );
}
