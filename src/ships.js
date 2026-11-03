import * as THREE from 'three';
// Naves procedurales low-poly con bordes de neón. Morro hacia +Z.
function tri(w, l, t = 0.15) {
  const s = new THREE.Shape(); s.moveTo(0, l * 0.5); s.lineTo(w, -l * 0.5); s.lineTo(0, -l * 0.35); s.lineTo(0, l * 0.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false });
  g.rotateX(Math.PI / 2); return g; // ahora en plano XZ, x>0, z = largo
}
export function buildShip(spec, lowQ = false) {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: 0x1a1f3a, metalness: 0.8, roughness: 0.32, emissive: spec.c2, emissiveIntensity: 0.06 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0b0d1a, metalness: 0.6, roughness: 0.5 });
  const glow = new THREE.MeshBasicMaterial({ color: spec.c1 });
  const glow2 = new THREE.MeshBasicMaterial({ color: spec.c2 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x113355, metalness: 1, roughness: 0.05, emissive: spec.c1, emissiveIntensity: 0.25 });
  const parts = [];
  const add = (geo, mat, x = 0, y = 0, z = 0, edges = true, sx = 1) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.x = sx; g.add(m);
    if (edges && !lowQ) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), new THREE.LineBasicMaterial({ color: spec.c1 })); e.position.copy(m.position); e.scale.x = sx; g.add(e); }
    parts.push(m); return m;
  };
  const cone = (r, l, seg = 6) => { const c = new THREE.ConeGeometry(r, l, seg); c.rotateX(Math.PI / 2); return c; };
  const thr = []; // posiciones de propulsores
  switch (spec.geo) {
    case 'interceptor':
      add(cone(0.55, 4.2), body, 0, 0, 0.4); add(tri(2.2, 2.6), body, 0.3, -0.1, -0.6); add(tri(2.2, 2.6), body, -0.3, -0.1, -0.6, true, -1);
      add(new THREE.BoxGeometry(0.1, 0.8, 1.2), glow2, 0, 0.5, -1.3, false); add(new THREE.SphereGeometry(0.38, 8, 6), glass, 0, 0.3, 0.6, false).scale.set(0.8, 0.6, 1.6);
      thr.push([0.45, 0, -1.7], [-0.45, 0, -1.7]); break;
    case 'delta':
      add(tri(2.8, 4.4, 0.25), body, 0, 0, 0); add(tri(2.8, 4.4, 0.25), body, 0, 0, 0, true, -1);
      add(new THREE.SphereGeometry(0.45, 8, 6), glass, 0, 0.25, 0.4, false).scale.set(0.9, 0.5, 2);
      add(new THREE.BoxGeometry(0.08, 0.08, 4), glow, 1.2, 0.06, -0.6, false).rotation.y = 0.5; add(new THREE.BoxGeometry(0.08, 0.08, 4), glow, -1.2, 0.06, -0.6, false).rotation.y = -0.5;
      thr.push([0.6, 0.1, -1.9], [-0.6, 0.1, -1.9]); break;
    case 'cruiser':
      add(new THREE.BoxGeometry(1.6, 0.8, 3.6), body, 0, 0, 0); add(cone(0.8, 1.4, 4), body, 0, 0, 2.4).rotation.z = Math.PI / 4;
      for (const sx of [1, -1]) { const c = new THREE.CylinderGeometry(0.42, 0.5, 3.4, 8); c.rotateX(Math.PI / 2); add(c, dark, 1.35 * sx, -0.1, -0.2); add(new THREE.BoxGeometry(0.06, 0.06, 3.2), glow2, 1.35 * sx, 0.38, -0.2, false); }
      add(new THREE.BoxGeometry(0.9, 0.35, 1.0), glass, 0, 0.55, 0.6, false);
      thr.push([1.35, -0.1, -2], [-1.35, -0.1, -2], [0, 0, -1.9]); break;
    case 'twin':
      for (const sx of [1, -1]) { add(cone(0.42, 4.6, 6), body, 0.85 * sx, 0, 0.3); add(new THREE.BoxGeometry(0.06, 0.06, 3.6), glow, 0.85 * sx, 0.36, 0, false); }
      add(new THREE.BoxGeometry(1.7, 0.12, 1.2), body, 0, 0, -0.5); add(new THREE.SphereGeometry(0.35, 8, 6), glass, 0, 0.2, -0.2, false).scale.set(1, 0.6, 1.6);
      add(tri(1.0, 1.6), body, 1.2, 0, -1.2); add(tri(1.0, 1.6), body, -1.2, 0, -1.2, true, -1);
      thr.push([0.85, 0, -2], [-0.85, 0, -2]); break;
    default: { // orbital
      add(new THREE.OctahedronGeometry(1, 0), body, 0, 0, 0.3).scale.set(0.8, 0.45, 2.2);
      const ring = new THREE.TorusGeometry(1.6, 0.12, 6, 24); ring.rotateX(Math.PI / 2); add(ring, glow, 0, 0, -0.3, false);
      add(new THREE.SphereGeometry(0.32, 8, 6), glass, 0, 0.3, 0.8, false).scale.set(1, 0.6, 1.6);
      add(tri(1.2, 1.8), body, 0.5, 0, -0.8); add(tri(1.2, 1.8), body, -0.5, 0, -0.8, true, -1);
      thr.push([0.4, 0, -1.9], [-0.4, 0, -1.9]);
    }
  }
  // Propulsores de plasma (llamas aditivas)
  const flameMat = new THREE.MeshBasicMaterial({ color: spec.c1, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const flames = [];
  for (const [x, y, z] of thr) {
    const f = new THREE.Mesh(cone(0.32, 2.2, 8), flameMat); f.rotation.x = Math.PI; f.position.set(x, y, z - 1); g.add(f); flames.push(f);
    const c = new THREE.Mesh(new THREE.CircleGeometry(0.26, 10), coreMat); c.rotation.y = Math.PI; c.position.set(x, y, z + 0.08); g.add(c);
  }
  // Brillo inferior de levitación
  const hov = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4.4), new THREE.MeshBasicMaterial({ color: spec.c1, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false }));
  hov.rotation.x = -Math.PI / 2; hov.position.y = -0.55; g.add(hov);
  // Escudo cuántico
  const shield = new THREE.Mesh(new THREE.SphereGeometry(2.8, 16, 12), new THREE.MeshBasicMaterial({ color: 0xb388ff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, wireframe: true }));
  shield.scale.set(1, 0.6, 1.2); shield.visible = false; g.add(shield);
  const model = new THREE.Group(); model.add(g);
  model.userData = { inner: g, flames, shield, thr };
  return model;
}
