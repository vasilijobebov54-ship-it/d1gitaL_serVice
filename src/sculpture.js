import * as THREE from 'three';

class ChromeCurve extends THREE.Curve {
  getPoint(t, point = new THREE.Vector3()) {
    const a = t * Math.PI * 2;
    const ring = 1.18 + 0.43 * Math.cos(3 * a + 0.25);
    return point.set(
      ring * Math.cos(2 * a) + 0.10 * Math.sin(5 * a),
      ring * Math.sin(2 * a) * 1.07,
      0.49 * Math.sin(3 * a) + 0.20 * Math.cos(a),
    );
  }
}

function buildSurface(compact) {
  const curve = new ChromeCurve();
  const length = compact ? 124 : 224;
  const sides = compact ? 30 : 54;
  const surface = new THREE.TubeGeometry(curve, length, 1, sides, true);
  const position = surface.getAttribute('position');

  for (let i = 0; i <= length; i++) {
    const t = i / length;
    const a = t * Math.PI * 2;
    const center = curve.getPointAt(t);
    const radius = 0.275 + 0.117 * Math.sin(3 * a + 0.3) + 0.055 * Math.cos(7 * a + 1);
    for (let j = 0; j <= sides; j++) {
      const index = i * (sides + 1) + j;
      const b = j / sides * Math.PI * 2;
      const ripple = radius + 0.046 * Math.sin(3 * b + 5 * a) + 0.019 * Math.cos(6 * b - 9 * a);
      position.setXYZ(index,
        center.x + (position.getX(index) - center.x) * ripple,
        center.y + (position.getY(index) - center.y) * ripple,
        center.z + (position.getZ(index) - center.z) * ripple);
    }
  }

  surface.computeVertexNormals();
  // Average the duplicated vertices at the two seams of the closed tube.
  const normals = surface.getAttribute('normal');
  const first = new THREE.Vector3();
  const second = new THREE.Vector3();
  function join(a, b) {
    first.fromBufferAttribute(normals, a).add(second.fromBufferAttribute(normals, b)).normalize();
    normals.setXYZ(a, first.x, first.y, first.z);
    normals.setXYZ(b, first.x, first.y, first.z);
  }
  for (let i = 0; i <= length; i++) join(i * (sides + 1), i * (sides + 1) + sides);
  for (let j = 0; j <= sides; j++) join(j, length * (sides + 1) + j);
  return surface;
}

function makeStudio(renderer) {
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x26374d);
  const geometry = new THREE.PlaneGeometry(1, 1);
  const panels = [
    { position: [-4, 3, 5], scale: [2.7, 7], color: [3.8, 4.5, 5.4] },
    { position: [4, 0, 0], scale: [2.2, 6], color: [1.1, 2.8, 5.4] },
    { position: [0, 5, -2], scale: [7, 3], color: [4.1, 4.8, 5.3] },
    { position: [1, -3, 4], scale: [5, 0.8], color: [1.0, 2.0, 3.8] },
    { position: [-4, -1, -4], scale: [1, 5.5], color: [2.2, 3.8, 5.1] },
  ];
  for (const { position, scale, color } of panels) {
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(...color) });
    const panel = new THREE.Mesh(geometry, material);
    panel.position.set(...position);
    panel.scale.set(...scale, 1);
    panel.lookAt(0, 0, 0);
    studio.add(panel);
  }
  const generator = new THREE.PMREMGenerator(renderer);
  const environment = generator.fromScene(studio, 0.04);
  for (const panel of studio.children) panel.material.dispose();
  geometry.dispose();
  generator.dispose();
  return environment;
}

export function mountSculpture(container, reducedMotion) {
  const compact = matchMedia('(max-width: 760px)').matches;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { alpha: true, antialias: !compact });
  if (!context) return;

  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: !compact });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.25 : 1.65));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.20;

  const scene = new THREE.Scene();
  scene.environment = makeStudio(renderer).texture;
  scene.environmentRotation.y = 0.17;

  const geometry = buildSurface(compact);
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xb9d8f6,
    metalness: 0.99,
    roughness: 0.15,
    clearcoat: 0.55,
    clearcoatRoughness: 0.12,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.set(0.38, -0.46, -0.37);
  scene.add(mesh);

  const edgeLight = new THREE.DirectionalLight(0x62bbff, 2.4);
  edgeLight.position.set(-2, 1, 0);
  scene.add(edgeLight);
  const whiteLight = new THREE.DirectionalLight(0xe1f2ff, 1.9);
  whiteLight.position.set(1, 2, 3);
  scene.add(whiteLight);

  const camera = new THREE.PerspectiveCamera(33, 1, 0.1, 30);
  camera.position.z = 7.7;
  const stage = container.closest('.sculpture');
  container.append(canvas);

  let inView = false;
  let contextLost = false;
  let frame = 0;
  let lastTime = 0;
  let spin = 0;
  let pointerX = 0;
  let pointerY = 0;

  function draw() {
    renderer.render(scene, camera);
    stage.classList.add('rendered');
  }

  function tick(time) {
    frame = 0;
    const delta = lastTime ? Math.min((time - lastTime) / 1000, 0.05) : 0;
    lastTime = time;
    spin += delta * 0.16;
    const easing = 1 - Math.exp(-delta * 3);
    mesh.rotation.x += (0.38 + pointerY * 0.18 - mesh.rotation.x) * easing;
    mesh.rotation.y = -0.46 + spin;
    mesh.rotation.z += (-0.37 + pointerX * 0.13 - mesh.rotation.z) * easing;
    mesh.position.x += (pointerX * 0.15 - mesh.position.x) * easing;
    draw();
    sync();
  }

  function sync() {
    const animate = inView && !document.hidden && !reducedMotion.matches && !contextLost;
    if (animate && !frame) frame = requestAnimationFrame(tick);
    if (!animate) {
      cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
    }
  }

  function resize() {
    const { width, height } = container.getBoundingClientRect();
    if (!width || !height || contextLost) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    draw();
  }

  new ResizeObserver(resize).observe(container);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    sync();
  }).observe(stage);
  document.addEventListener('visibilitychange', sync);
  reducedMotion.addEventListener('change', sync);
  if (!compact) {
    stage.closest('.hero').addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return;
      pointerX = 2 * event.clientX / window.innerWidth - 1;
      pointerY = 2 * event.clientY / window.innerHeight - 1;
    });
    stage.closest('.hero').addEventListener('pointerleave', () => { pointerX = pointerY = 0; });
  }
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    contextLost = true;
    stage.classList.remove('rendered');
    sync();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    resize();
    sync();
  });
  resize();
}
