import {
  WebGLRenderer, Scene, OrthographicCamera, Group, BufferGeometry, Float32BufferAttribute,
  Mesh, MeshStandardMaterial, EdgesGeometry, LineSegments, LineBasicMaterial,
  AmbientLight, DirectionalLight, Color, Vector3, DoubleSide
} from "./vendor/three.module.min.js";

const TAU = Math.PI * 2;

function crystalGeometry() {
  const count = 8;
  const rings = [
    {radius: .70, height: 1.28, offset: Math.PI / count},
    {radius: 1.41, height: .33, offset: 0},
    {radius: 1.12, height: -.57, offset: Math.PI / count},
    {radius: .31, height: -1.32, offset: 0}
  ].map(({radius, height, offset}) => Array.from({length: count}, (_, index) => {
    const angle = TAU * index / count + offset;
    return new Vector3(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
  }));

  const positions = [];
  const colors = [];
  const palette = [0x9367e5, 0x6d40ce, 0xbd99ff, 0x8654df, 0xa278e8, 0xdabaff].map((hex) => new Color(hex));
  function face(a, b, c, shade) {
    const normal = new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a));
    const center = new Vector3().addVectors(a, b).add(c);
    const vertices = normal.dot(center) < 0 ? [a, c, b] : [a, b, c];
    const color = palette[shade % palette.length];
    for (const point of vertices) {
      positions.push(point.x, point.y, point.z);
      colors.push(color.r, color.g, color.b);
    }
  }

  for (let index = 0; index < count; index++) {
    const next = (index + 1) % count;
    face(new Vector3(0, 1.28, 0), rings[0][index], rings[0][next], index + 2);
    face(new Vector3(0, -1.32, 0), rings[3][index], rings[3][next], index + 1);
    for (let tier = 0; tier < rings.length - 1; tier++) {
      const [top, bottom] = [rings[tier], rings[tier + 1]];
      face(top[index], bottom[index], top[next], index + tier);
      face(top[next], bottom[index], bottom[next], index + tier + 2);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function mountCore(container, {onLoss}) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", {alpha: true, antialias: true, powerPreference: "low-power"});
  if (!context) return null;
  const renderer = new WebGLRenderer({canvas, context, alpha: true});
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
  container.append(canvas);

  const scene = new Scene();
  const camera = new OrthographicCamera(-2, 2, 2, -2, .1, 25);
  camera.position.set(0, .15, 7);
  camera.lookAt(0, 0, 0);
  const pivot = new Group();
  const core = new Group();
  const gem = crystalGeometry();
  const faces = new MeshStandardMaterial({
    vertexColors: true, flatShading: true, roughness: .48, metalness: .21,
    emissive: 0x482877, emissiveIntensity: .34, side: DoubleSide
  });
  const facets = new Mesh(gem, faces);
  const edges = new EdgesGeometry(gem, 6);
  const traces = new LineBasicMaterial({color: 0xe9c9ff, opacity: .63, transparent: true});
  core.add(facets, new LineSegments(edges, traces));
  core.rotation.z = -.21;
  pivot.add(core);

  const ambient = new AmbientLight(0xd0b7ff, 2.0);
  const key = new DirectionalLight(0xffe6ff, 3.2);
  key.position.set(-3, 5, 5);
  const rim = new DirectionalLight(0x8966ff, 2.3);
  rim.position.set(4, -2, -3);
  scene.add(pivot, ambient, key, rim);

  const tilt = {x: 0, y: 0, scroll: 0};
  let raf = 0;
  let previousTime;
  let elapsed = 0;

  function resize() {
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const aspect = width / height;
    const halfHeight = Math.max(1.86, 1.55 / aspect);
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    renderer.render(scene, camera);
  }

  function tick(time) {
    if (previousTime !== undefined) elapsed += Math.min(time - previousTime, 50) / 1000;
    previousTime = time;
    pivot.rotation.x = .27 + tilt.x + tilt.scroll * .18;
    pivot.rotation.y = .30 + elapsed * .20 + tilt.y + tilt.scroll * .40;
    pivot.position.y = Math.sin(elapsed * 1.25) * .065;
    renderer.render(scene, camera);
    raf = requestAnimationFrame(tick);
  }

  function pause() {
    cancelAnimationFrame(raf);
    raf = 0;
    previousTime = undefined;
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  function destroy() {
    pause();
    resizeObserver.disconnect();
    canvas.removeEventListener("webglcontextlost", onLoss);
    gem.dispose();
    edges.dispose();
    faces.dispose();
    traces.dispose();
    renderer.dispose();
    canvas.remove();
  }
  canvas.addEventListener("webglcontextlost", onLoss);
  resize();
  return {
    tilt, pause, destroy,
    play() { if (!raf) raf = requestAnimationFrame(tick); }
  };
}
