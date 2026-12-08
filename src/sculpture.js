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

const restingYaw = -0.46;
const restingPitch = 0.38;
const returnRate = 11;

function settleAngle(angle, velocity, target, seconds) {
  // A critically damped spring preserves the release velocity without oscillating.
  const offset = angle - target;
  const momentum = velocity + returnRate * offset;
  const decay = Math.exp(-returnRate * seconds);
  return [
    target + (offset + momentum * seconds) * decay,
    (velocity - returnRate * momentum * seconds) * decay,
  ];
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
  let environment = makeStudio(renderer);
  scene.environment = environment.texture;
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
  const hint = stage.querySelector('.sculpture-hint');
  container.append(canvas);

  let inView = false;
  let contextLost = false;
  let frame = 0;
  let lastTime = 0;
  let yaw = restingYaw;
  let pitch = restingPitch;
  let yawVelocity = 0;
  let pitchVelocity = 0;
  let drag;
  let manuallyRotated = false;
  let returning = false;

  function setAvailable(available) {
    hint.hidden = !available;
    stage.classList.toggle('rendered', available);
    if (available) {
      stage.tabIndex = 0;
      stage.setAttribute('aria-describedby', hint.id);
    } else {
      stage.removeAttribute('tabindex');
      stage.removeAttribute('aria-describedby');
    }
  }

  function draw() {
    mesh.rotation.set(pitch, yaw, -0.37, 'YXZ');
    renderer.render(scene, camera);
  }

  function isVisible() {
    return inView && !document.hidden && !contextLost;
  }

  function stopReturn() {
    returning = false;
    yawVelocity = 0;
    pitchVelocity = 0;
  }

  function rest() {
    stopReturn();
    yaw = restingYaw;
    pitch = restingPitch;
  }

  function returnToRest(seconds) {
    [yaw, yawVelocity] = settleAngle(yaw, yawVelocity, restingYaw, seconds);
    const [nextPitch, nextVelocity] = settleAngle(pitch, pitchVelocity, restingPitch, seconds);
    pitch = THREE.MathUtils.clamp(nextPitch, -1.35, 1.35);
    pitchVelocity = pitch === nextPitch ? nextVelocity : 0;
    const remaining = Math.hypot(yaw - restingYaw, pitch - restingPitch);
    if (remaining < 0.001 && Math.hypot(yawVelocity, pitchVelocity) < 0.01) rest();
  }

  function requestRender() {
    if (!frame && isVisible()) frame = requestAnimationFrame(renderFrame);
  }

  function renderFrame(time) {
    frame = 0;
    if (!isVisible()) return;
    const seconds = lastTime ? (time - lastTime) / 1000 : 0;
    lastTime = time;
    const animate = !drag && !reducedMotion.matches;
    if (animate && !manuallyRotated) {
      yaw += Math.min(seconds, 0.12) * 0.16;
    } else if (animate && returning) {
      returnToRest(seconds);
    }
    draw();
    if (animate && (!manuallyRotated || returning)) requestRender();
    else lastTime = 0;
  }

  function sync() {
    lastTime = 0;
    cancelAnimationFrame(frame);
    frame = 0;
    if (returning && (!isVisible() || reducedMotion.matches)) rest();
    requestRender();
  }

  function resize() {
    const { width, height } = container.getBoundingClientRect();
    if (!width || !height || contextLost) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    draw();
    setAvailable(true);
  }

  function rotate(dx, dy) {
    manuallyRotated = true;
    yaw += dx;
    pitch = THREE.MathUtils.clamp(pitch + dy, -1.35, 1.35);
    requestRender();
  }

  stage.addEventListener('pointerdown', (event) => {
    if (contextLost || drag || !event.isPrimary || event.button !== 0) return;
    stage.setPointerCapture(event.pointerId);
    const restore = returning;
    stopReturn();
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      time: event.timeStamp,
      interval: 16,
      restore,
    };
    stage.classList.add('dragging');
    sync();
  });
  stage.addEventListener('pointermove', (event) => {
    if (event.pointerId !== drag?.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (!dx && !dy) return;
    drag.restore = true;
    const horizontal = dx * 0.011;
    const vertical = dy * 0.011;
    drag.interval = event.timeStamp - drag.time;
    const elapsed = Math.max(0.008, drag.interval / 1000);
    drag.time = event.timeStamp;
    yawVelocity = THREE.MathUtils.lerp(yawVelocity, THREE.MathUtils.clamp(horizontal / elapsed, -5, 5), 0.52);
    pitchVelocity = THREE.MathUtils.lerp(pitchVelocity, THREE.MathUtils.clamp(vertical / elapsed, -4, 4), 0.52);
    rotate(horizontal, vertical);
  });
  function stopDrag(event) {
    if (event.pointerId !== drag?.id) return;
    const wait = event.timeStamp - drag.time;
    // Allow for sparse pointer samples before treating the release as a deliberate pause.
    const extraPause = Math.max(0, wait - Math.min(drag.interval, 220));
    const carry = event.type === 'pointerup' ? Math.max(0, 1 - extraPause / 120) : 0;
    yawVelocity *= carry;
    pitchVelocity *= carry;
    if (drag.restore) {
      // Choose the closest equivalent orientation if the drag spans a full turn.
      yaw = restingYaw + THREE.MathUtils.euclideanModulo(yaw - restingYaw + Math.PI, 2 * Math.PI) - Math.PI;
      returning = true;
    }
    drag = undefined;
    stage.classList.remove('dragging');
    sync();
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stage.addEventListener(event, stopDrag);
  }

  const keyboardRotation = new Map([
    ['ArrowLeft', [-0.18, 0]], ['ArrowRight', [0.18, 0]],
    ['ArrowUp', [0, -0.18]], ['ArrowDown', [0, 0.18]],
  ]);
  stage.addEventListener('keydown', (event) => {
    const rotation = keyboardRotation.get(event.key);
    if (!rotation || contextLost) return;
    event.preventDefault();
    stopReturn();
    rotate(...rotation);
  });

  new ResizeObserver(resize).observe(container);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    sync();
  }).observe(stage);
  document.addEventListener('visibilitychange', sync);
  reducedMotion.addEventListener('change', sync);
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    contextLost = true;
    setAvailable(false);
    sync();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    environment.dispose();
    environment = makeStudio(renderer);
    scene.environment = environment.texture;
    resize();
    sync();
  });
  resize();
}
