import {
  ACESFilmicToneMapping,
  AmbientLight,
  BoxGeometry,
  CanvasTexture,
  Color,
  Fog,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
} from 'three';

const ROWS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
const SEATS_PER_ROW = [10, 10, 10, 12, 12, 12, 12, 8, 8];

function getSeatPosition(seatId) {
  const rowIndex = Math.max(0, ROWS.indexOf(seatId.charAt(0)));
  const seatNumber = Number.parseInt(seatId.slice(1), 10) || 1;
  const seatCount = SEATS_PER_ROW[rowIndex];
  const x = ((seatNumber - 1) / Math.max(seatCount - 1, 1) - 0.5) * 10;

  return { rowIndex, x, z: -9 + rowIndex * 1.7 };
}

function addBox(scene, size, position, material) {
  const mesh = new Mesh(new BoxGeometry(...size), material);
  mesh.position.set(...position);
  scene.add(mesh);
}

function createScreenTexture(logoUrl, onReady) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;

  const drawBackground = () => {
    const grad = ctx.createRadialGradient(512, 256, 40, 512, 256, 560);
    grad.addColorStop(0, '#182038');
    grad.addColorStop(1, '#080b13');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  drawBackground();

  if (!logoUrl) return texture;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    drawBackground();

    const maxW = canvas.width * 0.6;
    const maxH = canvas.height * 0.55;
    const scale = Math.min(maxW / img.width, maxH / img.height);
    const drawW = img.width * scale;
    const drawH = img.height * scale;

    ctx.drawImage(
      img,
      (canvas.width - drawW) / 2,
      (canvas.height - drawH) / 2,
      drawW,
      drawH
    );

    texture.needsUpdate = true;
    onReady?.();
  };
  img.onerror = (err) => {
    console.warn('Could not load screen logo:', err);
  };
  img.src = logoUrl;

  return texture;
}

export function createAuditorium(canvasContainer, seatId, logoUrl = '/logo.svg') {
  const width = canvasContainer.clientWidth;
  const height = canvasContainer.clientHeight;
  const scene = new Scene();
  scene.background = new Color(0x080b13);
  scene.fog = new Fog(0x080b13, 20, 42);

  const camera = new PerspectiveCamera(52, width / height, 0.1, 80);
  const renderer = new WebGLRenderer({
    antialias: false,
    powerPreference: 'low-power',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
  renderer.setSize(width, height);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  canvasContainer.appendChild(renderer.domElement);

  scene.add(new AmbientLight(0xa6b5d4, 1.6));
  const screenLight = new PointLight(0x7489ff, 32, 24, 2);
  screenLight.position.set(0, 5, -12);
  scene.add(screenLight);

  const wallMaterial = new MeshStandardMaterial({ color: 0x151925, roughness: 0.9 });
  const floorMaterial = new MeshStandardMaterial({ color: 0x252733, roughness: 0.95 });
  const stageMaterial = new MeshStandardMaterial({ color: 0x302a37, roughness: 0.8 });
  const frameMaterial = new MeshStandardMaterial({
    color: 0x36394a,
    metalness: 0.25,
    roughness: 0.55,
  });

  const screenTexture = createScreenTexture(logoUrl, () => {
    renderer.render(scene, camera);
  });
  const screenMaterial = new MeshBasicMaterial({ map: screenTexture });

  const floor = new Mesh(new PlaneGeometry(24, 36), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -0.08, -1);
  scene.add(floor);

  addBox(scene, [0.35, 9, 36], [-12, 4.5, -1], wallMaterial);
  addBox(scene, [0.35, 9, 36], [12, 4.5, -1], wallMaterial);
  addBox(scene, [24, 8, 0.5], [0, 4, 16], wallMaterial);
  addBox(scene, [17, 0.65, 2.4], [0, 0.35, -13.1], stageMaterial);
  addBox(scene, [14.5, 7.7, 0.3], [0, 5.2, -14.2], frameMaterial);

  const screen = new Mesh(new PlaneGeometry(13.9, 7.1), screenMaterial);
  screen.position.set(0, 5.2, -14.02);
  scene.add(screen);

  const seatMaterial = new MeshStandardMaterial({
    color: 0x8d2945,
    roughness: 0.72,
    metalness: 0.03,
  });
  const seatCount = SEATS_PER_ROW.reduce((total, count) => total + count, 0);
  const seatMesh = new InstancedMesh(
    new BoxGeometry(0.58, 0.2, 0.62),
    seatMaterial,
    seatCount
  );
  const backMesh = new InstancedMesh(
    new BoxGeometry(0.58, 0.58, 0.16),
    seatMaterial,
    seatCount
  );
  const armMesh = new InstancedMesh(
    new BoxGeometry(0.1, 0.36, 0.48),
    frameMaterial,
    seatCount * 2
  );

  const dummy = new Object3D();
  let seatIndex = 0;
  let armIndex = 0;

  SEATS_PER_ROW.forEach((count, rowIndex) => {
    const rowZ = -9 + rowIndex * 1.7;
    const rowY = rowIndex * 0.16;
    for (let col = 0; col < count; col += 1) {
      const x = (col / Math.max(count - 1, 1) - 0.5) * 10;

      dummy.position.set(x, 0.45 + rowY, rowZ);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      seatMesh.setMatrixAt(seatIndex, dummy.matrix);

      dummy.position.set(x, 0.82 + rowY, rowZ + 0.28);
      dummy.updateMatrix();
      backMesh.setMatrixAt(seatIndex, dummy.matrix);

      [-0.34, 0.34].forEach((offset) => {
        dummy.position.set(x + offset, 0.58 + rowY, rowZ);
        dummy.updateMatrix();
        armMesh.setMatrixAt(armIndex, dummy.matrix);
        armIndex += 1;
      });

      seatIndex += 1;
    }
  });

  scene.add(seatMesh, backMesh, armMesh);

  const view = { scene, camera, renderer };
  renderSeatView(view, seatId);
  return view;
}

export function renderSeatView(view, seatId) {
  const seatPosition = getSeatPosition(seatId);
  view.camera.position.set(
    seatPosition.x,
    1.6 + seatPosition.rowIndex * 0.1,
    seatPosition.z + 0.78
  );
  view.camera.lookAt(0, 4.6, -14);
  view.renderer.render(view.scene, view.camera);
}