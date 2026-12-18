// Wedding garden (ported from the arch.html prototype): wall + arched door, rose-arch passage, parterre garden,
// pavilion with the portrait the camera docks onto. backdrop.mjs renders it.
import * as THREE from "three";
import * as BufferGeometryUtils from "three/addons/utils/BufferGeometryUtils.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createTree, createTreeLODChain, bakeImpostorAsync, createImpostor } from "./vendor/threejs-tree-gen/src/index.js";
import { monotoneCurve } from "./curve.mjs";

export async function createGarden(renderer) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xedcaa2, 16, 46);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;

  const hemi = new THREE.HemisphereLight(0xfff1d8, 0x6d4c30, 0.34);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffd9a6, 2.3);
  sun.position.set(6, 11, 15);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -14;
  sun.shadow.camera.right = 14;
  sun.shadow.camera.top = 14;
  sun.shadow.camera.bottom = -10;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 45;
  sun.shadow.bias = -0.0004;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xffd2b0, 0.18);
  fill.position.set(-5, 3, 4);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffc27a, 0.75);
  rim.position.set(1, 5, -6);
  scene.add(rim);

  let seed = 20270731;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  function normalFromCanvas(src, strength = 2) {
    const w = src.width, h = src.height;
    const sc = src.getContext("2d").getImageData(0, 0, w, h).data;
    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    const oc = out.getContext("2d");
    const img = oc.createImageData(w, h);
    const od = img.data;
    const lum = (x, y) => {
      const i = (((y + h) % h) * w + ((x + w) % w)) * 4;
      return (sc[i] * 0.299 + sc[i + 1] * 0.587 + sc[i + 2] * 0.114) / 255;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = (lum(x + 1, y) - lum(x - 1, y)) * strength;
        const dy = (lum(x, y + 1) - lum(x, y - 1)) * strength;
        const nx = -dx, ny = dy, len = Math.hypot(nx, ny, 1);
        const i = (y * w + x) * 4;
        od[i] = ((nx / len) * 0.5 + 0.5) * 255;
        od[i + 1] = ((ny / len) * 0.5 + 0.5) * 255;
        od[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
        od[i + 3] = 255;
      }
    }
    oc.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(out);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  // ---- Ground: stone slab path, pavilion plaza, layered lawn ----
  function makePaverCanvas() {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const x = c.getContext("2d");
    x.fillStyle = "#6a5a45";
    x.fillRect(0, 0, 512, 512);
    let s = 17;
    const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const rows = 6;
    const rh = 512 / rows;
    for (let row = 0; row < rows; row++) {
      let cx = row % 2 ? -90 : 0;
      while (cx < 512) {
        const w = 112 + r() * 108;
        const tone = 178 + Math.floor(r() * 32);
        const warm = Math.floor(r() * 14);
        const g = x.createLinearGradient(cx, row * rh, cx + w, row * rh + rh);
        g.addColorStop(0, `rgb(${tone + 16 + warm}, ${tone + 4}, ${tone - 20})`);
        g.addColorStop(1, `rgb(${tone + 2}, ${tone - 8}, ${tone - 30})`);
        x.fillStyle = g;
        x.beginPath();
        x.roundRect(cx + 3, row * rh + 3, w - 6, rh - 6, 5);
        x.fill();
        x.strokeStyle = "rgba(255, 248, 232, .32)";
        x.lineWidth = 2;
        x.beginPath();
        x.moveTo(cx + 7, row * rh + rh - 7);
        x.lineTo(cx + 7, row * rh + 7);
        x.lineTo(cx + w - 7, row * rh + 7);
        x.stroke();
        x.strokeStyle = "rgba(54, 42, 28, .42)";
        x.beginPath();
        x.moveTo(cx + w - 7, row * rh + 7);
        x.lineTo(cx + w - 7, row * rh + rh - 7);
        x.lineTo(cx + 7, row * rh + rh - 7);
        x.stroke();
        for (let i = 0; i < 16; i++) {
          x.fillStyle = r() > 0.5 ? `rgba(250,240,220,${(0.05 + r() * 0.09).toFixed(2)})` : `rgba(96,80,58,${(0.05 + r() * 0.1).toFixed(2)})`;
          x.beginPath();
          x.ellipse(cx + 8 + r() * (w - 16), row * rh + 8 + r() * (rh - 16), 4 + r() * 16, 3 + r() * 9, r() * 3, 0, 7);
          x.fill();
        }
        for (let i = 0; i < 26; i++) {
          x.fillStyle = r() > 0.5 ? "rgba(255,250,236,.14)" : "rgba(52,40,26,.14)";
          x.fillRect(cx + 4 + r() * (w - 8), row * rh + 4 + r() * (rh - 8), 1 + r() * 2, 1 + r() * 2);
        }
        cx += w;
      }
    }
    return c;
  }
  const floorCanvas = makePaverCanvas();
  const tileTex = new THREE.CanvasTexture(floorCanvas);
  tileTex.colorSpace = THREE.SRGBColorSpace;
  tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
  const tileNormalBase = normalFromCanvas(floorCanvas, 2.6);

  function makeLawnCanvas() {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const x = c.getContext("2d");
    let s = 31;
    const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    x.fillStyle = "#546f3c";
    x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 46; i++) {
      x.fillStyle = r() > 0.5 ? `rgba(126, 156, 84, ${(0.08 + r() * 0.1).toFixed(2)})` : `rgba(50, 72, 34, ${(0.08 + r() * 0.12).toFixed(2)})`;
      x.beginPath();
      x.ellipse(r() * 512, r() * 512, 30 + r() * 90, 22 + r() * 60, r() * 3, 0, 7);
      x.fill();
    }
    for (let i = 0; i < 9000; i++) {
      const px = r() * 512, py = r() * 512;
      const shade = r();
      x.strokeStyle = shade > 0.72 ? `rgba(168, 192, 112, ${(0.25 + r() * 0.3).toFixed(2)})` : shade > 0.35 ? `rgba(96, 128, 62, ${(0.25 + r() * 0.3).toFixed(2)})` : `rgba(44, 66, 30, ${(0.22 + r() * 0.3).toFixed(2)})`;
      x.lineWidth = 0.8 + r() * 0.8;
      const len = 3 + r() * 5;
      const lean = (r() - 0.5) * 2.4;
      x.beginPath();
      x.moveTo(px, py);
      x.lineTo(px + lean, py - len);
      x.stroke();
    }
    for (let i = 0; i < 160; i++) {
      x.fillStyle = `rgba(176, 198, 124, ${(0.25 + r() * 0.25).toFixed(2)})`;
      x.beginPath();
      x.arc(r() * 512, r() * 512, 1 + r() * 1.6, 0, 7);
      x.fill();
    }
    return c;
  }
  const lawnCanvas = makeLawnCanvas();
  const lawnTex = new THREE.CanvasTexture(lawnCanvas);
  lawnTex.colorSpace = THREE.SRGBColorSpace;
  lawnTex.wrapS = lawnTex.wrapT = THREE.RepeatWrapping;
  lawnTex.repeat.set(26, 26);
  const lawnNormal = normalFromCanvas(lawnCanvas, 1.8);
  lawnNormal.repeat.set(26, 26);
  const lawn = new THREE.Mesh(
    new THREE.CircleGeometry(34, 64),
    new THREE.MeshStandardMaterial({ map: lawnTex, normalMap: lawnNormal, normalScale: new THREE.Vector2(0.9, 0.9), color: 0xffffff, roughness: 1, metalness: 0, envMapIntensity: 0.12 })
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.y = -0.02;
  lawn.receiveShadow = true;
  scene.add(lawn);

  const pathTex = tileTex.clone();
  pathTex.needsUpdate = true;
  pathTex.repeat.set(2.2, 13);
  const pathNormal = tileNormalBase.clone();
  pathNormal.needsUpdate = true;
  pathNormal.repeat.set(2.2, 13);
  const path = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 24.6),
    new THREE.MeshStandardMaterial({ map: pathTex, normalMap: pathNormal, normalScale: new THREE.Vector2(1.1, 1.1), color: 0xffffff, roughness: 0.62, metalness: 0.04, envMapIntensity: 0.45 })
  );
  path.rotation.x = -Math.PI / 2;
  path.position.set(0, 0.004, 0.6);
  path.receiveShadow = true;
  scene.add(path);

  const plazaTex = tileTex.clone();
  plazaTex.needsUpdate = true;
  plazaTex.repeat.set(5.5, 5.5);
  const plazaNormal = tileNormalBase.clone();
  plazaNormal.needsUpdate = true;
  plazaNormal.repeat.set(5.5, 5.5);
  const plaza = new THREE.Mesh(
    new THREE.CircleGeometry(6.2, 56),
    new THREE.MeshStandardMaterial({ map: plazaTex, normalMap: plazaNormal, normalScale: new THREE.Vector2(1.1, 1.1), color: 0xffffff, roughness: 0.62, metalness: 0.04, envMapIntensity: 0.45 })
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(0, 0.006, -14);
  plaza.receiveShadow = true;
  scene.add(plaza);

  // ---- Rough garden layout blockout (zones P0-P4) ----
  const layout = new THREE.Group();
  scene.add(layout);
  const lGold = new THREE.MeshStandardMaterial({ color: 0xd7bb8a, metalness: 0.22, roughness: 0.52, envMapIntensity: 0.55 });
  const lGlass = new THREE.MeshPhysicalMaterial({ color: 0xd8e6ea, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false });
  const lCream = new THREE.MeshStandardMaterial({ color: 0xf4e7d4, roughness: 0.8 });
  const lWater = new THREE.MeshStandardMaterial({ color: 0xa9d4e0, roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.75 });
  function lBox(w, h, d, x, y, z, m) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; layout.add(o); return o; }
  function lCyl(rt, rb, h, x, y, z, m, seg = 24) { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; layout.add(o); return o; }

  // P0 tall garden wall (z 9.5) with arched doorway + large arched champagne doors, 5m before the rose arch (z 4.47)
  const WALL_Z = 9.5;
  const HW = 1.32;
  const SPRING_Y = 2.9;
  const WALL_H = 5.6;
  const WALL_HALF = 10.5;
  const WALL_T = 0.34;
  function makeStoneTexture() {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const x = c.getContext("2d");
    x.fillStyle = "#5f5240";
    x.fillRect(0, 0, 512, 512);
    let s = 7;
    const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const rows = 5;
    const rh = 512 / rows;
    for (let row = 0; row < rows; row++) {
      let cx = row % 2 ? -70 : 0;
      while (cx < 512) {
        const w = 86 + r() * 120;
        const tone = 138 + Math.floor(r() * 40);
        const g = x.createLinearGradient(cx, row * rh, cx, row * rh + rh);
        g.addColorStop(0, `rgb(${tone + 18}, ${tone + 4}, ${tone - 22})`);
        g.addColorStop(1, `rgb(${tone - 6}, ${tone - 16}, ${tone - 36})`);
        x.fillStyle = g;
        x.fillRect(cx + 3, row * rh + 3, w - 6, rh - 6);
        x.fillStyle = "rgba(255, 248, 232, .18)";
        x.fillRect(cx + 3, row * rh + 3, w - 6, 4);
        x.fillStyle = "rgba(50, 38, 24, .22)";
        x.fillRect(cx + 3, row * rh + rh - 8, w - 6, 5);
        for (let i = 0; i < 16; i++) {
          x.fillStyle = `rgba(${r() > 0.5 ? "250,240,220" : "92,74,50"}, ${(0.05 + r() * 0.12).toFixed(2)})`;
          x.beginPath();
          x.ellipse(cx + r() * w, row * rh + r() * rh, 4 + r() * 16, 3 + r() * 10, r() * 3, 0, 7);
          x.fill();
        }
        if (r() > 0.72) {
          x.strokeStyle = "rgba(52,40,26,.4)";
          x.lineWidth = 1.5;
          x.beginPath();
          let px = cx + 10 + r() * (w - 20), py = row * rh + 6;
          x.moveTo(px, py);
          for (let k = 0; k < 5; k++) {
            px += (r() - 0.5) * 16;
            py += rh / 5;
            x.lineTo(px, py);
          }
          x.stroke();
        }
        cx += w;
      }
    }
    for (let i = 0; i < 18; i++) {
      const sx = r() * 512;
      const hh = 150 + r() * 220;
      const g2 = x.createLinearGradient(0, 0, 0, hh);
      g2.addColorStop(0, "rgba(66,54,38,.22)");
      g2.addColorStop(1, "rgba(66,54,38,0)");
      x.fillStyle = g2;
      x.fillRect(sx, 0, 6 + r() * 18, hh);
    }
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(0.3, 0.3);
    const normal = normalFromCanvas(c, 2.4);
    normal.repeat.set(0.3, 0.3);
    return { map, normal };
  }
  function makeStoneBlockTexture() {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const x = c.getContext("2d");
    x.fillStyle = "#b09c7d";
    x.fillRect(0, 0, 256, 256);
    let s = 23;
    const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 110; i++) {
      const light = r() > 0.48;
      x.fillStyle = light ? `rgba(246,236,214,${(0.06 + r() * 0.1).toFixed(2)})` : `rgba(84,70,48,${(0.06 + r() * 0.11).toFixed(2)})`;
      x.beginPath();
      x.ellipse(r() * 256, r() * 256, 8 + r() * 30, 5 + r() * 18, r() * 3, 0, 7);
      x.fill();
    }
    for (let i = 0; i < 1100; i++) {
      x.fillStyle = r() > 0.5 ? "rgba(255,250,236,.13)" : "rgba(54,42,26,.13)";
      x.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2);
    }
    x.strokeStyle = "rgba(70,56,38,.34)";
    x.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) {
      x.beginPath();
      let px = r() * 256;
      x.moveTo(px, 0);
      for (let k = 0; k < 8; k++) {
        px += (r() - 0.5) * 30;
        x.lineTo(px, (k + 1) * 32);
      }
      x.stroke();
    }
    const edge = (x0, y0, x1, y1, rx, ry) => {
      const g = x.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, "rgba(50,38,24,.36)");
      g.addColorStop(1, "rgba(50,38,24,0)");
      x.fillStyle = g;
      x.fillRect(rx, ry, x0 === x1 ? 18 : 256, x0 === x1 ? 256 : 18);
    };
    edge(0, 0, 18, 0, 0, 0);
    edge(256, 0, 238, 0, 238, 0);
    edge(0, 0, 0, 18, 0, 0);
    edge(0, 256, 0, 238, 0, 238);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const normal = normalFromCanvas(c, 2.2);
    return { map, normal };
  }
  function makeCarvedReliefTexture() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 384;
    const x = c.getContext("2d");
    x.fillStyle = "#383838";
    x.fillRect(0, 0, 512, 384);
    x.lineCap = "round";
    x.lineJoin = "round";
    const W = 512, H = 384, cx = W / 2, cy = H / 2;
    x.strokeStyle = "#b8b8b8";
    x.lineWidth = 10;
    x.strokeRect(14, 14, W - 28, H - 28);
    x.strokeStyle = "#6e6e6e";
    x.lineWidth = 3;
    x.strokeRect(28, 28, W - 56, H - 56);
    x.save();
    x.translate(cx, cy);
    x.strokeStyle = "#c6c6c6";
    x.lineWidth = 9;
    for (const m of [1, -1]) {
      x.save();
      x.scale(m, 1);
      x.beginPath();
      x.moveTo(54, 0);
      x.bezierCurveTo(98, -46, 172, -52, 190, -14);
      x.bezierCurveTo(200, 8, 178, 28, 156, 17);
      x.bezierCurveTo(138, 8, 140, -12, 154, -10);
      x.stroke();
      x.beginPath();
      x.moveTo(98, -32);
      x.bezierCurveTo(114, -88, 154, -106, 184, -94);
      x.stroke();
      x.beginPath();
      x.moveTo(72, 16);
      x.bezierCurveTo(94, 58, 138, 68, 168, 54);
      x.stroke();
      x.fillStyle = "#d6d6d6";
      for (const [lx, ly, rot, len] of [[130, -66, -0.9, 26], [164, -88, -0.6, 22], [112, 44, 0.8, 22], [148, 62, 0.55, 20], [190, -34, -0.35, 20], [66, -40, -0.95, 18]]) {
        x.save();
        x.translate(lx, ly);
        x.rotate(rot);
        x.beginPath();
        x.ellipse(0, 0, len, 8, 0, 0, Math.PI * 2);
        x.fill();
        x.restore();
      }
      x.restore();
    }
    x.restore();
    x.fillStyle = "#dadada";
    for (let i = 0; i < 8; i++) {
      x.save();
      x.translate(cx, cy);
      x.rotate((i / 8) * Math.PI * 2);
      x.beginPath();
      x.ellipse(36, 0, 26, 13, 0, 0, Math.PI * 2);
      x.fill();
      x.restore();
    }
    x.fillStyle = "#ececec";
    x.beginPath();
    x.arc(cx, cy, 20, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = "#aeaeae";
    x.beginPath();
    x.arc(cx, cy, 8, 0, Math.PI * 2);
    x.fill();
    for (const sy of [-1, 1]) {
      x.fillStyle = "#cfcfcf";
      for (let i = -2; i <= 2; i++) {
        x.save();
        x.translate(cx + i * 16, cy + sy * 132);
        x.rotate(sy * (Math.PI / 2) + i * 0.28);
        x.beginPath();
        x.ellipse(0, -22, 8, 24, 0, 0, Math.PI * 2);
        x.fill();
        x.restore();
      }
    }
    for (const [qx, qy] of [[62, 52], [W - 62, 52], [62, H - 52], [W - 62, H - 52]]) {
      x.fillStyle = "#c2c2c2";
      for (let i = 0; i < 6; i++) {
        x.save();
        x.translate(qx, qy);
        x.rotate((i / 6) * Math.PI * 2);
        x.beginPath();
        x.ellipse(13, 0, 10, 5, 0, 0, Math.PI * 2);
        x.fill();
        x.restore();
      }
      x.fillStyle = "#e2e2e2";
      x.beginPath();
      x.arc(qx, qy, 6, 0, Math.PI * 2);
      x.fill();
    }
    const t = normalFromCanvas(c, 3.0);
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  }
  function makeKeystoneReliefTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 320;
    const x = c.getContext("2d");
    x.fillStyle = "#343434";
    x.fillRect(0, 0, 256, 320);
    x.lineCap = "round";
    x.lineJoin = "round";
    const cx = 128, cy = 152;
    x.strokeStyle = "#a4a4a4";
    x.lineWidth = 12;
    x.strokeRect(10, 10, 236, 300);
    x.strokeStyle = "#6c6c6c";
    x.lineWidth = 4;
    x.strokeRect(24, 24, 208, 272);
    x.strokeStyle = "#c6c6c6";
    x.lineWidth = 10;
    for (const m of [1, -1]) {
      x.save();
      x.translate(cx, cy + 36);
      x.scale(m, 1);
      x.beginPath();
      x.moveTo(16, 24);
      x.bezierCurveTo(40, 62, 80, 64, 90, 30);
      x.bezierCurveTo(96, 10, 74, 2, 62, 14);
      x.bezierCurveTo(54, 24, 60, 34, 70, 30);
      x.stroke();
      x.beginPath();
      x.moveTo(10, -24);
      x.bezierCurveTo(30, -66, 62, -80, 84, -64);
      x.stroke();
      x.fillStyle = "#d8d8d8";
      for (const [lx, ly, rot, len] of [[46, -60, -0.7, 18], [78, -72, -0.4, 16], [72, 54, 0.5, 14]]) {
        x.save();
        x.translate(lx, ly);
        x.rotate(rot);
        x.beginPath();
        x.ellipse(0, 0, len, 6, 0, 0, Math.PI * 2);
        x.fill();
        x.restore();
      }
      x.restore();
    }
    x.strokeStyle = "#d2d2d2";
    x.lineWidth = 11;
    x.beginPath();
    x.arc(cx, cy, 44, 0, Math.PI * 2);
    x.stroke();
    x.fillStyle = "#dddddd";
    for (let i = 0; i < 8; i++) {
      x.save();
      x.translate(cx, cy);
      x.rotate((i / 8) * Math.PI * 2);
      x.beginPath();
      x.ellipse(22, 0, 16, 8, 0, 0, Math.PI * 2);
      x.fill();
      x.restore();
    }
    x.fillStyle = "#f2f2f2";
    x.beginPath();
    x.arc(cx, cy, 12, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = "#888888";
    x.beginPath();
    x.arc(cx, cy, 5, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = "#cacaca";
    for (let i = -2; i <= 2; i++) {
      x.save();
      x.translate(cx + i * 14, 58);
      x.rotate(i * 0.3);
      x.beginPath();
      x.ellipse(0, -18, 7, 22, 0, 0, Math.PI * 2);
      x.fill();
      x.restore();
    }
    const t = normalFromCanvas(c, 3.2);
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  }
  function makeWoodCanvas() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 1024;
    const x = c.getContext("2d");
    let s = 41;
    const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const planks = 8;
    const pw = 512 / planks;
    x.fillStyle = "#2c1a0c";
    x.fillRect(0, 0, 512, 1024);
    for (let p = 0; p < planks; p++) {
      const x0 = p * pw + 1.5, w = pw - 3;
      const shift = Math.floor(r() * 30) - 15;
      const g = x.createLinearGradient(x0, 0, x0 + w, 0);
      g.addColorStop(0, `rgb(${98 + shift}, ${62 + shift * 0.7}, ${31 + shift * 0.4})`);
      g.addColorStop(0.5, `rgb(${112 + shift}, ${72 + shift * 0.7}, ${36 + shift * 0.4})`);
      g.addColorStop(1, `rgb(${92 + shift}, ${58 + shift * 0.7}, ${28 + shift * 0.4})`);
      x.fillStyle = g;
      x.fillRect(x0, 0, w, 1024);
      x.fillStyle = "rgba(190,140,80,.35)";
      x.fillRect(x0 + w, 0, 1.5, 1024);
      for (let i = 0; i < 38; i++) {
        const gx = x0 + 2 + r() * (w - 4);
        const dark = r() > 0.45;
        x.strokeStyle = dark ? `rgba(46,28,12,${(0.08 + r() * 0.16).toFixed(2)})` : `rgba(168,118,64,${(0.06 + r() * 0.12).toFixed(2)})`;
        x.lineWidth = 0.6 + r() * 1.4;
        const wob = 1.2 + r() * 2.6;
        const ph = r() * 6.28, fr = 0.004 + r() * 0.006;
        x.beginPath();
        for (let y = 0; y <= 1024; y += 32) {
          const xx = gx + Math.sin(y * fr + ph) * wob;
          if (y === 0) x.moveTo(xx, y); else x.lineTo(xx, y);
        }
        x.stroke();
      }
      if (r() > 0.55) {
        const ky = 180 + r() * 660;
        const kx = x0 + w * (0.3 + r() * 0.4);
        x.strokeStyle = "rgba(46,28,12,.16)";
        x.lineWidth = 1.1;
        for (let k = 0; k < 5; k++) {
          x.beginPath();
          x.ellipse(kx, ky, 4 + k * 5.5, 18 + k * 22, 0, 0, Math.PI * 2);
          x.stroke();
        }
        x.fillStyle = "rgba(34,20,8,.55)";
        x.beginPath();
        x.ellipse(kx, ky, 4.5, 7, 0, 0, 7);
        x.fill();
      }
    }
    return c;
  }
  const woodCanvas = makeWoodCanvas();
  const woodTexSlab = new THREE.CanvasTexture(woodCanvas);
  woodTexSlab.colorSpace = THREE.SRGBColorSpace;
  woodTexSlab.wrapS = woodTexSlab.wrapT = THREE.RepeatWrapping;
  woodTexSlab.repeat.set(0.62, 0.34);
  const woodTexPanel = woodTexSlab.clone();
  woodTexPanel.needsUpdate = true;
  woodTexPanel.repeat.set(1, 1);
  const woodNormal = normalFromCanvas(woodCanvas, 1.4);
  woodNormal.repeat.set(0.62, 0.34);
  const woodNormalPanel = woodNormal.clone();
  woodNormalPanel.needsUpdate = true;
  woodNormalPanel.repeat.set(1, 1);
  const stoneTex = makeStoneTexture();
  const stoneBlockTex = makeStoneBlockTexture();
  const lWall = new THREE.MeshStandardMaterial({ map: stoneTex.map, normalMap: stoneTex.normal, normalScale: new THREE.Vector2(1.1, 1.1), color: 0xffffff, roughness: 0.92, envMapIntensity: 0.16 });
  const lStoneTrim = new THREE.MeshStandardMaterial({ map: stoneBlockTex.map, normalMap: stoneBlockTex.normal, normalScale: new THREE.Vector2(1.0, 1.0), color: 0xffffff, roughness: 0.9, envMapIntensity: 0.16 });
  const lKeystone = new THREE.MeshStandardMaterial({ map: stoneBlockTex.map, normalMap: makeKeystoneReliefTexture(), normalScale: new THREE.Vector2(1.5, 1.5), color: 0xffffff, roughness: 0.86, envMapIntensity: 0.18 });
  const lDoorWood = new THREE.MeshStandardMaterial({ map: woodTexSlab, normalMap: woodNormal, normalScale: new THREE.Vector2(0.7, 0.7), color: 0xffffff, roughness: 0.72, metalness: 0.03, envMapIntensity: 0.26 });
  const lDoorRelief = new THREE.MeshStandardMaterial({ map: woodTexPanel, normalMap: makeCarvedReliefTexture(), normalScale: new THREE.Vector2(1.3, 1.3), color: 0xffffff, roughness: 0.68, metalness: 0.04, envMapIntensity: 0.3 });
  const lDoorTrim = new THREE.MeshStandardMaterial({ color: 0x7c5227, roughness: 0.66, metalness: 0.04, envMapIntensity: 0.26 });
  const lDoorGlass = new THREE.MeshStandardMaterial({ color: 0x241b12, roughness: 0.55, metalness: 0.1, envMapIntensity: 0.15 });
  const lDoorIron = new THREE.MeshStandardMaterial({ color: 0x2a2320, roughness: 0.48, metalness: 0.55, envMapIntensity: 0.65 });
  {
    const wallShape = new THREE.Shape();
    wallShape.moveTo(-WALL_HALF, 0);
    wallShape.lineTo(WALL_HALF, 0);
    wallShape.lineTo(WALL_HALF, WALL_H);
    wallShape.lineTo(-WALL_HALF, WALL_H);
    wallShape.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-HW, 0);
    hole.lineTo(-HW, SPRING_Y);
    for (let i = 0; i <= 16; i++) {
      const a = Math.PI - (i / 16) * Math.PI;
      hole.lineTo(Math.cos(a) * HW, SPRING_Y + Math.sin(a) * HW);
    }
    hole.lineTo(HW, 0);
    hole.closePath();
    wallShape.holes.push(hole);
    const wallGeo = new THREE.ExtrudeGeometry(wallShape, { depth: WALL_T, bevelEnabled: false });
    wallGeo.translate(0, 0, WALL_Z - WALL_T / 2);
    const wall = new THREE.Mesh(wallGeo, lWall);
    wall.castShadow = true;
    wall.receiveShadow = true;
    layout.add(wall);

    const stones = [];
    const boxG = (arr, w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); arr.push(g.toNonIndexed()); };
    // stone voussoir arch (alternate blocks protrude slightly for depth)
    const nV = 13;
    for (let i = 0; i < nV; i++) {
      const a = Math.PI - ((i + 0.5) / nV) * Math.PI;
      const g = new THREE.BoxGeometry(0.37, 0.48, 0.5);
      g.rotateZ(a - Math.PI / 2);
      g.translate(Math.cos(a) * (HW + 0.2), SPRING_Y + Math.sin(a) * (HW + 0.2), WALL_Z + WALL_T / 2 + (i % 2 ? 0.045 : 0.015));
      stones.push(g.toNonIndexed());
    }
    // jamb stone blocks
    for (const sx of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        boxG(stones, 0.44, SPRING_Y / 3 - 0.05, 0.5, sx * (HW + 0.22), (j + 0.5) * (SPRING_Y / 3), WALL_Z + WALL_T / 2 + 0.02);
      }
    }
    // stone coping, string course, plinth and pilasters
    boxG(stones, WALL_HALF * 2 + 0.5, 0.2, WALL_T + 0.26, 0, WALL_H + 0.1, WALL_Z);
    // lower string course is split around the arch opening (full-width bar clipped across the fanlight before)
    for (const sx of [-1, 1]) {
      const segW = WALL_HALF - 1.4;
      boxG(stones, segW, 0.08, 0.08, sx * (1.4 + segW / 2), 4.05, WALL_Z + WALL_T / 2 + 0.02);
    }
    boxG(stones, WALL_HALF * 2, 0.08, 0.08, 0, 4.85, WALL_Z + WALL_T / 2 + 0.02);
    boxG(stones, WALL_HALF * 2, 0.3, 0.14, 0, 0.15, WALL_Z + WALL_T / 2 + 0.04);
    for (const px of [-8.2, -5.4, -2.95, 2.95, 5.4, 8.2]) {
      boxG(stones, 0.4, WALL_H, 0.16, px, WALL_H / 2, WALL_Z + WALL_T / 2 + 0.07);
      boxG(stones, 0.56, 0.16, 0.3, px, WALL_H - 0.1, WALL_Z + WALL_T / 2 + 0.07);
      boxG(stones, 0.52, 0.2, 0.28, px, 0.1, WALL_Z + WALL_T / 2 + 0.07);
      boxG(stones, 0.48, 0.12, 0.24, px, 4.75, WALL_Z + WALL_T / 2 + 0.07);
    }
    const sm = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(stones, false), lStoneTrim);
    sm.castShadow = true;
    sm.receiveShadow = true;
    layout.add(sm);
    // carved keystone block with relief medallion and scrolls
    const ks = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.56), lKeystone);
    ks.position.set(0, SPRING_Y + HW + 0.24, WALL_Z + WALL_T / 2 + 0.1);
    ks.castShadow = true;
    ks.receiveShadow = true;
    layout.add(ks);
  }
  function gateLeafGeometry(dir) {
    const wood = [];
    const trim = [];
    const relief = [];
    const glass = [];
    const iron = [];
    const add = (arr, w, h, d, x, y, z = 0) => {
      const g = new THREE.BoxGeometry(w, h, d);
      g.translate(dir * x, y, z);
      arr.push(g.toNonIndexed());
    };
    // arched slab: rectangle to the spring line + quarter arch up to the centre seam
    const shape = new THREE.Shape();
    const hw = HW;
    shape.moveTo(0, 0.02);
    shape.lineTo(dir * hw, 0.02);
    shape.lineTo(dir * hw, SPRING_Y + hw - 0.02);
    const a1 = dir > 0 ? Math.PI : 0;
    for (let i = 1; i <= 14; i++) {
      const a = Math.PI / 2 + ((a1 - Math.PI / 2) * i) / 14;
      shape.lineTo(dir * hw + Math.cos(a) * (hw - 0.02), SPRING_Y + Math.sin(a) * (hw - 0.02));
    }
    shape.lineTo(0, SPRING_Y);
    shape.closePath();
    const slab = new THREE.ExtrudeGeometry(shape, { depth: 0.09, bevelEnabled: false });
    slab.translate(0, 0, -0.045);
    wood.push(slab.toNonIndexed());

    add(trim, 0.06, SPRING_Y - 0.08, 0.11, 0.05, SPRING_Y / 2 + 0.02, 0.01);
    add(trim, 0.06, SPRING_Y - 0.08, 0.11, hw - 0.05, SPRING_Y / 2 + 0.02, 0.01);
    add(trim, hw - 0.05, 0.06, 0.11, hw / 2, 0.08, 0.01);
    add(trim, hw - 0.05, 0.06, 0.11, hw / 2, SPRING_Y - 0.06, 0.01);
    const rimArc = new THREE.TorusGeometry(hw - 0.09, 0.035, 6, 22, Math.PI / 2);
    rimArc.rotateZ(dir > 0 ? Math.PI / 2 : 0);
    rimArc.translate(dir * hw, SPRING_Y, 0.05);
    trim.push(rimArc.toNonIndexed());
    // arched fanlight glass with brass grille
    const fan = new THREE.CircleGeometry(hw - 0.22, 20, dir > 0 ? Math.PI / 2 : 0, Math.PI / 2);
    fan.translate(dir * hw, SPRING_Y, 0.049);
    glass.push(fan.toNonIndexed());
    for (const fr of [0.68, 0.34]) {
      const arc = new THREE.TorusGeometry((hw - 0.22) * fr, 0.024, 5, 18, Math.PI / 2);
      arc.rotateZ(dir > 0 ? Math.PI / 2 : 0);
      arc.translate(dir * hw, SPRING_Y, 0.056);
      iron.push(arc.toNonIndexed());
    }
    const fring = new THREE.TorusGeometry(0.095, 0.022, 5, 14);
    fring.translate(dir * hw, SPRING_Y, 0.056);
    iron.push(fring.toNonIndexed());
    add(iron, 0.035, hw - 0.24, 0.02, hw, SPRING_Y + (hw - 0.24) / 2, 0.056);
    // three stacked carved panels
    const cxp = hw / 2;
    for (let pi = 0; pi < 3; pi++) {
      const cy = 0.54 + pi * 0.9;
      const h = 0.8;
      add(trim, 1.04, 0.042, 0.085, cxp, cy - h / 2, 0.008);
      add(trim, 1.04, 0.042, 0.085, cxp, cy + h / 2, 0.008);
      add(trim, 0.042, h, 0.085, cxp - 0.5, cy, 0.008);
      add(trim, 0.042, h, 0.085, cxp + 0.5, cy, 0.008);
      add(relief, 0.92, h - 0.16, 0.085, cxp, cy, 0.008);
    }
    const kplate = new THREE.CylinderGeometry(0.07, 0.085, 0.025, 12);
    kplate.rotateX(Math.PI / 2);
    kplate.translate(dir * (hw - 0.24), 1.44, 0.052);
    iron.push(kplate.toNonIndexed());
    const ring = new THREE.TorusGeometry(0.085, 0.016, 6, 18);
    ring.translate(dir * (hw - 0.24), 1.34, 0.075);
    iron.push(ring.toNonIndexed());
    // iron strap hinges on the rails between panels
    for (const hy of [0.99, 1.89]) {
      add(iron, 0.5, 0.06, 0.022, 0.27, hy, 0.05);
      const tip = new THREE.SphereGeometry(0.04, 6, 5);
      tip.translate(dir * 0.53, hy, 0.05);
      iron.push(tip.toNonIndexed());
    }
    // vertical iron pull handle
    add(iron, 0.04, 0.44, 0.03, hw - 0.09, 1.44, 0.058);
    // iron studs along edges and centre column
    for (let i = 0; i < 5; i++) {
      const s = new THREE.SphereGeometry(0.021, 6, 5);
      s.translate(dir * 0.13, 0.2 + i * 0.625, 0.05);
      iron.push(s.toNonIndexed());
      const s2 = new THREE.SphereGeometry(0.021, 6, 5);
      s2.translate(dir * (hw - 0.13), 0.2 + i * 0.625, 0.05);
      iron.push(s2.toNonIndexed());
    }
    for (let i = 0; i < 4; i++) {
      const s = new THREE.SphereGeometry(0.021, 6, 5);
      s.translate(dir * hw * 0.5, 0.28 + i * 0.78, 0.05);
      iron.push(s.toNonIndexed());
    }
    return {
      wood: BufferGeometryUtils.mergeGeometries(wood, false),
      trim: BufferGeometryUtils.mergeGeometries(trim, false),
      relief: BufferGeometryUtils.mergeGeometries(relief, false),
      glass: BufferGeometryUtils.mergeGeometries(glass, false),
      iron: BufferGeometryUtils.mergeGeometries(iron, false),
    };
  }
  function makeGateLeaf(dir) {
    const g = new THREE.Group();
    const { wood, trim, relief, glass, iron } = gateLeafGeometry(dir);
    const mw = new THREE.Mesh(wood, lDoorWood);
    mw.castShadow = true;
    mw.receiveShadow = true;
    g.add(mw);
    const mt = new THREE.Mesh(trim, lDoorTrim);
    mt.castShadow = true;
    mt.receiveShadow = true;
    g.add(mt);
    const mr = new THREE.Mesh(relief, lDoorRelief);
    mr.castShadow = false;
    mr.receiveShadow = true;
    g.add(mr);
    const mg = new THREE.Mesh(glass, lDoorGlass);
    mg.castShadow = false;
    mg.receiveShadow = true;
    g.add(mg);
    const mi = new THREE.Mesh(iron, lDoorIron);
    mi.castShadow = true;
    mi.receiveShadow = true;
    g.add(mi);
    return g;
  }
  const gateLeft = new THREE.Group();
  gateLeft.position.set(-HW, 0, WALL_Z);
  layout.add(gateLeft);
  gateLeft.add(makeGateLeaf(1));
  const gateRight = new THREE.Group();
  gateRight.position.set(HW, 0, WALL_Z);
  layout.add(gateRight);
  gateRight.add(makeGateLeaf(-1));

  // P2 parterre beds, urns, obelisks, lanterns, trees, fountain are built in buildGarden() from the GLB flower set.
  // P3 grand pavilion (center z -14.0): 12 columns, stepped plinth, dome with ribs
  {
    const PZ = -14.0;
    const R = 3.05;
    const colH = 3.4;
    const floorY = 0.57;
    const rimY = floorY + colH + 0.42;
    const pCream = [];
    const pGold = [];
    const pCyl = (arr, rt, rb, h, x, y, z, seg = 24) => { const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.translate(x, y, z); arr.push(g.toNonIndexed()); };
    const pTorus = (arr, radius, tube, arc, x, y, z, rx, ry) => { const g = new THREE.TorusGeometry(radius, tube, 8, 48, arc); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); g.translate(x, y, z); arr.push(g.toNonIndexed()); };
    const pBall = (arr, r, x, y, z) => { const g = new THREE.SphereGeometry(r, 12, 10); g.translate(x, y, z); arr.push(g.toNonIndexed()); };

    // stepped stone plinth
    pCyl(pCream, 4.95, 4.95, 0.15, 0, 0.075, PZ, 56);
    pCyl(pCream, 4.6, 4.6, 0.15, 0, 0.225, PZ, 56);
    pCyl(pCream, 4.25, 4.25, 0.15, 0, 0.375, PZ, 56);
    pCyl(pCream, 3.85, 3.85, 0.12, 0, 0.51, PZ, 56);

    // entablature drum + gold trims
    pCyl(pCream, R + 0.12, R + 0.12, 0.42, 0, floorY + colH + 0.21, PZ, 48);
    pTorus(pGold, R + 0.13, 0.065, Math.PI * 2, 0, floorY + colH, PZ, Math.PI / 2, 0);
    pTorus(pGold, R + 0.13, 0.065, Math.PI * 2, 0, rimY, PZ, Math.PI / 2, 0);

    // 12 columns with base and capital
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
      const cx = Math.cos(a) * R;
      const cz = PZ + Math.sin(a) * R;
      pCyl(pGold, 0.085, 0.105, colH, cx, floorY + colH / 2, cz, 10);
      pCyl(pGold, 0.17, 0.2, 0.12, cx, floorY + 0.06, cz, 10);
      pCyl(pGold, 0.18, 0.13, 0.12, cx, floorY + colH - 0.06, cz, 10);
    }

    // dome ribs + finial
    for (let i = 0; i < 6; i++) pTorus(pGold, R - 0.06, 0.045, Math.PI, 0, rimY, PZ, 0, (i / 6) * Math.PI);
    pBall(pGold, 0.2, 0, rimY + R - 0.08, PZ);
    pCyl(pGold, 0.03, 0.05, 0.45, 0, rimY + R + 0.12, PZ, 8);
    pBall(pGold, 0.08, 0, rimY + R + 0.36, PZ);

    // chandelier: two hung gold rings inside the dome
    const chY = rimY + 0.95;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const topX = Math.cos(a) * 0.2, topZ = PZ + Math.sin(a) * 0.2, topY = rimY + R - 0.45;
      const botX = Math.cos(a) * 0.62, botZ = PZ + Math.sin(a) * 0.62, botY = chY;
      const dx = botX - topX, dy = botY - topY, dz = botZ - topZ;
      const len = Math.hypot(dx, dy, dz);
      const rod = new THREE.CylinderGeometry(0.015, 0.015, len, 5);
      const rq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize());
      rod.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(rq));
      rod.translate((topX + botX) / 2, (topY + botY) / 2, (topZ + botZ) / 2);
      pGold.push(rod.toNonIndexed());
    }
    pTorus(pGold, 0.62, 0.035, Math.PI * 2, 0, chY, PZ, Math.PI / 2, 0);
    pTorus(pGold, 0.36, 0.03, Math.PI * 2, 0, chY + 0.34, PZ, Math.PI / 2, 0);
    pCyl(pGold, 0.012, 0.012, 0.36, 0, chY + 0.52, PZ, 5);

    const addMerged = (list, mat, cast = true) => {
      if (!list.length) return;
      const merged = BufferGeometryUtils.mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (!merged) return;
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = cast;
      mesh.receiveShadow = true;
      layout.add(mesh);
    };
    addMerged(pCream, lCream);
    addMerged(pGold, lGold);

    // glass drum + dome (transparent, drawn separately)
    const glassDrum = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.1, R - 0.1, colH, 48, 1, true), lGlass);
    glassDrum.position.set(0, floorY + colH / 2, PZ);
    layout.add(glassDrum);
    const glassDome = new THREE.Mesh(new THREE.SphereGeometry(R - 0.1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), lGlass);
    glassDome.position.set(0, rimY, PZ);
    layout.add(glassDome);

    // chandelier crystals + warm core
    const crystalGeo = new THREE.OctahedronGeometry(0.065, 0);
    const crystalMat = new THREE.MeshStandardMaterial({ color: 0xfff6e4, emissive: 0xffd9a0, emissiveIntensity: 0.9, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.92 });
    const crystalCount = 30;
    const crystals = new THREE.InstancedMesh(crystalGeo, crystalMat, crystalCount);
    const cm = new THREE.Matrix4();
    const cq = new THREE.Quaternion();
    const cv = new THREE.Vector3();
    const cs = new THREE.Vector3();
    let ci = 0;
    const addCrystal = (r, a, y, s) => {
      cv.set(Math.cos(a) * r, y, PZ + Math.sin(a) * r);
      cq.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a);
      cs.set(s, s * 1.5, s);
      cm.compose(cv, cq, cs);
      crystals.setMatrixAt(ci++, cm);
    };
    for (let i = 0; i < 14; i++) addCrystal(0.62, (i / 14) * Math.PI * 2, chY - 0.14 - (i % 3) * 0.07, 1);
    for (let i = 0; i < 10; i++) addCrystal(0.36, (i / 10) * Math.PI * 2, chY + 0.2 - (i % 2) * 0.06, 0.85);
    for (let i = 0; i < 6; i++) addCrystal(0.18, (i / 6) * Math.PI * 2, chY + 0.58, 0.7);
    crystals.instanceMatrix.needsUpdate = true;
    crystals.castShadow = false;
    crystals.frustumCulled = false;
    layout.add(crystals);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe6b8 }));
    orb.position.set(0, chY + 0.05, PZ);
    layout.add(orb);

    // sheer swag drapes between front columns + tie panels (wedding reference)
    {
      const N = 12;
      const pos = [];
      const uv = [];
      const idx = [];
      const colAngles = [];
      for (let i = 0; i < 6; i++) colAngles.push(Math.PI / 12 + (i * Math.PI) / 6);
      const addSwag = (a0, a1) => {
        const R2 = R - 0.14;
        const base = pos.length / 3;
        for (let k = 0; k <= N; k++) {
          const t = k / N;
          const a = a0 + (a1 - a0) * t;
          const sag = Math.sin(Math.PI * t) * 0.62;
          const top = rimY - 0.06 - sag;
          const h = 0.26 + Math.sin(Math.PI * t) * 0.42;
          const x = Math.cos(a) * R2;
          const z = PZ + Math.sin(a) * R2;
          pos.push(x, top, z, x, top - h, z);
          uv.push(t, 1, t, 0);
          if (k < N) {
            const p = base + k * 2;
            idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2);
          }
        }
      };
      for (let i = 0; i < 5; i++) addSwag(colAngles[i], colAngles[i + 1]);
      for (const ca of colAngles) {
        const R2 = R - 0.17;
        const half = 0.07;
        const base = pos.length / 3;
        for (let k = 0; k <= 4; k++) {
          const a = ca - half + (half * 2 * k) / 4;
          const x = Math.cos(a) * R2;
          const z = PZ + Math.sin(a) * R2;
          pos.push(x, floorY + 0.03, z, x, rimY - 0.12, z);
          uv.push(k / 4, 0, k / 4, 1);
          if (k < 4) {
            const p = base + k * 2;
            idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2);
          }
        }
      }
      const dg = new THREE.BufferGeometry();
      dg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      dg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      dg.setIndex(idx);
      dg.computeVertexNormals();
      const drapeMat = new THREE.MeshStandardMaterial({ color: 0xfff7ee, roughness: 0.95, metalness: 0, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
      const drape = new THREE.Mesh(dg, drapeMat);
      drape.castShadow = false;
      drape.receiveShadow = false;
      layout.add(drape);
    }
  }
  // P3b portrait on an easel inside the pavilion. The camera docks onto it until the photo exactly
  // matches .door-photo, then main.mjs fades the canvas onto that same photo.
  const PORTRAIT_Z = -12.6;
  const PORTRAIT_H = 1.9;
  // The portrait is the middle of art/wedding/hero.jpg: 2560×1440 plate, photo 996 px wide at full height.
  const PLATE_PHOTO = 996 / 2560;
  const PORTRAIT_W = PORTRAIT_H * (996 / 1440);
  const PORTRAIT_Y = 0.85 + PORTRAIT_H / 2;
  // Unlit and untoned so the canvas pixels match the <img> at the swap.
  const portraitMat = new THREE.MeshBasicMaterial({ color: 0x9e9e9e, toneMapped: false, fog: false });
  new THREE.TextureLoader().load("art/wedding/hero.jpg", (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.repeat.set(PLATE_PHOTO, 1);
    tex.offset.set((1 - PLATE_PHOTO) / 2, 0);
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    portraitMat.map = tex;
    portraitMat.needsUpdate = true;
  });
  {
    const photo = new THREE.Mesh(new THREE.PlaneGeometry(PORTRAIT_W, PORTRAIT_H), portraitMat);
    photo.position.set(0, PORTRAIT_Y, PORTRAIT_Z);
    layout.add(photo);
    const b = 0.08;
    const fz = PORTRAIT_Z - 0.02;
    lBox(PORTRAIT_W + b * 2, b, 0.07, 0, PORTRAIT_Y + (PORTRAIT_H + b) / 2, fz, lGold);
    lBox(PORTRAIT_W + b * 2, b, 0.07, 0, PORTRAIT_Y - (PORTRAIT_H + b) / 2, fz, lGold);
    lBox(b, PORTRAIT_H, 0.07, -(PORTRAIT_W + b) / 2, PORTRAIT_Y, fz, lGold);
    lBox(b, PORTRAIT_H, 0.07, (PORTRAIT_W + b) / 2, PORTRAIT_Y, fz, lGold);
    lBox(PORTRAIT_W + b * 2, PORTRAIT_H + b * 2, 0.02, 0, PORTRAIT_Y, PORTRAIT_Z - 0.06, lCream);
    // easel: two posts behind the frame and a ledge under it, standing on the pavilion floor (y 0.57)
    const postH = PORTRAIT_Y + 0.4 - 0.57;
    for (const s of [-1, 1]) lCyl(0.025, 0.03, postH, s * (PORTRAIT_W / 2 - 0.12), 0.57 + postH / 2, PORTRAIT_Z - 0.1, lGold, 10);
    lBox(PORTRAIT_W * 0.8, 0.04, 0.12, 0, PORTRAIT_Y - PORTRAIT_H / 2 - b - 0.02, PORTRAIT_Z + 0.02, lGold);
  }

  // P4 final invitation card placeholder (on the plaza, right of the pavilion)
  lBox(0.45, 0.62, 0.03, 4.5, 1.25, -10.6, lCream);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(60, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `varying vec3 vDir; uniform float uTime;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
        float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.02; a *= 0.5; } return v; }
        void main(){
          vec3 d = normalize(vDir);
          float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 col = mix(vec3(0.78, 0.48, 0.30), vec3(0.88, 0.68, 0.48), smoothstep(0.42, 0.52, h));
          col = mix(col, vec3(0.62, 0.62, 0.66), smoothstep(0.55, 0.72, h));
          col = mix(col, vec3(0.24, 0.36, 0.56), smoothstep(0.72, 0.98, h));
          vec3 sd = normalize(vec3(0.12, 0.22, -0.96));
          float s = max(dot(d, sd), 0.0);
          col += vec3(1.0, 0.72, 0.38) * pow(s, 420.0) * 1.1;
          col += vec3(1.0, 0.66, 0.32) * pow(s, 14.0) * 0.14;
          vec2 uv = d.xz / (abs(d.y) + 0.35) * 1.4;
          float cl = fbm(uv * 1.5 + vec2(uTime * 0.012, uTime * 0.006));
          float cm = smoothstep(0.55, 0.86, cl) * smoothstep(0.42, 0.55, h) * (1.0 - smoothstep(0.78, 0.95, h));
          col = mix(col, vec3(0.98, 0.86, 0.72), cm * 0.38);
          gl_FragColor = vec4(col, 1.0);
        }`
    })
  );
  scene.add(sky);

  const mist = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `varying vec2 vUv; uniform float uTime;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
        float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.0; a *= 0.5; } return v; }
        void main(){
          vec2 p = vUv - 0.5;
          float r = length(p * vec2(1.0, 1.25));
          vec2 q = vUv * vec2(2.2, 2.0) + vec2(uTime * 0.018, uTime * 0.01);
          float wisp = smoothstep(0.45, 0.78, fbm(q)) * smoothstep(0.5, 0.12, r);
          float pool = smoothstep(0.36, 0.0, r);
          vec3 col = mix(vec3(0.96, 0.86, 0.72), vec3(1.0, 0.86, 0.62), wisp);
          float alpha = clamp(wisp * 0.30 + pool * 0.16, 0.0, 0.42);
          gl_FragColor = vec4(col, alpha);
        }`
    })
  );
  mist.rotation.x = -Math.PI / 2;
  mist.position.set(0, 0.02, -4);
  scene.add(mist);

  const petalN = 170;
  const petalArr = new Float32Array(petalN * 3);
  for (let i = 0; i < petalN; i++) {
    petalArr[i * 3] = (Math.random() - 0.5) * 20;
    petalArr[i * 3 + 1] = Math.random() * 4;
    // keep petals inside the garden, behind the entrance wall (z 9.5) so none float over the door/arch
    petalArr[i * 3 + 2] = -17 + Math.random() * 25;
  }
  const petalGeo = new THREE.BufferGeometry();
  petalGeo.setAttribute("position", new THREE.BufferAttribute(petalArr, 3));
  const petalCanvas = document.createElement("canvas");
  petalCanvas.width = 64;
  petalCanvas.height = 64;
  const pc = petalCanvas.getContext("2d");
  const pg = pc.createRadialGradient(32, 32, 3, 32, 32, 30);
  pg.addColorStop(0, "rgba(255, 240, 236, 1)");
  pg.addColorStop(0.55, "rgba(242, 167, 181, 0.85)");
  pg.addColorStop(1, "rgba(242, 167, 181, 0)");
  pc.fillStyle = pg;
  pc.beginPath();
  pc.ellipse(32, 32, 22, 13, 0.6, 0, Math.PI * 2);
  pc.fill();
  const petalTex = new THREE.CanvasTexture(petalCanvas);
  petalTex.colorSpace = THREE.SRGBColorSpace;
  const petals = new THREE.Points(petalGeo, new THREE.PointsMaterial({ map: petalTex, color: 0xffffff, size: 0.075, transparent: true, opacity: 0.85, alphaTest: 0.03, depthWrite: false, sizeAttenuation: true }));
  scene.add(petals);

  // ---- FB flower colour variants (white/red) + gentle wind sway ----
  const flowerSwayTime = { value: 0 };
  const swayMats = new WeakSet();
  function addFlowerSway(mat) {
    if (swayMats.has(mat)) return mat;
    swayMats.add(mat);
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = flowerSwayTime;
      shader.vertexShader = "uniform float uTime;\n" + shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float flowerW = clamp(-position.z * 0.009, 0.0, 1.0);
          float swayScale = 1.0 / max(0.001, length(instanceMatrix[0].xyz));
          vec3 ipos = instanceMatrix[3].xyz;
          float ph = ipos.x * 1.7 + ipos.z * 1.15;
          float sx = (sin(uTime * 1.35 + ph) * 0.020 + sin(uTime * 2.4 + ph * 1.7) * 0.008) * flowerW;
          float sz = sin(uTime * 1.1 + ph * 0.8) * 0.012 * flowerW;
          transformed.x += sx * swayScale;
          transformed.z += sz * swayScale;
        #endif`
      );
    };
    mat.customProgramCacheKey = () => "flowerSway";
    mat.needsUpdate = true;
    return mat;
  }
  const flowerTintCache = new Map();
  function flowerTintedTexture(sourceTex, mode) {
    if (!sourceTex || !sourceTex.image) return null;
    const key = sourceTex.uuid + "|" + mode;
    if (flowerTintCache.has(key)) return flowerTintCache.get(key);
    const img = sourceTex.image;
    const cv = document.createElement("canvas");
    cv.width = img.width || 1024;
    cv.height = img.height || 1024;
    const cx = cv.getContext("2d", { willReadFrequently: true });
    cx.drawImage(img, 0, 0, cv.width, cv.height);
    const data = cx.getImageData(0, 0, cv.width, cv.height);
    const px = data.data;
    for (let i = 0; i < px.length; i += 4) {
      const r = px[i] / 255, g = px[i + 1] / 255, b = px[i + 2] / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      const d = mx - mn;
      if (d < 0.04) continue;
      const l = (mx + mn) * 0.5;
      const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (s < 0.16) continue;
      let h0;
      if (mx === r) h0 = ((g - b) / d + (g < b ? 6 : 0)) * 60;
      else if (mx === g) h0 = ((b - r) / d + 2) * 60;
      else h0 = ((r - g) / d + 4) * 60;
      if (!(h0 >= 228 || h0 <= 8)) continue; // pink / violet petals only; leaves and stems stay
      let nh, ns, nl;
      if (mode === "white") {
        nh = 36;
        ns = 0.10 + s * 0.06;
        nl = Math.min(0.97, 0.60 + l * 0.40);
      } else {
        nh = 353;
        ns = Math.min(1, 0.55 + s * 0.45);
        nl = Math.max(0.14, l * 0.76);
      }
      const c = (1 - Math.abs(2 * nl - 1)) * ns;
      const xv = c * (1 - Math.abs(((nh / 60) % 2) - 1));
      const m = nl - c * 0.5;
      let rr, gg, bb;
      if (nh < 60) [rr, gg, bb] = [c, xv, 0];
      else if (nh < 120) [rr, gg, bb] = [xv, c, 0];
      else if (nh < 180) [rr, gg, bb] = [0, c, xv];
      else if (nh < 240) [rr, gg, bb] = [0, xv, c];
      else if (nh < 300) [rr, gg, bb] = [xv, 0, c];
      else [rr, gg, bb] = [c, 0, xv];
      px[i] = Math.round((rr + m) * 255);
      px[i + 1] = Math.round((gg + m) * 255);
      px[i + 2] = Math.round((bb + m) * 255);
    }
    cx.putImageData(data, 0, 0);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = sourceTex.colorSpace;
    tex.flipY = sourceTex.flipY;
    tex.wrapS = sourceTex.wrapS;
    tex.wrapT = sourceTex.wrapT;
    tex.needsUpdate = true;
    flowerTintCache.set(key, tex);
    return tex;
  }
  function flowerVariantMaterial(mat, mode) {
    const cache = mat.userData.tints || (mat.userData.tints = {});
    if (cache[mode]) return cache[mode];
    const tinted = flowerTintedTexture(mat.map, mode);
    if (!tinted) return mat;
    const clone = mat.clone();
    clone.map = tinted;
    clone.needsUpdate = true;
    cache[mode] = clone;
    return clone;
  }

  // ---- Garden composition: parterres, urns, obelisks, lanterns, fountain, trees, backdrop, particles ----
  let gardenFx = null;
  function buildGarden(flowerTypes) {
    const parts = { cream: [], gold: [], hedge: [], soil: [], water: [], foliage: [], emissive: [] };
    const box = (arr, w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); arr.push(g.toNonIndexed()); };
    const cyl = (arr, rt, rb, h, x, y, z, seg = 16) => { const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.translate(x, y, z); arr.push(g.toNonIndexed()); };
    const ball = (arr, r, x, y, z, sy = 1, seg = 12) => { const g = new THREE.SphereGeometry(r, seg, Math.max(6, seg - 2)); if (sy !== 1) g.scale(1, sy, 1); g.translate(x, y, z); arr.push(g.toNonIndexed()); };

    const mHedge = new THREE.MeshStandardMaterial({ color: 0x38522f, roughness: 0.95, envMapIntensity: 0.2 });
    const mSoil = new THREE.MeshStandardMaterial({ color: 0x45352b, roughness: 0.96, envMapIntensity: 0.15 });
    const mFoliage = new THREE.MeshStandardMaterial({ color: 0x47623a, roughness: 0.95, envMapIntensity: 0.2 });
    const mEmissive = new THREE.MeshStandardMaterial({ color: 0xfff2d6, emissive: 0xffbf66, emissiveIntensity: 2.2, roughness: 0.4 });

    const buildBed = (bx, cz, len) => {
      const half = len / 2;
      box(parts.cream, 0.16, 0.16, len, bx - 1.5, 0.08, cz);
      box(parts.cream, 0.16, 0.16, len, bx + 1.5, 0.08, cz);
      box(parts.cream, 3.0, 0.16, 0.16, bx, 0.08, cz - half);
      box(parts.cream, 3.0, 0.16, 0.16, bx, 0.08, cz + half);
      box(parts.hedge, 0.30, 0.42, len - 0.36, bx - 1.32, 0.21, cz);
      box(parts.hedge, 0.30, 0.42, len - 0.36, bx + 1.32, 0.21, cz);
      box(parts.hedge, 2.64, 0.42, 0.30, bx, 0.21, cz - half + 0.33);
      box(parts.hedge, 2.64, 0.42, 0.30, bx, 0.21, cz + half - 0.33);
      box(parts.soil, 2.34, 0.16, len - 0.96, bx, 0.08, cz);
    };
    // Parterre beds: sides of the garden path and both sides of the entrance gate
    const bedZ = -7.6;
    const frontZ = 7.3;
    const bedXs = [-3.55, 3.55];
    for (const bx of bedXs) {
      buildBed(bx, bedZ, 4.8);
      buildBed(bx, frontZ, 3.6);
    }

    // Urns at tunnel exit
    const urnXs = [-1.95, 1.95];
    const urnZ = -5.9;
    for (const ux of urnXs) {
      cyl(parts.cream, 0.28, 0.36, 0.8, ux, 0.4, urnZ, 16);
      cyl(parts.cream, 0.5, 0.26, 0.3, ux, 0.95, urnZ, 16);
      cyl(parts.cream, 0.54, 0.54, 0.07, ux, 1.1, urnZ, 16);
    }

    // Rose obelisks inside beds
    const obelisks = [];
    for (const sx of [-1, 1]) for (const oz of [-6.1, -9.1]) obelisks.push([sx * 3.55, oz]);
    for (const [ox, oz] of obelisks) {
      cyl(parts.gold, 0.11, 0.15, 0.12, ox, 0.22, oz, 8);
      cyl(parts.gold, 0.035, 0.06, 2.5, ox, 1.55, oz, 8);
      ball(parts.gold, 0.07, ox, 2.85, oz, 1, 8);
    }

    // Lantern posts along the path, at the gate and at the plaza edge
    const lanterns = [[-1.95, -6.6], [1.95, -6.6], [-2.05, -9.4], [2.05, -9.4], [-4.9, -10.6], [4.9, -10.6], [-2.15, 6.4], [2.15, 6.4]];
    const glowPos = [];
    for (const [lx0, lz] of lanterns) {
      cyl(parts.gold, 0.025, 0.04, 2.0, lx0, 1.0, lz, 8);
      cyl(parts.gold, 0.1, 0.12, 0.05, lx0, 0.025, lz, 8);
      box(parts.gold, 0.18, 0.025, 0.18, lx0, 2.02, lz);
      cyl(parts.gold, 0.02, 0.13, 0.1, lx0, 2.24, lz, 6);
      box(parts.emissive, 0.11, 0.15, 0.11, lx0, 2.11, lz);
      glowPos.push(lx0, 2.11, lz);
    }

    // Three-tier stone fountain (center z -14)
    const fz = -14.0;
    cyl(parts.cream, 1.15, 0.95, 0.42, 0, 0.21, fz, 28);
    cyl(parts.cream, 1.22, 1.22, 0.07, 0, 0.44, fz, 28);
    cyl(parts.cream, 0.2, 0.26, 0.6, 0, 0.75, fz, 16);
    cyl(parts.cream, 0.62, 0.45, 0.2, 0, 1.08, fz, 24);
    cyl(parts.cream, 0.32, 0.32, 0.07, 0, 1.2, fz, 24);
    cyl(parts.cream, 0.12, 0.17, 0.38, 0, 1.4, fz, 12);
    cyl(parts.cream, 0.36, 0.22, 0.16, 0, 1.64, fz, 20);
    ball(parts.cream, 0.09, 0, 1.78, fz, 1, 10);
    cyl(parts.water, 1.06, 1.06, 0.02, 0, 0.47, fz, 28);
    cyl(parts.water, 0.54, 0.54, 0.02, 0, 1.19, fz, 22);
    cyl(parts.water, 0.27, 0.27, 0.02, 0, 1.73, fz, 18);
    for (let i = 0; i < 14; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 0.28 + rnd() * 0.68;
      const lr = 0.05 + rnd() * 0.035;
      cyl(parts.foliage, lr, lr, 0.012, Math.cos(a) * r, 0.485, fz + Math.sin(a) * r, 8);
    }

    // Foliage mounds filling the beds, path borders and plaza
    for (const bx of bedXs) {
      for (let i = 0; i < 26; i++) {
        const x = bx + (rnd() * 2.0 - 1.0);
        const z = bedZ + (rnd() * 3.6 - 1.8);
        const r = 0.11 + rnd() * 0.07;
        ball(parts.foliage, r, x, 0.16 + r * 0.6, z, 0.75, 9);
      }
      for (let i = 0; i < 16; i++) {
        const x = bx + (rnd() * 2.0 - 1.0);
        const z = frontZ + (rnd() * 2.6 - 1.3);
        const r = 0.11 + rnd() * 0.07;
        ball(parts.foliage, r, x, 0.16 + r * 0.6, z, 0.75, 9);
      }
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 24; i++) {
        const th = ((28 + (i / 23) * 50) * Math.PI) / 180;
        const R = 6.4 + rnd() * 1.3;
        ball(parts.foliage, 0.16 + rnd() * 0.08, side * Math.sin(th) * R, 0.14, -14 + Math.cos(th) * R, 0.7, 9);
      }
      for (let i = 0; i < 22; i++) {
        ball(parts.foliage, 0.11 + rnd() * 0.06, side * (1.95 + rnd() * 0.65), 0.14 + rnd() * 0.1, -5.2 - rnd() * 5.6, 0.7, 8);
      }
      for (let i = 0; i < 16; i++) {
        ball(parts.foliage, 0.11 + rnd() * 0.06, side * (1.95 + rnd() * 0.65), 0.14 + rnd() * 0.1, 5.4 + rnd() * 3.6, 0.7, 8);
      }
    }
    for (const ux of urnXs) {
      ball(parts.foliage, 0.28, ux, 1.2, urnZ, 0.8, 10);
    }

    // Wall dressing: iron wall lantern, cream pots, rose garland foliage over the arch (flowers added below)
    const WZ = 9.5;
    const FZ = WZ + 0.36;
    box(parts.gold, 0.04, 0.04, 0.46, -2.35, 3.95, FZ - 0.02);
    box(parts.gold, 0.03, 0.28, 0.03, -2.35, 3.81, FZ + 0.2);
    box(parts.gold, 0.26, 0.03, 0.26, -2.35, 3.68, FZ + 0.2);
    box(parts.emissive, 0.17, 0.25, 0.17, -2.35, 3.54, FZ + 0.2);
    box(parts.gold, 0.22, 0.03, 0.22, -2.35, 3.4, FZ + 0.2);
    for (const [px, pz, ps] of [[-2.1, FZ + 0.3, 1], [2.2, FZ + 0.26, 0.85]]) {
      cyl(parts.cream, 0.3 * ps, 0.22 * ps, 0.48 * ps, px, 0.24 * ps, pz, 14);
      cyl(parts.cream, 0.34 * ps, 0.34 * ps, 0.07 * ps, px, 0.5 * ps, pz, 14);
    }
    const matByKey = { cream: lCream, gold: lGold, hedge: mHedge, soil: mSoil, water: lWater, foliage: mFoliage, emissive: mEmissive };
    let extraDraws = 0;
    for (const [key, list] of Object.entries(parts)) {
      if (!list.length) continue;
      const merged = BufferGeometryUtils.mergeGeometries(list, false);
      list.forEach((x) => x.dispose());
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, matByKey[key]);
      mesh.castShadow = key !== "water" && key !== "emissive";
      mesh.receiveShadow = key !== "emissive";
      mesh.frustumCulled = false;
      scene.add(mesh);
      extraDraws++;
    }

    const _q = new THREE.Quaternion();
    const _v = new THREE.Vector3();
    const _s = new THREE.Vector3();
    const _m4 = new THREE.Matrix4();
    // Hero trees and the backdrop ring are built with TreeGen in buildTreeGenGarden().

    // Garden flowers reuse the Fab geometries/materials already inside the GLB
    const pickFlowerColor = () => { const r = rnd(); return r < 0.60 ? "pink" : r < 0.87 ? "white" : "red"; };
    const flowerLists = {
      Fab_peony: { pink: [], white: [], red: [] },
      Fab_rose: { pink: [], white: [], red: [] },
      Fab_climbing: { pink: [], white: [], red: [] },
    };
    // Wall garland flowers bypass the garden stride subsample so the arch garland stays complete.
    const wallFlowerLists = {
      Fab_peony: { pink: [], white: [], red: [] },
      Fab_rose: { pink: [], white: [], red: [] },
      Fab_climbing: { pink: [], white: [], red: [] },
    };
    const pushFlower = (type, x, y, z, s, color, wall = false) => {
      const srcLists = wall ? wallFlowerLists : flowerLists;
      const list = srcLists[type] && srcLists[type][color || pickFlowerColor()];
      if (!list) return;
      // Fab flower meshes grow along local -Z; +90° X stands them upright.
      _q.setFromEuler(new THREE.Euler(Math.PI / 2 + (rnd() - 0.5) * 0.24, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.24));
      list.push({ p: [x, y, z], q: _q.clone(), s });
    };
    for (const bx of bedXs) {
      const clusters = [
        [bx + (bx < 0 ? 0.15 : -0.15), bedZ - 1.05],
        [bx + (bx < 0 ? -0.25 : 0.25), bedZ + 0.05],
        [bx + (bx < 0 ? 0.1 : -0.1), bedZ + 1.25],
      ];
      for (let i = 0; i < 140; i++) {
        const x = bx + (rnd() * 2.1 - 1.05);
        const z = bedZ + (rnd() * 3.7 - 1.85);
        const isPeony = clusters.some(([px, pz]) => Math.hypot(x - px, z - pz) < 0.4);
        const type = isPeony ? "Fab_peony" : rnd() < 0.55 ? "Fab_rose" : "Fab_climbing";
        pushFlower(type, x, 0.2 + rnd() * 0.16, z, isPeony ? 0.0072 + rnd() * 0.002 : 0.008 + rnd() * 0.0036);
      }
      for (let i = 0; i < 70; i++) {
        const x = bx + (rnd() * 2.1 - 1.05);
        const z = frontZ + (rnd() * 2.7 - 1.35);
        const type = rnd() < 0.55 ? "Fab_rose" : "Fab_climbing";
        pushFlower(type, x, 0.2 + rnd() * 0.16, z, 0.008 + rnd() * 0.0036);
      }
    }
    // Path-edge flower banks from the gate to the plaza
    for (const side of [-1, 1]) {
      for (let i = 0; i < 58; i++) {
        const x = side * (1.9 + rnd() * 0.75);
        const z = -5.2 - rnd() * 5.6;
        const type = rnd() < 0.5 ? "Fab_rose" : "Fab_climbing";
        pushFlower(type, x, 0.12 + rnd() * 0.14, z, 0.0075 + rnd() * 0.0036);
      }
      for (let i = 0; i < 46; i++) {
        const x = side * (1.9 + rnd() * 0.75);
        const z = 5.3 + rnd() * 3.8;
        const type = rnd() < 0.5 ? "Fab_rose" : "Fab_climbing";
        pushFlower(type, x, 0.12 + rnd() * 0.14, z, 0.0075 + rnd() * 0.0036);
      }
    }
    // Flower drift framing the plaza front (visible from the path)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 52; i++) {
        const th = ((28 + (i / 51) * 50) * Math.PI) / 180;
        const R = 6.5 + rnd() * 1.4;
        const x = side * Math.sin(th) * R;
        const z = -14 + Math.cos(th) * R;
        const isPeony = rnd() < 0.2;
        const type = isPeony ? "Fab_peony" : rnd() < 0.55 ? "Fab_rose" : "Fab_climbing";
        pushFlower(type, x, 0.14 + rnd() * 0.12, z, isPeony ? 0.0072 + rnd() * 0.002 : 0.008 + rnd() * 0.0036);
      }
    }
    for (const [ox, oz] of obelisks) {
      for (let i = 0; i < 28; i++) {
        const a = rnd() * Math.PI * 2;
        const r = 0.1 + rnd() * 0.18;
        pushFlower("Fab_climbing", ox + Math.cos(a) * r, 0.5 + rnd() * 2.0, oz + Math.sin(a) * r, 0.006 + rnd() * 0.003, rnd() < 0.32 ? "red" : rnd() < 0.5 ? "white" : "pink");
      }
    }
    for (const ux of urnXs) {
      for (let i = 0; i < 26; i++) {
        const a = rnd() * Math.PI * 2;
        const r = 0.14 + rnd() * 0.4;
        const y = r > 0.36 ? 1.12 - rnd() * 0.42 : 1.14 + rnd() * 0.26;
        pushFlower(i % 3 === 0 ? "Fab_peony" : "Fab_climbing", ux + Math.cos(a) * r, y, urnZ + Math.sin(a) * r, i % 3 === 0 ? 0.0065 + rnd() * 0.0018 : 0.006 + rnd() * 0.003, i % 3 === 0 ? (i % 6 === 0 ? "white" : "pink") : (i % 2 ? "white" : "pink"));
      }
    }
    // Climbing roses on the pavilion columns
    for (let c = 0; c < 12; c++) {
      const ca = (c / 12) * Math.PI * 2 + Math.PI / 12;
      const cx = Math.cos(ca) * 3.05;
      const cz = -14.0 + Math.sin(ca) * 3.05;
      for (let i = 0; i < 11; i++) {
        const a2 = rnd() * Math.PI * 2;
        const rr = 0.08 + rnd() * 0.1;
        pushFlower("Fab_climbing", cx + Math.cos(a2) * rr, 0.65 + (i / 11) * 3.25 + rnd() * 0.25, cz + Math.sin(a2) * rr, 0.006 + rnd() * 0.0026, c % 2 === 0 ? "white" : "pink");
      }
    }
    // Ring of blooms around the fountain basin
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const R = 1.45 + rnd() * 0.12;
      const isPeony = i % 4 === 0;
      pushFlower(isPeony ? "Fab_peony" : "Fab_rose", Math.cos(a) * R, 0.14, -14.0 + Math.sin(a) * R, isPeony ? 0.007 + rnd() * 0.0015 : 0.0075 + rnd() * 0.002, isPeony ? "white" : i % 4 === 2 ? "red" : "pink");
    }
    // Rose garland sitting in front of the outer stone arch rim (z out past the voussoir face), vine down the right jamb
    const GA = HW + 0.47;
    for (let i = 0; i < 46; i++) {
      const a = Math.PI * (0.03 + (i / 45) * 0.94);
      const R = GA + (i % 2 ? 0.06 : -0.02) + rnd() * 0.03;
      const col = i % 7 === 0 ? "white" : i % 13 === 0 ? "red" : "pink";
      const type = i % 5 === 0 ? "Fab_rose" : i % 4 === 0 ? "Fab_peony" : "Fab_climbing";
      pushFlower(type, Math.cos(a) * R, SPRING_Y + Math.sin(a) * R + rnd() * 0.03, WZ + 0.62 + rnd() * 0.05, 0.0034 + rnd() * 0.0006, col, true);
    }
    for (let j = 0; j < 20; j++) {
      const yy = 3.45 - j * 0.12 + rnd() * 0.02;
      pushFlower(j % 4 === 0 ? "Fab_rose" : "Fab_climbing", HW + 0.62 + Math.sin(j * 0.5) * 0.06, yy, WZ + 0.46 + rnd() * 0.04, 0.0032 + rnd() * 0.0005, j % 5 === 0 ? "white" : j % 6 === 0 ? "red" : "pink", true);
    }
    for (const [px, py, pz] of [[-2.1, 0.9, FZ + 0.3], [2.2, 0.85, FZ + 0.28]]) {
      for (let k = 0; k < 14; k++) {
        const a = rnd() * Math.PI * 2;
        const rr = 0.02 + rnd() * 0.15;
        pushFlower(k % 3 === 0 ? "Fab_rose" : "Fab_climbing", px + Math.cos(a) * rr, py + (rnd() - 0.5) * 0.14, pz + Math.sin(a) * rr, 0.0036 + rnd() * 0.0006, k % 3 === 1 ? "white" : k % 5 === 0 ? "red" : "pink", true);
      }
    }
    let gardenFlowerInstances = 0;
    for (const [lists, stride, scaleUp] of [[flowerLists, 7, 1.85], [wallFlowerLists, 1, 1]]) {
      for (const [type, byColor] of Object.entries(lists)) {
        const src = flowerTypes[type];
        if (!src) continue;
        for (const [color, list] of Object.entries(byColor)) {
          if (!list.length) continue;
          const mat = color === "pink" ? src.mat : flowerVariantMaterial(src.mat, color);
          addFlowerSway(mat);
          // Budget: keep every 7th bloom and enlarge it to hold coverage with ~1/7 triangles.
          const kept = list.filter((_, i) => i % stride === 0);
          const im = new THREE.InstancedMesh(src.geo, mat, kept.length);
          kept.forEach((it, i) => {
            const fs = it.s * scaleUp;
          _v.set(it.p[0], it.p[1], it.p[2]);
          _s.set(fs, fs, fs);
          _m4.compose(_v, it.q, _s);
          im.setMatrixAt(i, _m4);
        });
        im.instanceMatrix.needsUpdate = true;
        im.castShadow = false;
        im.receiveShadow = false;
        im.frustumCulled = false;
          scene.add(im);
          gardenFlowerInstances += kept.length;
          extraDraws++;
        }
      }
    }

    // Shared warm glow texture for lanterns, spray, dust
    const glowCanvas = document.createElement("canvas");
    glowCanvas.width = 64;
    glowCanvas.height = 64;
    const gx = glowCanvas.getContext("2d");
    const gg = gx.createRadialGradient(32, 32, 2, 32, 32, 30);
    gg.addColorStop(0, "rgba(255, 232, 180, 1)");
    gg.addColorStop(0.35, "rgba(255, 196, 110, 0.55)");
    gg.addColorStop(1, "rgba(255, 180, 90, 0)");
    gx.fillStyle = gg;
    gx.fillRect(0, 0, 64, 64);
    const glowTex = new THREE.CanvasTexture(glowCanvas);
    glowTex.colorSpace = THREE.SRGBColorSpace;
    const whiteCanvas = document.createElement("canvas");
    whiteCanvas.width = 64;
    whiteCanvas.height = 64;
    const wx = whiteCanvas.getContext("2d");
    const wg = wx.createRadialGradient(32, 32, 2, 32, 32, 30);
    wg.addColorStop(0, "rgba(255,255,255,1)");
    wg.addColorStop(0.4, "rgba(255,255,255,0.55)");
    wg.addColorStop(1, "rgba(255,255,255,0)");
    wx.fillStyle = wg;
    wx.fillRect(0, 0, 64, 64);
    const whiteGlowTex = new THREE.CanvasTexture(whiteCanvas);
    whiteGlowTex.colorSpace = THREE.SRGBColorSpace;

    const glowGeo = new THREE.BufferGeometry();
    glowGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(glowPos), 3));
    const glow = new THREE.Points(glowGeo, new THREE.PointsMaterial({ map: glowTex, color: 0xffd9a0, size: 1.5, transparent: true, opacity: 0.85, alphaTest: 0.02, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    scene.add(glow);
    extraDraws++;

    // Fountain spray
    const sprayN = 120;
    const sprayPos = new Float32Array(sprayN * 3);
    const sprayVel = new Float32Array(sprayN * 3);
    const resetSpray = (i) => {
      const a = rnd() * Math.PI * 2;
      sprayPos[i * 3] = Math.cos(a) * 0.05;
      sprayPos[i * 3 + 1] = 1.74;
      sprayPos[i * 3 + 2] = fz + Math.sin(a) * 0.05;
      const out = 0.22 + rnd() * 0.36;
      sprayVel[i * 3] = Math.cos(a) * out;
      sprayVel[i * 3 + 1] = 1.25 + rnd() * 0.85;
      sprayVel[i * 3 + 2] = Math.sin(a) * out;
    };
    for (let i = 0; i < sprayN; i++) { resetSpray(i); sprayPos[i * 3 + 1] = 0.5 + rnd() * 1.2; }
    const sprayGeo = new THREE.BufferGeometry();
    sprayGeo.setAttribute("position", new THREE.BufferAttribute(sprayPos, 3));
    const spray = new THREE.Points(sprayGeo, new THREE.PointsMaterial({ map: whiteGlowTex, color: 0xf4fbff, size: 0.07, transparent: true, opacity: 0.9, alphaTest: 0.02, depthWrite: false, sizeAttenuation: true }));
    scene.add(spray);
    extraDraws++;

    // Floating warm dust motes
    const dustN = 70;
    const dustPos = new Float32Array(dustN * 3);
    const dustPhase = new Float32Array(dustN);
    for (let i = 0; i < dustN; i++) {
      dustPos[i * 3] = (rnd() - 0.5) * 12;
      dustPos[i * 3 + 1] = 0.3 + rnd() * 2.9;
      dustPos[i * 3 + 2] = -12.5 + rnd() * 15.5;
      dustPhase[i] = rnd() * Math.PI * 2;
    }
    const dustBasePos = dustPos.slice();
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: glowTex, color: 0xffd08a, size: 0.045, transparent: true, opacity: 0.42, alphaTest: 0.02, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    scene.add(dust);
    extraDraws++;

    gardenFx = { sprayGeo, sprayPos, sprayVel, sprayN, fz, resetSpray, dustGeo, dustPos, dustBasePos, dustPhase, dustN };
    return { gardenDraws: extraDraws, gardenFlowerInstances };
  }

  // ---- TreeGen trees (MIT, vendor/threejs-tree-gen): 6 hero LOD chains + 70 billboard impostors ----
  const treeChains = [];
  const windTrees = [];

  async function buildTreeGenGarden() {
    try {
      const heroSpecs = [
        { species: "Cherry Bloom", seed: 11, height: 5.0, x: -5.8, z: -11.8, ry: 0.6 },
        { species: "Cherry Bloom", seed: 23, height: 5.2, x: 5.8, z: -11.8, ry: 2.1 },
        { species: "Cherry Bloom", seed: 31, height: 4.6, x: -4.9, z: 7.6, ry: 3.4 },
        { species: "Cherry Bloom", seed: 47, height: 4.8, x: 4.9, z: 7.6, ry: 5.0 },
        { species: "Flowering Dogwood", seed: 5, height: 4.2, x: -7.2, z: -11.4, ry: 1.2 },
        { species: "Flowering Dogwood", seed: 9, height: 4.4, x: 7.2, z: -11.4, ry: 4.1 },
      ];
      for (const s of heroSpecs) {
        const tree = createTree({ species: s.species, seed: s.seed, height: s.height, resolution: 256, shader: s.shader });
        const chain = createTreeLODChain(tree, null, { profile: "mobile", count: 3, system: "none", thresholds: [55, 20] });
        chain.position.set(s.x, 0, s.z);
        chain.rotation.y = s.ry;
        scene.add(chain);
        treeChains.push(chain);
        windTrees.push(tree);
      }

      const m4 = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const p = new THREE.Vector3();
      const sc = new THREE.Vector3();
      const up = new THREE.Vector3(0, 1, 0);

      const spruce = createTree({ species: "Blue Spruce", seed: 4, height: 9, resolution: 256 });
      const spruceAtlas = await bakeImpostorAsync(renderer, spruce, { system: "billboard", tile: 192 });
      const spruceMatrices = [];
      for (let i = 0; i < 44; i++) {
        const a = ((168 + (i / 43) * 204) * Math.PI) / 180;
        const r = 17 + rnd() * 11;
        p.set(Math.cos(a) * r, 0, -3 + Math.sin(a) * r);
        q.setFromAxisAngle(up, rnd() * Math.PI * 2);
        const hs = 0.5 + rnd() * 0.55;
        sc.set(hs, hs, hs);
        m4.compose(p, q, sc);
        spruceMatrices.push(m4.clone());
      }
      scene.add(createImpostor(spruceAtlas, { matrices: spruceMatrices }));

      const cherry = createTree({ species: "Cherry Bloom", seed: 101, height: 5.2, resolution: 256 });
      const cherryAtlas = await bakeImpostorAsync(renderer, cherry, { system: "billboard", tile: 192 });
      const cherryMatrices = [];
      for (let i = 0; i < 26; i++) {
        const a = ((195 + (i / 25) * 150) * Math.PI) / 180;
        const r = 19 + rnd() * 11;
        p.set(Math.cos(a) * r, 0, -3 + Math.sin(a) * r);
        q.setFromAxisAngle(up, rnd() * Math.PI * 2);
        const hs = 0.75 + rnd() * 0.65;
        sc.set(hs, hs, hs);
        m4.compose(p, q, sc);
        cherryMatrices.push(m4.clone());
      }
      scene.add(createImpostor(cherryAtlas, { matrices: cherryMatrices }));
    } catch (err) {
      console.error("[garden:trees]", err);
    }
  }


    const gltf = await new GLTFLoader().loadAsync("art/garden/arch_blockout.glb");
    {
      const root = gltf.scene;
      root.scale.setScalar(1.0);
      root.updateMatrixWorld(true);

      // Mirror-like gold reads cheap in daylight; use satin champagne instead.
      root.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        const mn = o.material.name || "";
        if (mn === "Gold") {
          o.material.color.setHex(0xd9bd8c);
          o.material.metalness = 0.22;
          o.material.roughness = 0.5;
          o.material.envMapIntensity = 0.55;
          o.material.needsUpdate = true;
        } else if (mn === "GoldDark") {
          o.material.color.setHex(0xb99d70);
          o.material.metalness = 0.18;
          o.material.roughness = 0.58;
          o.material.envMapIntensity = 0.45;
          o.material.needsUpdate = true;
        } else if (mn === "RibbonGold") {
          o.material.color.setHex(0xe6d2ac);
          o.material.metalness = 0.12;
          o.material.roughness = 0.62;
          o.material.envMapIntensity = 0.4;
          o.material.needsUpdate = true;
        }
      });

      const staticGroups = new Map();
      const fabGroups = new Map();
      const flowerTypes = {};
      const toRemove = [];

      root.traverse((o) => {
        if (!o.isMesh) return;
        const name = o.name || "";
        if (name.startsWith("Fab")) {
          const typeKey = name.split(".")[0];
          if (!flowerTypes[typeKey]) flowerTypes[typeKey] = { geo: o.geometry, mat: o.material };
          const key = o.geometry.uuid + "|" + (o.material ? o.material.uuid : "");
          let g = fabGroups.get(key);
          if (!g) { g = { geo: o.geometry, mat: o.material, matrices: [], typeKey }; fabGroups.set(key, g); }
          g.matrices.push(o.matrixWorld.clone());
          toRemove.push(o);
        } else if (name.startsWith("FrameRibbon_") || name.startsWith("Frame_") || name.startsWith("Photo_")) {
          toRemove.push(o);
        } else {
          const key = o.material ? o.material.uuid : "none";
          let g = staticGroups.get(key);
          if (!g) { g = { mat: o.material, geoms: [] }; staticGroups.set(key, g); }
          const geom = (o.index ? o.geometry.toNonIndexed() : o.geometry.clone());
          geom.applyMatrix4(o.matrixWorld);
          g.geoms.push(geom);
          toRemove.push(o);
        }
      });

      for (const o of toRemove) o.removeFromParent();

      // Static arch structure merged per material (arch + columns + rails -> 2 draws)
      const staticDraws = [];
      for (const g of staticGroups.values()) {
        const merged = BufferGeometryUtils.mergeGeometries(g.geoms, false);
        g.geoms.forEach((x) => x.dispose());
        if (!merged) continue;
        const m = new THREE.Mesh(merged, g.mat);
        m.castShadow = true;
        m.receiveShadow = true;
        m.frustumCulled = false;
        scene.add(m);
        staticDraws.push(m);
      }

      // Fab flowers -> InstancedMeshes (MASK alphaTest 0.45, no shadow cast).
      // Budget: subsample the heavy blooms and scale the kept ones up (peony 1,601 tris vs rose 445).
      const flowerKeep = { Fab_peony: { stride: 30, scale: 1.35 }, Fab_rose: { stride: 4, scale: 1.35 }, Fab_climbing: { stride: 2, scale: 1.35 } };
      let flowerInstances = 0;
      const flowerDraws = [];
      for (const g of fabGroups.values()) {
        const mat = g.mat;
        mat.alphaTest = 0.45;
        mat.transparent = false;
        mat.depthWrite = true;
        mat.side = THREE.DoubleSide;
        mat.metalness = 0;
        mat.roughness = 0.62;
        mat.envMapIntensity = 0.55;
        addFlowerSway(mat);
        mat.needsUpdate = true;
        const rule = flowerKeep[g.typeKey] || { stride: 1, scale: 1 };
        const kept = g.matrices.filter((_, i) => i % rule.stride === 0);
        const im = new THREE.InstancedMesh(g.geo, mat, kept.length);
        const m4 = new THREE.Matrix4();
        const sc3 = new THREE.Vector3(rule.scale, rule.scale, rule.scale);
        kept.forEach((m, i) => { m4.copy(m).scale(sc3); im.setMatrixAt(i, m4); });
        im.instanceMatrix.needsUpdate = true;
        im.castShadow = false;
        im.receiveShadow = false;
        im.frustumCulled = false;
        scene.add(im);
        flowerInstances += kept.length;
        flowerDraws.push(im);
      }

      buildGarden(flowerTypes);
      await buildTreeGenGarden();
    }

  const CAMERA_TRACK = [
    { t: 0.00, p: [0, 1.65, 13.8], l: [0, 2.25, 9.5], fov: 68 },
    { t: 0.08, p: [0, 1.75, 17.6], l: [0, 2.55, 9.5], fov: 54 },
    { t: 0.20, p: [0, 1.6, 12.8], l: [0, 2.1, 9.4], fov: 52 },
    { t: 0.26, p: [0, 1.55, 8.4], l: [0, 1.7, 6.5], fov: 52 },
    { t: 0.34, p: [0, 1.55, 4.9], l: [0, 1.6, 2.5], fov: 52 },
    { t: 0.40, p: [-0.15, 2.05, -0.4], l: [-0.95, 2.05, -1.1], fov: 40 },
    { t: 0.44, p: [0, 1.7, -1.4], l: [0, 1.55, -3.8], fov: 50 },
    { t: 0.49, p: [0, 1.55, -2.9], l: [0, 1.5, -6.2], fov: 52 },
    { t: 0.53, p: [0, 1.55, -3.9], l: [0, 1.5, -9.0], fov: 54 },
    { t: 0.60, p: [0, 1.6, -4.15], l: [0, 2.1, -14.0], fov: 54 },
    { t: 0.67, p: [0, 1.64, -4.3], l: [0, 2.4, -14.0], fov: 57 },
    { t: 0.79, p: [0.22, 1.7, -4.1], l: [0, 2.9, -14.0], fov: 60 },
    { t: 0.90, p: [0, 1.78, -3.85], l: [0, 3.05, -14.0], fov: 61 },
    { t: 1.00, p: [0, 1.82, -3.8], l: [0, 3.15, -14.0], fov: 60 },
    // dock onto the pavilion portrait (1..1.5); updateDockKey() sets the last key for the stage size
    { t: 1.22, p: [0, 1.8, -7.4], l: [0, 1.95, PORTRAIT_Z], fov: 55 },
    { t: 1.50, p: [0, PORTRAIT_Y, PORTRAIT_Z + 1.2], l: [0, PORTRAIT_Y, PORTRAIT_Z], fov: 50 },
  ];
  // Portrait screens have a very narrow horizontal FOV; widen vertical FOV so the garden stays visible.
  function portraitFovScale(aspect) {
    if (aspect >= 0.8) return 1;
    return Math.max(1, Math.min(1.5, 0.72 / aspect));
  }
  // At the swap .door-photo shows hero.jpg cover-fit and centred, scaled 1.16 by main.mjs.
  // Stop the camera where the portrait (the plate's full-height middle) lands on the same pixels.
  let dockW = 0;
  let dockH = 0;
  function updateDockKey(W, H) {
    dockW = W;
    dockH = H;
    const key = CAMERA_TRACK[CAMERA_TRACK.length - 1];
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(Math.min(100, key.fov * portraitFovScale(W / H)) / 2));
    const shownH = 9 * Math.max(W / 16, H / 9) * 1.16;
    key.p[2] = PORTRAIT_Z + (PORTRAIT_H * H) / (2 * tanHalf * shownH);
  }
  function easeRange(e0, e1, x) {
    const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  }
  const _look = new THREE.Vector3();
  // Non-uniform Hermite spline through the keyframes: C1-continuous across keys. Returns the vertical FOV.
  function applyCamera(camera, progress) {
    let i = 0;
    while (i < CAMERA_TRACK.length - 2 && progress > CAMERA_TRACK[i + 1].t) i++;
    const k0 = CAMERA_TRACK[Math.max(0, i - 1)];
    const k1 = CAMERA_TRACK[i];
    const k2 = CAMERA_TRACK[i + 1];
    const k3 = CAMERA_TRACK[Math.min(CAMERA_TRACK.length - 1, i + 2)];
    const span = Math.max(1e-6, k2.t - k1.t);
    const u = Math.min(1, Math.max(0, (progress - k1.t) / span));
    const u2 = u * u;
    const u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1;
    const h10 = u3 - 2 * u2 + u;
    const h01 = -2 * u3 + 3 * u2;
    const h11 = u3 - u2;
    const comp = (get, idx) => {
      const v1 = get(k1)[idx];
      const v2 = get(k2)[idx];
      const m1 = k2.t - k0.t > 1e-6 ? (v2 - get(k0)[idx]) / (k2.t - k0.t) : 0;
      // The last key is the dock: arrive at rest so the canvas → photo swap starts on a still frame.
      const m2 = k2 !== k3 && k3.t - k1.t > 1e-6 ? (get(k3)[idx] - v1) / (k3.t - k1.t) : 0;
      return h00 * v1 + h10 * span * m1 + h01 * v2 + h11 * span * m2;
    };
    camera.position.set(comp((k) => k.p, 0), comp((k) => k.p, 1), comp((k) => k.p, 2));
    _look.set(comp((k) => k.l, 0), comp((k) => k.l, 1), comp((k) => k.l, 2));
    camera.lookAt(_look);
    return Math.min(100, comp((k) => [k.fov], 0) * portraitFovScale(camera.aspect));
  }
  function setGate(open) {
    gateLeft.rotation.y = open * 1.35;
    gateRight.rotation.y = -open * 1.35;
  }
  // Hero walk: u runs 0 → HANDOFF_U, where main.mjs starts fading the canvas onto .door-photo.
  // Hero envelope → door opens → rose arches → garden → pavilion → dock onto the portrait.
  const HANDOFF_U = 4.91;
  const pace = monotoneCurve([[0, 0], [0.183, 0.053], [0.326, 0.133], [0.53, 0.267], [0.692, 0.4], [0.855, 0.667], [0.94, 0.95], [1, 1]]);
  let trackT = 0;
  function frame(u, camera, W, H) {
    if (W !== dockW || H !== dockH) updateDockKey(W, H);
    trackT = 1.5 * pace(Math.min(1, Math.max(0, u / HANDOFF_U)));
    setGate(easeRange(0.10, 0.20, trackT));
    return applyCamera(camera, trackT);
  }
  // Later sections (photos → gifts → guestbook → closing): glide down the garden path, gate open.
  // forward is the path distance (≈ -4.3 … 29.4 m); turn swings the view sideways.
  function street(forward, turn, time, camera) {
    trackT = 1;
    setGate(1);
    const z = 13.8 - ((forward + 4.3) / 33.7) * 22.8;
    const x = 0.25 * Math.sin(0.59 * forward) * (1 - turn) - 0.9 * turn + 0.18 * Math.sin(time * 0.52);
    camera.position.set(x, 1.6 + 0.06 * Math.cos(time * 0.81), z);
    _look.set(x + 0.14 * Math.sin(0.3 * forward) + 0.7 * turn, 1.62 + 0.04 * Math.sin(0.48 * forward), z - 10);
    camera.lookAt(_look);
  }
  function update(time, dt, camera) {
    for (const chain of treeChains) chain.update(camera);
    for (const tree of windTrees) tree.updateWind(time, 0.3);
    flowerSwayTime.value = time;
    sky.material.uniforms.uTime.value = time;
    mist.material.uniforms.uTime.value = time;
    // The portrait waits in the pavilion's shade and reaches full brightness as the camera settles on it.
    portraitMat.color.setScalar(0.34 + 0.66 * easeRange(1.03, 1.5, trackT));
    const pp = petalGeo.attributes.position.array;
    for (let i = 0; i < petalN; i++) {
      pp[i * 3 + 1] -= dt * 0.12;
      pp[i * 3] += Math.sin(time + i) * dt * 0.03;
      if (pp[i * 3 + 1] < 0) pp[i * 3 + 1] = 4;
    }
    petalGeo.attributes.position.needsUpdate = true;
    if (gardenFx) {
      const sp = gardenFx.sprayPos;
      const sv = gardenFx.sprayVel;
      for (let i = 0; i < gardenFx.sprayN; i++) {
        sv[i * 3 + 1] -= 2.6 * dt;
        sp[i * 3] += sv[i * 3] * dt;
        sp[i * 3 + 1] += sv[i * 3 + 1] * dt;
        sp[i * 3 + 2] += sv[i * 3 + 2] * dt;
        const dx = sp[i * 3];
        const dz = sp[i * 3 + 2] - gardenFx.fz;
        if (sp[i * 3 + 1] < 0.48 || dx * dx + dz * dz > 1.2) gardenFx.resetSpray(i);
      }
      gardenFx.sprayGeo.attributes.position.needsUpdate = true;
      const dp = gardenFx.dustPos;
      const db = gardenFx.dustBasePos;
      const ph = gardenFx.dustPhase;
      for (let i = 0; i < gardenFx.dustN; i++) {
        dp[i * 3] = db[i * 3] + Math.sin(time * 0.35 + ph[i]) * 0.5;
        dp[i * 3 + 1] = db[i * 3 + 1] + Math.sin(time * 0.5 + ph[i] * 1.7) * 0.28;
        dp[i * 3 + 2] = db[i * 3 + 2] + Math.cos(time * 0.28 + ph[i]) * 0.4;
      }
      gardenFx.dustGeo.attributes.position.needsUpdate = true;
    }
  }
  return { scene, frame, street, update };
}
