// Escena three.js del trofeo. Se carga aparte (lazy) para no pesar en el resto de la web.
import type { MotionValue } from 'motion/react';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

interface Props {
  /** Progreso del scroll de la sección (0 → 1): una vuelta completa. */
  progress: MotionValue<number>;
  onReady?: () => void;
  onError?: () => void;
}

/** Pasa la geometría a coordenadas reales (sin cuantizar) para calcular bien las normales. */
function bake(mesh: THREE.Mesh) {
  mesh.updateWorldMatrix(true, false);
  const g = mesh.geometry.clone();
  const p = g.attributes.position;
  const arr = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) arr.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3);
  g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  g.applyMatrix4(mesh.matrixWorld);
  return g;
}

export default function Trophy3DScene({ progress, onReady, onError }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const cb = useRef({ onReady, onError });
  cb.current = { onReady, onError };

  useEffect(() => {
    const onReady = () => cb.current.onReady?.();
    const onError = () => cb.current.onError?.();
    const el = host.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      onError();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    el.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    scene.environment = env;

    // Luz cálida principal y un contraluz para que brille el contorno
    const key = new THREE.DirectionalLight(0xfff1d6, 2.2);
    key.position.set(2.5, 3, 3);
    const rim = new THREE.DirectionalLight(0xd9c2ff, 1.6);
    rim.position.set(-3, 1.5, -3);
    scene.add(key, rim, new THREE.AmbientLight(0xffffff, 0.15));

    const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
    const pivot = new THREE.Group();
    scene.add(pivot);

    const gold = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color().setRGB(1.0, 0.7, 0.28, THREE.LinearSRGBColorSpace),
      metalness: 1,
      roughness: 0.16,
      envMapIntensity: 1.25,
    });
    const lacquer = new THREE.MeshPhysicalMaterial({ color: 0x0b0b0d, metalness: 0, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12 });

    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    let disposed = false;
    loader.load(
      // en desarrollo se puede probar otro modelo con ?trofeo=/ruta.glb
      (import.meta.env.DEV && new URLSearchParams(location.search).get('trofeo')) || '/models/trofeo.glb',
      async (gltf) => {
        if (disposed) return;
        const model = new THREE.Group();
        // La figura dorada sale del modelo generado; la peana la construimos limpia con sus medidas
        gltf.scene.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          const g = bake(m);
          g.computeVertexNormals(); // figura suave
          model.add(new THREE.Mesh(g, gold));
        });
        const bb = gltf.scene.userData.base as { min: number[]; max: number[] } | undefined;
        const base = bb ? new THREE.Box3(new THREE.Vector3(...bb.min), new THREE.Vector3(...bb.max)) : null;

        if (base) {
          const b = base as THREE.Box3;
          const H = b.max.y - b.min.y;
          const W = b.max.x - b.min.x;
          const D = b.max.z - b.min.z;
          const cx = (b.max.x + b.min.x) / 2;
          const cz = (b.max.z + b.min.z) / 2;
          // Zócalo ancho abajo y bloque encima, como la peana de la imagen
          const lipH = H * 0.2;
          const lip = new THREE.Mesh(new RoundedBoxGeometry(W, lipH, D, 4, lipH * 0.3), lacquer);
          lip.position.set(cx, b.min.y + lipH / 2, cz);
          const bw = W * 0.83, bd = D * 0.83, bh = H - lipH + 0.01;
          const block = new THREE.Mesh(new RoundedBoxGeometry(bw, bh, bd, 4, 0.018), lacquer);
          block.position.set(cx, b.min.y + lipH - 0.01 + bh / 2, cz);
          model.add(lip, block);

          // Placa «Winner» en la cara frontal
          const tex = await new THREE.TextureLoader().loadAsync('/models/placa.webp');
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
          const pw = Math.min(bw * 0.78, bh * 0.62 * (428 / 248));
          const ph = pw * (248 / 428);
          const plaque = new THREE.Mesh(
            new THREE.PlaneGeometry(pw, ph),
            new THREE.MeshPhysicalMaterial({ map: tex, metalness: 0.6, roughness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.2 }),
          );
          plaque.position.set(cx, block.position.y + bh * 0.04, cz + bd / 2 + 0.002);
          model.add(plaque);
        }

        // Centra y encuadra
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        model.position.sub(center);
        pivot.add(model);
        const dist = (size.y / 2) * 1.08 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        camera.position.set(0, size.y * 0.08, dist);
        camera.lookAt(0, 0, 0);
        onReady();
      },
      undefined,
      () => onError(),
    );

    const resize = () => {
      const { width, height } = el.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    // Solo se dibuja mientras se ve
    let visible = false;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { rootMargin: '100px' });
    io.observe(el);

    let raf = 0;
    let angle = (progress.get() - 0.5) * Math.PI * 2;
    const t0 = performance.now();
    let last = t0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      if (!visible) return;
      // Una vuelta completa a lo largo de la sección; de frente justo en el centro
      const target = (progress.get() - 0.5) * Math.PI * 2;
      angle += (target - angle) * Math.min(1, dt * 8);
      pivot.rotation.y = angle;
      pivot.position.y = Math.sin(((now - t0) / 1000) * 1.2) * 0.015;
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mt) => {
            (mt as THREE.MeshStandardMaterial).map?.dispose();
            mt.dispose();
          });
        }
      });
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [progress]);

  return <div ref={host} className="h-full w-full" />;
}
