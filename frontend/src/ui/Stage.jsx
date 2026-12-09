import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildArena, looks, roleIds } from "./arena/model";

const shots = {
  Wide: { yaw: 0.38, pitch: 0.37, distance: 14.2 },
  Front: { yaw: 0, pitch: 0.12, distance: 13.1 },
  Overhead: { yaw: -0.25, pitch: 1.02, distance: 15.7 },
};

export default function Stage({
  active,
  selected,
  look,
  shot,
  shotRequest,
  paused,
  onSelect,
}) {
  const host = useRef(null),
    settings = useRef(null);
  const [unavailable, setUnavailable] = useState(false);
  settings.current = {
    active,
    selected,
    look,
    shot,
    shotRequest,
    paused,
    onSelect,
  };
  useEffect(() => {
    const el = host.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "low-power",
      });
    } catch {
      setUnavailable(true);
      return;
    }
    renderer.setClearColor(0, 0);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene(),
      camera = new THREE.PerspectiveCamera(33, 1, 0.1, 80);
    const pmrem = new THREE.PMREMGenerator(renderer),
      room = new RoomEnvironment(),
      env = pmrem.fromScene(room, 0.04);
    scene.environment = env.texture;
    scene.environmentIntensity = 1.0;
    scene.add(new THREE.HemisphereLight(0xfff2ca, 0x473550, 2.3));
    const key = new THREE.DirectionalLight(0xffbd8c, 3.4);
    key.position.set(-4, 7, 5);
    scene.add(key);
    const rim = new THREE.PointLight(0xac8aff, 52);
    rim.position.set(1, 4, -2);
    scene.add(rim);
    const arena = buildArena(scene);
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const controls = { ...shots.Wide },
      current = { ...shots.Wide },
      target = new THREE.Vector3(0, 2.05, 0);
    let lastShot = -1,
      previousFocus = "",
      previousActive = -1,
      source = -1,
      transition = 0,
      elapsed = 0,
      last = 0;
    let start = null,
      visible = true,
      frame = 0,
      lastLook = "";
    const ray = new THREE.Raycaster();
    function hit(e) {
      const r = el.getBoundingClientRect();
      ray.setFromCamera(
        new THREE.Vector2(
          ((e.clientX - r.left) / r.width) * 2 - 1,
          1 - ((e.clientY - r.top) / r.height) * 2,
        ),
        camera,
      );
      return ray.intersectObjects(arena.hitTargets)[0]?.object.userData.role;
    }
    function down(e) {
      if (e.button !== 0 || start) return;
      start = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        yaw: controls.yaw,
        pitch: controls.pitch,
        drag: false,
      };
      el.setPointerCapture(e.pointerId);
    }
    function move(e) {
      if (!start) {
        el.style.cursor = hit(e) ? "pointer" : "grab";
        return;
      }
      if (e.pointerId !== start.id) return;
      const dx = e.clientX - start.x,
        dy = e.clientY - start.y;
      if (Math.hypot(dx, dy) < 5 && !start.drag) return;
      start.drag = true;
      el.style.cursor = "grabbing";
      controls.yaw = THREE.MathUtils.clamp(
        start.yaw - dx * 0.009,
        -Math.PI,
        Math.PI,
      );
      controls.pitch = THREE.MathUtils.clamp(
        start.pitch + dy * 0.005,
        0.06,
        1.32,
      );
    }
    function release(e) {
      if (!start || e.pointerId !== start.id) return;
      if (e.type === "pointerup" && !start.drag) {
        const role = hit(e);
        if (role) settings.current.onSelect(role);
      }
      start = null;
      el.style.cursor = "grab";
      if (el.hasPointerCapture(e.pointerId))
        el.releasePointerCapture(e.pointerId);
    }
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);
    const resize = new ResizeObserver(() => {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resize.observe(el);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    observer.observe(el);
    function draw(ms) {
      frame = requestAnimationFrame(draw);
      const dt = Math.min((ms - last) / 1000, 0.055);
      last = ms;
      if (!visible || document.hidden) return;
      const s = settings.current,
        automatic = !s.paused && !media.matches;
      if (automatic) elapsed += dt;
      if (lastShot !== s.shotRequest) {
        Object.assign(controls, shots[s.shot]);
        lastShot = s.shotRequest;
      }
      if (previousFocus !== s.selected) {
        if (s.selected) {
          controls.yaw = (roleIds.indexOf(s.selected) - 1) * 0.18;
          controls.pitch = 0.26;
        }
        previousFocus = s.selected;
      }
      if (lastLook !== s.look) {
        lastLook = s.look;
        const [a, b] = looks[s.look];
        arena.uniforms.ink.value.setHex(a);
        arena.uniforms.glow.value.setHex(b);
        arena.light.color.setHex(a);
        arena.warm.color.setHex(b);
        arena.haze.material.color.setHex(b);
      }
      const focus = roleIds.indexOf(s.selected),
        activeIndex = roleIds.indexOf(s.active);
      const blend = media.matches ? 1 : 1 - Math.exp(-dt * 7.5);
      for (const k of ["yaw", "pitch", "distance"])
        current[k] = THREE.MathUtils.lerp(current[k], controls[k], blend);
      const point = focus >= 0 ? arena.pedestals[focus] : null;
      target.x = THREE.MathUtils.lerp(
        target.x,
        point ? point.x * 0.68 : 0,
        blend,
      );
      target.y = THREE.MathUtils.lerp(target.y, point ? 1.55 : 2.0, blend);
      const distance =
        current.distance *
        Math.max(1, 1.48 / camera.aspect) *
        (focus >= 0 ? 0.88 : 1);
      const yaw =
        current.yaw + (automatic ? 0.055 * Math.sin(elapsed * 0.24) : 0);
      camera.position.set(
        target.x + distance * Math.sin(yaw) * Math.cos(current.pitch),
        target.y + distance * Math.sin(current.pitch),
        distance * Math.cos(yaw) * Math.cos(current.pitch),
      );
      camera.lookAt(target);
      arena.uniforms.clock.value = elapsed;
      arena.beams.forEach((beam, i) => {
        beam.rotation.z = 0.26 * Math.sin(elapsed * 0.72 + i * 0.84);
        beam.rotation.x = -0.32 - 0.18 * Math.cos(elapsed * 0.54 + i);
      });
      arena.symbols.forEach(({ symbol, orbit }, i) => {
        symbol.rotation.set(
          elapsed * 0.28 + i,
          elapsed * 0.65 + i * 0.7,
          0.12 * Math.sin(elapsed + i),
        );
        symbol.position.y = 1.1 + 0.09 * Math.sin(elapsed * 1.3 + i);
        orbit.rotation.z = elapsed * 0.6 + i;
        orbit.rotation.y = elapsed * 0.5 + i;
        const scale = i === focus || i === activeIndex ? 1.26 : 1;
        symbol.scale.setScalar(
          THREE.MathUtils.lerp(symbol.scale.x, scale, blend),
        );
      });
      arena.haze.rotation.y = elapsed * 0.018;
      if (activeIndex !== previousActive) {
        source = previousActive;
        previousActive = activeIndex;
        transition = elapsed;
      }
      const progress = (elapsed - transition) / 1.1;
      arena.signal.visible =
        automatic && activeIndex >= 0 && source >= 0 && progress < 1;
      if (arena.signal.visible) {
        arena.signal.position.lerpVectors(
          arena.pedestals[source],
          arena.pedestals[activeIndex],
          progress,
        );
        arena.signal.position.y += 1 + Math.sin(progress * Math.PI);
      }
      const lit = focus >= 0 ? focus : activeIndex;
      arena.halo.visible = lit >= 0;
      if (lit >= 0) {
        arena.halo.position.copy(arena.pedestals[lit]);
        arena.halo.scale.setScalar(1 + 0.07 * Math.sin(elapsed * 2));
      }
      renderer.render(scene, camera);
    }
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      observer.disconnect();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", release);
      el.removeEventListener("pointercancel", release);
      const geometry = new Set(),
        materials = new Set();
      scene.traverse((o) => {
        if (o.geometry) geometry.add(o.geometry);
        if (o.material) materials.add(o.material);
      });
      geometry.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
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
      ref={host}
      className="arena-canvas"
      role="img"
      aria-label="Concert stage with an animated LED portal, sweeping lights and three selectable crew sculptures"
    >
      {unavailable && (
        <div className="arena-poster" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
      )}
    </div>
  );
}
