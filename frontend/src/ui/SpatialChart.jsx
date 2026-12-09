import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { money } from "../api";

const palette = [
  "#ff8355",
  "#b49aff",
  "#65d9ba",
  "#ffc96b",
  "#82aaff",
  "#e69acf",
];
export default function SpatialChart({
  items,
  format = money,
  label = "Budget allocation",
}) {
  const host = useRef(null),
    [selected, setSelected] = useState(0),
    [available, setAvailable] = useState(true);
  const selection = useRef(0);
  selection.current = selected;
  const signature = JSON.stringify(items);
  useEffect(() => {
    const chartItems = JSON.parse(signature);
    const el = host.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      setAvailable(false);
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene(),
      camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
    camera.position.set(0, 5, 6.4);
    camera.lookAt(0, 0, 0);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x626078, 3));
    const lamp = new THREE.DirectionalLight(0xffd6ab, 4);
    lamp.position.set(2, 5, 3);
    scene.add(lamp);
    const group = new THREE.Group();
    scene.add(group);
    const total = chartItems.reduce(
      (sum, item) => sum + Math.max(0, item.amount),
      0,
    );
    let angle = 0;
    const slices = [];
    chartItems.forEach((item, i) => {
      if (item.amount <= 0) return;
      const sweep = (item.amount / total) * Math.PI * 2;
      const shape = new THREE.Shape();
      const gap = Math.min(0.035, sweep * 0.1),
        start = angle + gap,
        end = angle + sweep - gap;
      shape.absarc(0, 0, 1.8, start, end, false);
      shape.absarc(0, 0, 0.96, end, start, true);
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.38,
        bevelEnabled: true,
        bevelSegments: 2,
        steps: 1,
        bevelSize: 0.035,
        bevelThickness: 0.035,
        curveSegments: 48,
      });
      geo.rotateX(-Math.PI / 2);
      const material = new THREE.MeshStandardMaterial({
        color: palette[i % palette.length],
        metalness: 0.3,
        roughness: 0.28,
      });
      const mesh = new THREE.Mesh(geo, material);
      mesh.userData.index = i;
      mesh.userData.angle = angle + sweep / 2;
      group.add(mesh);
      slices.push(mesh);
      angle += sweep;
    });
    const ray = new THREE.Raycaster();
    let hover = null,
      drag = null,
      rotation = 0,
      frame;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const observer = new ResizeObserver(() => {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    });
    observer.observe(el);
    function find(e) {
      const r = el.getBoundingClientRect();
      ray.setFromCamera(
        new THREE.Vector2(
          ((e.clientX - r.left) / r.width) * 2 - 1,
          1 - ((e.clientY - r.top) / r.height) * 2,
        ),
        camera,
      );
      return ray.intersectObjects(slices)[0]?.object.userData.index;
    }
    function move(e) {
      if (drag) {
        rotation = drag.rotation + (e.clientX - drag.x) * 0.012;
        return;
      }
      const index = find(e);
      hover = index;
      el.style.cursor = index === undefined ? "grab" : "pointer";
    }
    function down(e) {
      drag = { x: e.clientX, rotation };
      el.setPointerCapture(e.pointerId);
    }
    function up(e) {
      if (e.type === "pointerup" && drag && Math.abs(e.clientX - drag.x) < 5) {
        const index = find(e);
        if (index !== undefined) setSelected(index);
      }
      drag = null;
    }
    function leave() {
      hover = null;
    }
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", leave);
    let last = 0,
      visible = true;
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    visibility.observe(el);
    function draw(ms) {
      frame = requestAnimationFrame(draw);
      if (document.hidden || !visible) {
        last = ms;
        return;
      }
      const blend = reduced.matches ? 1 : Math.min(((ms - last) / 1000) * 9, 1);
      last = ms;
      group.rotation.y += (rotation - group.rotation.y) * blend;
      slices.forEach((mesh) => {
        const focus = mesh.userData.index === (hover ?? selection.current);
        const dist = focus ? 0.11 : 0;
        mesh.position.x = THREE.MathUtils.lerp(
          mesh.position.x,
          Math.cos(mesh.userData.angle) * dist,
          blend,
        );
        mesh.position.z = THREE.MathUtils.lerp(
          mesh.position.z,
          -Math.sin(mesh.userData.angle) * dist,
          blend,
        );
        mesh.position.y = THREE.MathUtils.lerp(
          mesh.position.y,
          focus ? 0.22 : 0,
          blend,
        );
        mesh.material.emissive.set(focus ? "#302025" : "#000000");
      });
      renderer.render(scene, camera);
    }
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      visibility.disconnect();
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("pointerleave", leave);
      slices.forEach((m) => {
        m.geometry.dispose();
        m.material.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [signature]);
  const chosen = items[selected] || items[0];
  return (
    <div className="spatial-chart">
      <div className="chart-scene" ref={host} role="img" aria-label={label}>
        {!available && <span>Choose a category below</span>}
      </div>
      {chosen && (
        <div className="chart-value" aria-live="polite">
          <small>{chosen.item}</small>
          <strong>{format(chosen.amount)}</strong>
        </div>
      )}
      <div className="chart-legend">
        {items.map((item, i) => (
          <button
            key={i}
            aria-pressed={selected === i}
            onClick={() => setSelected(i)}
          >
            <i style={{ background: palette[i % palette.length] }} />
            <span>{item.item}</span>
            <b>{format(item.amount)}</b>
          </button>
        ))}
      </div>
    </div>
  );
}
