import * as THREE from "three";

export const roleIds = ["mastermind", "workhorse", "reviewer"];
export const roleColors = [0xffa453, 0x75ffce, 0xb49aff];
export const looks = {
  Ember: [0xff5027, 0xffbe52],
  Ultraviolet: [0x9d49ff, 0xff6ae2],
  Aurora: [0x00cbbd, 0xb2ff6e],
};

function solid(color, metalness = 0.6, roughness = 0.34) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness });
}
function add(group, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}
function ring(group, radius, tube, material, x, y, z, horizontal = false) {
  const mesh = add(
    group,
    new THREE.TorusGeometry(radius, tube, 8, 96),
    material,
    x,
    y,
    z,
  );
  if (horizontal) mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

// The LED wall and its side panels share a clock, palette and pixel raster.
function ledMaterial(uniforms, offset) {
  return new THREE.ShaderMaterial({
    uniforms: { ...uniforms, offset: { value: offset } },
    side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 vUv; uniform float clock; uniform float offset; uniform vec3 ink; uniform vec3 glow;
    void main(){
      vec2 p=vUv*2.-1.;float r=length(p);float a=atan(p.y,p.x);
      float ripple=sin(r*33.-clock*1.65+2.4*sin(a*3.+clock*.4)+offset);
      float band=smoothstep(.05,.96,ripple);
      float grid=.80+.20*sin(vUv.y*320.)*sin(vUv.x*220.);
      vec3 c=mix(ink*.12,ink*.94,band)+glow*pow(band,5.)*.85;
      gl_FragColor=vec4(c*grid,1.);
      #include <colorspace_fragment>
    }`,
  });
}

export function buildArena(scene) {
  const world = new THREE.Group();
  scene.add(world);
  const metal = solid(0x282838),
    rim = solid(0x68616a, 0.85),
    deck = solid(0x27252b, 0.8, 0.25);
  const light = new THREE.MeshBasicMaterial({ color: looks.Ember[0] });
  const warm = new THREE.MeshBasicMaterial({ color: looks.Ember[1] });
  const uniforms = {
    clock: { value: 0 },
    ink: { value: new THREE.Color(looks.Ember[0]) },
    glow: { value: new THREE.Color(looks.Ember[1]) },
  };
  const zone = add(
    world,
    new THREE.CylinderGeometry(5.45, 5.22, 0.38, 96),
    metal,
    0,
    -0.25,
    0,
  );
  zone.scale.z = 0.74;
  for (let i = 0; i < 3; i++) {
    const podium = add(
      world,
      new THREE.CylinderGeometry(5.12 - i * 0.2, 5.12 - i * 0.2, 0.12, 92),
      i === 2 ? deck : rim,
      0,
      i * 0.1,
      0,
    );
    podium.scale.z = 0.73;
    ring(
      world,
      5.11 - i * 0.2,
      0.022,
      i === 1 ? warm : light,
      0,
      i * 0.1 + 0.052,
      0,
      true,
    ).scale.y = 0.73;
  }
  // Concentric portals, trussed pylons and hinged LED wings form the main set.
  const portal = new THREE.Group();
  portal.position.set(0, 2.23, -1.38);
  world.add(portal);
  const disk = add(
    portal,
    new THREE.CircleGeometry(1.82, 100),
    ledMaterial(uniforms, 0),
  );
  disk.position.z = 0.05;
  ring(portal, 1.9, 0.1, metal, 0, 0, 0);
  ring(portal, 1.91, 0.035, warm, 0, 0, 0.105);
  ring(portal, 2.18, 0.075, rim, 0, 0, -0.08);
  ring(portal, 2.2, 0.02, light, 0, 0, 0.008);
  const satellites = [];
  for (let i = 0; i < 16; i++) {
    const a = (2 * Math.PI * i) / 16;
    const plate = add(
      portal,
      new THREE.BoxGeometry(0.18, 0.11, 0.19),
      warm,
      2.12 * Math.cos(a),
      2.12 * Math.sin(a),
      0.025,
    );
    plate.rotation.z = a;
    satellites.push(plate);
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const h = 3.0 - i * 0.34,
        x = side * (2.25 + i * 0.63),
        z = -1.48 + i * 0.28;
      const panel = new THREE.Group();
      panel.position.set(x, h / 2 + 0.53, z);
      panel.rotation.y = -side * (0.15 + i * 0.14);
      world.add(panel);
      add(panel, new THREE.BoxGeometry(0.58, h, 0.18), metal);
      add(
        panel,
        new THREE.PlaneGeometry(0.49, h - 0.12),
        ledMaterial(uniforms, side * i + 2),
        0,
        0,
        0.105,
      );
      add(
        panel,
        new THREE.BoxGeometry(0.022, h, 0.06),
        warm,
        side * 0.3,
        0,
        0.1,
      );
    }
  const beams = [];
  const beamGeometry = new THREE.ConeGeometry(0.63, 1, 28, 1, true);
  beamGeometry.translate(0, -0.5, 0); // local origin at the lamp, beam goes down -Y
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 1.02;
    const mount = new THREE.Group();
    mount.position.set(x, 4.65, -1.18);
    world.add(mount);
    add(mount, new THREE.BoxGeometry(0.23, 0.27, 0.28), metal);
    add(
      mount,
      new THREE.CylinderGeometry(0.1, 0.14, 0.13, 16),
      warm,
      0,
      -0.15,
      0,
    );
    const beam = add(
      mount,
      beamGeometry,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: { hue: i % 2 ? uniforms.glow : uniforms.ink },
        vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `uniform vec3 hue;varying vec2 vUv;void main(){gl_FragColor=vec4(hue,.13*pow(vUv.y,.75)+.018);}
      `,
      }),
      0,
      -0.2,
      0,
    );
    beam.scale.y = 4.55;
    beams.push(mount);
  }
  add(world, new THREE.BoxGeometry(8.18, 0.12, 0.16), rim, 0, 4.89, -1.18);
  for (const side of [-1, 1]) {
    add(
      world,
      new THREE.BoxGeometry(0.13, 4.6, 0.16),
      rim,
      side * 4.1,
      2.52,
      -1.24,
    );
    for (let j = 0; j < 5; j++)
      add(
        world,
        new THREE.BoxGeometry(0.43, 0.21, 0.36),
        metal,
        side * 4.0,
        3.97 - j * 0.24,
        -0.84,
      );
  }
  const symbols = [],
    hitTargets = [],
    pedestals = [];
  [
    new THREE.OctahedronGeometry(0.39),
    new THREE.TorusKnotGeometry(0.28, 0.095, 72, 10),
    new THREE.IcosahedronGeometry(0.36, 0),
  ].forEach((geometry, i) => {
    const x = (i - 1) * 2.28,
      z = 1.02;
    const neon = new THREE.MeshBasicMaterial({ color: roleColors[i] });
    add(
      world,
      new THREE.CylinderGeometry(0.68, 0.83, 0.22, 48),
      metal,
      x,
      0.39,
      z,
    );
    ring(world, 0.69, 0.035, neon, x, 0.51, z, true);
    const symbol = add(
      world,
      geometry,
      solid(roleColors[i], 0.66, 0.16),
      x,
      1.08,
      z,
    );
    symbol.material.emissive.setHex(roleColors[i]);
    symbol.material.emissiveIntensity = 0.32;
    const orbit = ring(world, 0.49, 0.012, neon, x, 1.07, z);
    orbit.rotation.x = 0.7;
    symbols.push({ symbol, orbit });
    pedestals.push(new THREE.Vector3(x, 0.55, z));
    const target = add(
      world,
      new THREE.SphereGeometry(0.7, 10, 8),
      new THREE.MeshBasicMaterial({ visible: false }),
      x,
      1.03,
      z,
    );
    target.userData.role = roleIds[i];
    hitTargets.push(target);
  });
  const signal = add(world, new THREE.SphereGeometry(0.105, 12, 8), warm);
  const halo = ring(world, 0.88, 0.028, warm, 0, 0.59, 1.02, true);
  const dust = new Float32Array(320 * 3);
  // Deterministic distribution keeps the live venue stable when revisiting an event.
  for (let i = 0; i < 320; i++) {
    dust[i * 3] = Math.sin(i * 53.3) * 7;
    dust[i * 3 + 1] = 0.3 + (i % 54) * 0.09;
    dust[i * 3 + 2] = Math.cos(i * 31.4) * 5;
  }
  const particles = new THREE.BufferGeometry();
  particles.setAttribute("position", new THREE.BufferAttribute(dust, 3));
  const haze = new THREE.Points(
    particles,
    new THREE.PointsMaterial({
      color: 0xffb786,
      size: 0.025,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    }),
  );
  world.add(haze);
  return {
    uniforms,
    light,
    warm,
    beams,
    symbols,
    hitTargets,
    pedestals,
    signal,
    halo,
    haze,
    satellites,
  };
}
