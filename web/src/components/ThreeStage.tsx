import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface ThreeStageProps {
  palette: string[];
  isPlaying: boolean;
  isKuralMoment: boolean;
  enabled: boolean;
  onWebGLStatus?: (supported: boolean) => void;
}

function detectWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

export const ThreeStage: React.FC<ThreeStageProps> = ({
  palette,
  isPlaying,
  isKuralMoment,
  enabled,
  onWebGLStatus,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglOk, setWebglOk] = useState<boolean>(() => detectWebGL());

  // Live reactive refs so the 60fps loop updates smoothly without recreating the WebGL context
  const stateRef = useRef({ palette, isPlaying, isKuralMoment });
  useEffect(() => {
    stateRef.current = { palette, isPlaying, isKuralMoment };
  }, [palette, isPlaying, isKuralMoment]);

  useEffect(() => {
    onWebGLStatus?.(webglOk);
  }, [webglOk, onWebGLStatus]);

  useEffect(() => {
    if (!enabled || !webglOk || !mountRef.current) return;

    const container = mountRef.current;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setWebglOk(false);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.z = 16;

    // Warm ambient + golden sunlight
    const ambient = new THREE.AmbientLight(0xfff8e7, 1.35);
    scene.add(ambient);
    const keyLight = new THREE.DirectionalLight(0xffd166, 1.8);
    keyLight.position.set(6, 10, 12);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight(0x118ab2, 2.2, 40);
    rimLight.position.set(-8, -6, 8);
    scene.add(rimLight);

    // Floating 3D Storybook Gems / Origami Stars / Lotus Orbs
    const shapesGroup = new THREE.Group();
    scene.add(shapesGroup);

    const geometries = [
      new THREE.OctahedronGeometry(0.65, 0),
      new THREE.IcosahedronGeometry(0.55, 0),
      new THREE.TorusGeometry(0.52, 0.18, 12, 24),
      new THREE.DodecahedronGeometry(0.48, 0),
    ];

    interface FloatingMesh {
      mesh: THREE.Mesh;
      baseX: number;
      baseY: number;
      baseZ: number;
      speed: number;
      phase: number;
      rotSpeed: number;
      colorIdx: number;
    }

    const floaters: FloatingMesh[] = [];
    for (let i = 0; i < 22; i++) {
      const geo = geometries[i % geometries.length];
      const hex = stateRef.current.palette[i % stateRef.current.palette.length] || '#FFD166';
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(hex),
        roughness: 0.28,
        metalness: 0.18,
        transparent: true,
        opacity: 0.55,
      });
      const mesh = new THREE.Mesh(geo, mat);
      // Place gently around the edges so center content stays super readable
      const angle = (i / 22) * Math.PI * 2;
      const radius = 5.5 + (i % 4) * 2.4;
      const baseX = Math.cos(angle) * radius * 1.35;
      const baseY = Math.sin(angle) * radius * 0.85;
      const baseZ = -4 - (i % 6) * 2.2;
      mesh.position.set(baseX, baseY, baseZ);
      const scale = 0.55 + (i % 5) * 0.18;
      mesh.scale.setScalar(scale);
      shapesGroup.add(mesh);
      floaters.push({
        mesh,
        baseX,
        baseY,
        baseZ,
        speed: 0.4 + (i % 5) * 0.15,
        phase: i * 0.9,
        rotSpeed: 0.003 + (i % 4) * 0.002,
        colorIdx: i,
      });
    }

    // 180 Shimmering Golden Firefly Dust Motes
    const particleCount = 180;
    const positions = new Float32Array(particleCount * 3);
    const speeds = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 34;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 22;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 14 - 4;
      speeds[i] = 0.005 + Math.random() * 0.012;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xffb703,
      size: 0.18,
      transparent: true,
      opacity: 0.72,
    });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    // Subtle pointer parallax
    let targetPointerX = 0;
    let targetPointerY = 0;
    const onPointerMove = (e: PointerEvent) => {
      targetPointerX = (e.clientX / window.innerWidth - 0.5) * 2;
      targetPointerY = -(e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    const clock = new THREE.Clock();
    const tmpColor = new THREE.Color();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const { palette: pal, isPlaying: playing, isKuralMoment: kuralGlow } = stateRef.current;

      // Smooth pointer parallax on camera
      camera.position.x += (targetPointerX * 1.15 - camera.position.x) * 0.035;
      camera.position.y += (targetPointerY * 0.75 - camera.position.y) * 0.035;
      camera.lookAt(0, 0, -4);

      const pulseBoost = kuralGlow ? 1.9 : playing ? 1.35 : 1.0;

      // Animate floating 3D shapes & smoothly morph colors to Kural palette
      for (const f of floaters) {
        f.mesh.position.y = f.baseY + Math.sin(t * f.speed * pulseBoost + f.phase) * 0.75;
        f.mesh.position.x = f.baseX + Math.cos(t * f.speed * 0.6 + f.phase) * 0.45;
        f.mesh.rotation.x += f.rotSpeed * pulseBoost;
        f.mesh.rotation.y += f.rotSpeed * 1.3 * pulseBoost;
        const hex = pal[f.colorIdx % pal.length] || '#FFD166';
        tmpColor.set(hex);
        (f.mesh.material as THREE.MeshStandardMaterial).color.lerp(tmpColor, 0.04);
      }

      // Gently drift golden fireflies upward
      const posAttr = pGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        let y = posAttr.getY(i) + speeds[i] * pulseBoost;
        if (y > 11) y = -11;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
      particles.rotation.y = t * 0.025;
      pMat.size = kuralGlow ? 0.26 : playing ? 0.21 : 0.17;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      geometries.forEach((g) => g.dispose());
      pGeo.dispose();
      pMat.dispose();
      renderer.dispose();
    };
  }, [enabled, webglOk]);

  // Graceful non-WebGL / disabled CSS fallback
  if (!enabled || !webglOk) {
    const c0 = palette[0] || '#FFD166';
    const c1 = palette[1] || '#118AB2';
    const c2 = palette[2] || '#EF476F';
    return (
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 overflow-hidden pointer-events-none transition-all duration-700"
        style={{
          background: `radial-gradient(circle at 12% 18%, ${c0}38 0%, transparent 42%), radial-gradient(circle at 88% 22%, ${c1}2e 0%, transparent 45%), radial-gradient(circle at 75% 86%, ${c2}28 0%, transparent 45%), #FFF8E7`,
        }}
      >
        <div
          className="absolute top-16 left-10 w-36 h-36 rounded-full blur-2xl opacity-45 animate-float-slow"
          style={{ background: c0 }}
        />
        <div
          className="absolute bottom-24 right-12 w-48 h-48 rounded-full blur-3xl opacity-35 animate-float-slow"
          style={{ background: c1 }}
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 pointer-events-none"
      style={{
        background: `radial-gradient(circle at 15% 15%, ${(palette[0] || '#FFD166')}33 0%, transparent 48%), radial-gradient(circle at 85% 80%, ${(palette[1] || '#118AB2')}26 0%, transparent 50%), #FFF8E7`,
      }}
    >
      <div ref={mountRef} className="w-full h-full" />
    </div>
  );
};
