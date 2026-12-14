import {
  BoxGeometry,
  BufferAttribute,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  Shape,
  Vector3,
  WebGLRenderer,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { fieldLinkage as linkage, solvePumpjack } from "../../lib/pumpjackKinematics.js";

const iron = 0x24272a,
  black = 0x101315,
  steel = 0x42464a,
  oxide = 0x482d23;
const paint = 0xe44c13,
  edge = 0xff6f2a,
  darkRed = 0x942906,
  silver = 0x777976;
const pivot = -linkage.P[1],
  radius = linkage.R;
const halfPi = Math.PI / 2;

// Pencil contours follow real mesh creases. Suppress internal triangulation on
// the flat sides of the beam, curved horsehead, counterweights and motor.
function markCreases(geometry) {
  const position = geometry.attributes.position;
  const barycentric = new Float32Array(position.count * 3);
  const drawn = new Float32Array(position.count * 3).fill(1);
  const edges = new Map();
  const point = (i) => new Vector3().fromBufferAttribute(position, i);
  const key = (p) =>
    p
      .toArray()
      .map((n) => Math.round(n * 10000))
      .join(",");
  for (let i = 0; i < position.count; i += 3) {
    const a = point(i),
      b = point(i + 1),
      c = point(i + 2);
    const corners = [key(a), key(b), key(c)];
    const normal = b.sub(a).cross(c.sub(a)).normalize();
    for (let j = 0; j < 3; j++) {
      barycentric[3 * (i + j) + j] = 1;
      const id = [corners[(j + 1) % 3], corners[(j + 2) % 3]].sort().join(":");
      const other = edges.get(id);
      if (other && normal.dot(other.normal) > 0.82) {
        for (let n = 0; n < 3; n++) {
          drawn[3 * (i + n) + j] = 0;
          drawn[3 * (other.i + n) + other.j] = 0;
        }
      } else edges.set(id, { i, j, normal });
    }
  }
  geometry.setAttribute("bary", new BufferAttribute(barycentric, 3));
  geometry.setAttribute("drawn", new BufferAttribute(drawn, 3));
}

function chalkMaterial() {
  return new ShaderMaterial({
    vertexColors: true,
    uniforms: { daylight: { value: 0 }, night: { value: 0 }, scale: { value: 1 } },
    vertexShader: `
      attribute vec3 bary, drawn;
      varying vec3 edgeCoord, visibleEdge, norm, p, tint;
      void main(){
        p=position;
        edgeCoord=bary;
        visibleEdge=drawn;
        norm=normalize(normalMatrix*normal);
        tint=color;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float daylight,night,scale;
      varying vec3 edgeCoord, visibleEdge, norm, p, tint;
      float hash(vec2 f) {
        vec3 x=fract(f.xyx*.1031);
        x+=dot(x,x.yzx+33.33);
        return fract((x.x+x.y)*x.z);
      }
      void main() {
        vec2 pixel=gl_FragCoord.xy/scale;
        vec3 N=normalize(norm);
        vec3 dist=edgeCoord/(fwidth(edgeCoord)*scale+0.00001)+(1.-visibleEdge)*20.;
        float d=min(dist.x,min(dist.y,dist.z));
        float grain=hash(floor(pixel*1.55));
        float clump=hash(floor(pixel*.38));
        float waviness=sin(pixel.x*.38+pixel.y*.13)*.11+sin(pixel.y*.48)*.12;
        float outline=1.-smoothstep(.28,1.08,d+waviness+(grain+clump-1.)*.48);
        float orange=step(tint.g*2.1+.05,tint.r);
        vec3 slate=vec3(.099,.108,.098);
        vec3 pastel=mix(vec3(.995,.969,.887),vec3(1.,.55,.215),orange);
        pastel=mix(pastel,vec3(.61,.79,1.),night*.44);
        float face=max(0.,dot(N,normalize(vec3(-.7,.84,.41))));
        float highlight=clamp(.04+face*.5+tint.r*.27,0.,.8);
        vec2 uv=vec2(p.x+p.z*.37,p.y+p.z*.24);
        float line=sin((uv.x-uv.y*.83)*77.+sin(uv.y*15.)*.7+grain*.66);
        float hatch=smoothstep(.32,.95,line);
        float crossHatch=smoothstep(.73,.97,sin((uv.x+uv.y*.97)*113.+clump*.9));
        float dust=grain*.58+clump*.23+.19;
        float shade=highlight*(.24+.85*hatch+.55*crossHatch)+.045+daylight*.1;
        shade+=orange*(.24+.36*hatch+.09*crossHatch);
        float ink=max(shade, outline*(.88+face*.28));
        ink=clamp(ink*(.44+dust*.85),.0,1.);
        gl_FragColor=vec4(mix(slate,pastel,ink),1.);
      }`,
  });
}

// Build rigid assemblies as one geometry each, including fasteners and bracing.
function assembly(parent, material, build) {
  const shapes = [];
  const add = (geom, x, y, z, shade, angle = 0) => {
    const g = geom.index ? geom.toNonIndexed() : geom;
    markCreases(g);
    g.rotateZ(angle);
    g.translate(x, y, z);
    g.deleteAttribute("uv");
    const count = g.attributes.position.count,
      rgb = new Color(shade),
      values = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) rgb.toArray(values, 3 * i);
    g.setAttribute("color", new BufferAttribute(values, 3));
    shapes.push(g);
  };
  const box = (x, y, z, w, h, d, color = iron, angle = 0) =>
    add(new BoxGeometry(w, h, d), x, y, z, color, angle);
  const rod = (x, y, z, r, h, color = black, axis = "y", facets = 16) => {
    const g = new CylinderGeometry(r, r, h, facets);
    if (axis === "z") g.rotateX(halfPi);
    if (axis === "x") g.rotateZ(halfPi);
    add(g, x, y, z, color);
  };
  const bar = (a, b, width, depth, color = iron) => {
    const start = new Vector3(...a),
      end = new Vector3(...b);
    const g = new BoxGeometry(width, depth, start.distanceTo(end));
    g.lookAt(end.clone().sub(start));
    const m = start.lerp(end, 0.5);
    add(g, m.x, m.y, m.z, color);
  };
  const plate = (points, z, d, color) => {
    const s = new Shape();
    points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    s.closePath();
    add(new ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), 0, 0, z - d * 0.5, color);
  };
  const bolt = (x, y, z, r = 0.045) => rod(x, y, z, r, 0.065, steel, "z", 6);
  build({ box, rod, bar, plate, bolt });
  const mesh = new Mesh(mergeGeometries(shapes), material);
  shapes.forEach((g) => g.dispose());
  parent.add(mesh);
  return mesh;
}

function foundation({ box, rod, bar, plate, bolt }) {
  // Skid rails, concrete pads and the two A-frames.
  box(1.82, 0.04, 0, 7.61, 0.18, 2.36, iron);
  for (const side of [-1, 1]) {
    box(1.8, 0.22, side * 0.91, 7.56, 0.26, 0.21);
    box(1.8, 0.34, side * 0.91, 7.62, 0.05, 0.32, steel);
    for (const foot of [-1.5, 1.58]) {
      const a = [foot, 0.33, side * 0.91],
        b = [foot * 0.052, 5.41, side * 0.4];
      bar(a, b, 0.19, 0.18, iron);
      bar([foot - 0.092, 0.33, side * 0.91], [b[0] - 0.092, 5.42, side * 0.4], 0.048, 0.26, steel);
      bar([foot + 0.096, 0.33, side * 0.91], [b[0] + 0.096, 5.42, side * 0.4], 0.04, 0.26, black);
      box(foot, 0.39, side * 0.91, 0.56, 0.105, 0.38, black);
      for (const dx of [-0.2, 0.2]) rod(foot + dx, 0.47, side * 0.91, 0.036, 0.12, steel);
      bar(a, [-foot * 0.48, 2.81, side * 0.67], 0.078, 0.075);
      bar([foot * 0.52, 2.8, side * 0.67], [-foot * 0.115, 5.12, side * 0.422], 0.066, 0.066);
    }
    box(0, 2.76, side * 0.677, 1.73, 0.14, 0.15);
    // Open web of the pedestal beneath the gearbox.
    plate(
      [
        [1.88, 0.32],
        [2.2, 1.78],
        [3.64, 1.78],
        [3.96, 0.32],
      ],
      side * 0.41,
      0.12,
      black
    );
    for (let i = 0; i < 4; i++) box(2.23 + i * 0.46, 1, side * 0.5, 0.05, 1.14, 0.09);
    box(2.9, 1.6, side * 0.42, 1.83, 0.14, 0.21);
    box(0, 5.31, side * 0.4, 0.77, 0.11, 0.37, black);
    box(0, 5.46, side * 0.4, 0.45, 0.23, 0.32);
  }
  for (const x of [-1.5, 1.5]) {
    bar([x, 0.36, -0.91], [x * 0.51, 2.77, 0.66], 0.066, 0.08, steel);
    bar([x, 0.36, 0.91], [x * 0.51, 2.77, -0.66], 0.066, 0.08);
    box(x * 0.53, 2.75, 0, 0.108, 0.12, 1.34, black);
  }
  rod(0, 5.54, 0, 0.17, 1.25, black, "z");
  rod(0, 5.54, 0.68, 0.11, 0.15, steel, "z");
  bolt(0, 5.54, 0.77, 0.069);

  // Access ladder, bent handrails, service platform.
  for (const x of [-0.92, -0.53]) {
    bar([x - 0.38, 0.35, 1.03], [x + 0.46, 5.27, 0.62], 0.042, 0.046, black);
    bar([x + 0.46, 5.27, 0.62], [x + 0.5, 5.56, 0.55], 0.04, 0.04);
  }
  for (let i = 0; i < 16; i++) box(-1.068 + i * 0.051, 0.6 + i * 0.296, 1.01 - i * 0.025, 0.42, 0.031, 0.043);
  box(-0.12, 4.66, 0, 1.41, 0.095, 1.4);
  for (const z of [-0.65, 0.65]) {
    for (const y of [5, 5.34]) box(-0.12, y, z, 1.42, 0.028, 0.03, black);
    for (const x of [-0.817, 0.58]) box(x, 5, z, 0.034, 0.71, 0.034, black);
  }

  // Gear reducer, electric motor, pulley and belt guard.
  box(2.92, 1.98, 0, 1.51, 0.72, 1.05);
  rod(2.92, 2.08, 0, 0.51, 1.44, black, "z");
  rod(2.92, 2.08, 0, 0.21, 2.16, steel, "z");
  rod(3.66, 1.91, 0, 0.35, 1.27, iron, "z");
  box(4.83, 0.57, 0, 1.28, 0.41, 1.51, iron);
  rod(4.85, 1.02, 0, 0.426, 1.16, black, "z");
  for (let i = 0; i < 9; i++) rod(4.85, 1.02, 0.47 - i * 0.114, 0.44, 0.05, iron, "z");
  plate(
    [
      [3.41, 1.61],
      [3.34, 2.16],
      [3.71, 2.33],
      [4.99, 1.44],
      [5.2, 0.94],
      [4.69, 0.7],
    ],
    0.55,
    0.31,
    iron
  );
  bar([3.66, 2.32, 0.73], [5.01, 1.43, 0.73], 0.05, 0.048, steel);
  for (let i = 0; i < 5; i++) box(4.88, 0.92 + i * 0.064, 0.72, 0.43, 0.023, 0.035, black);
  // Safety rails with narrow verticals along the skid.
  for (const z of [-1.24, 1.24]) {
    for (let i = 0; i < 5; i++) box(1.55 + i, 1.04, z, 0.042, 1.54, 0.04, black);
    for (const y of [0.43, 1.08, 1.8]) box(3.55, y, z, 4.05, 0.041, 0.044, iron);
    for (let i = 0; i < 28; i++) box(1.59 + i * 0.145, 1.11, z, 0.011, 1.38, 0.013, black);
    for (const y of [0.43, 1.8]) box(5.55, y, 0, 0.04, 0.04, 2.54);
  }
  // Wellhead, stuffing box, valves, flowline, control cabinet and cabling.
  const x = -radius;
  rod(x, 0.64, 0, 0.121, 1.36, black);
  for (const y of [0.17, 0.46, 0.76, 1.05, 1.18]) rod(x, y, 0, 0.205, 0.072, iron);
  rod(x, 1.36, 0, 0.077, 0.31, silver);
  rod(x, 1.48, 0, 0.114, 0.096, black);
  rod(x, 0.83, 0, 0.097, 1.15, iron, "x");
  rod(x - 0.41, 0.83, 0, 0.188, 0.075, steel, "x");
  rod(x - 0.54, 0.83, 0, 0.2, 0.039, black, "x");
  box(x + 0.48, 0.85, 0, 0.32, 0.27, 0.29);
  rod(x + 0.46, 1.08, 0, 0.048, 0.42);
  rod(x + 0.46, 1.28, 0, 0.123, 0.054, oxide);
  rod(x + 1.05, 0.83, 0, 0.072, 1, black, "x");
  rod(x + 1.54, 0.46, 0, 0.07, 0.85);
  rod(x + 0.68, 0.22, 0, 0.055, 3.48, black, "x");
  box(-5.35, 0.6, 0.29, 0.057, 1.36, 0.057);
  box(-5.35, 1.12, 0.29, 0.43, 0.68, 0.29, iron);
  box(-5.35, 1.12, 0.45, 0.38, 0.615, 0.04, black);
  box(-5.35, 1.21, 0.48, 0.21, 0.072, 0.02, paint);
  for (const x of [-3.6, -2.58]) {
    box(x, 0.4, -0.34, 0.05, 0.9, 0.05);
    box(x, 0.64, -0.34, 0.11, 0.18, 0.13);
  }
  rod(-3.04, 0.67, -0.34, 0.037, 2.42, black, "x");
}

function walkingBeam({ box, rod, plate, bolt, bar }) {
  box(-0.45, 0.15, 0, 7.42, 0.44, 0.33);
  for (const y of [-0.08, 0.39]) box(-0.45, y, 0, 7.46, 0.067, 0.61, y < 0 ? black : steel);
  for (let i = 0; i < 10; i++) box(-3.8 + i * 0.74, 0.15, 0, 0.045, 0.42, 0.57, iron);
  for (const x of [-3.7, -0.17, 0.17, 2.87, 3.14]) {
    box(x, 0.145, 0, 0.16, 0.421, 0.59, black);
    for (const y of [0.27, 0.025]) bolt(x, y, 0.31, 0.041);
  }
  box(0, -0.14, 0, 0.81, 0.18, 0.73, black);
  box(3.05, -0.16, 0, 0.46, 0.21, 0.52, iron);
  rod(3.05, -0.27, 0, 0.15, 2.13, black, "z");
  // The curved face stays tangent to the vertical bridle throughout the stroke.
  const face = [];
  for (let i = 0; i <= 28; i++) {
    const a = -0.47 + (i * 0.864) / 28;
    face.push([-radius * Math.cos(a), radius * Math.sin(a)]);
  }
  const inner = face.map(([x, y]) => [x + 0.08, y]).reverse();
  plate([...face, ...inner], 0, 0.75, darkRed);
  for (const side of [-1, 1]) {
    const z = side * 0.378;
    plate([...face, [-3.43, 0.51], [-3.43, -0.22], [-3.73, -1.25]], z, 0.091, side === 1 ? paint : darkRed);
    plate([...face, ...inner], z + 0.049, 0.04, edge);
    for (const [x, y] of [
      [-4.17, 1.64],
      [-4.11, -1.805],
      [-3.69, 0.44],
      [-3.69, -0.28],
    ]) {
      bar([x, y, z], [-4.56, 0, z], 0.054, 0.158, darkRed);
    }
    for (const y of [-0.12, 0.24]) bolt(-3.7, y, z + 0.048, 0.066);
    for (let i = 2; i < 27; i += 4) bolt(face[i][0] + 0.148, face[i][1], z + 0.039, 0.032);
  }
  for (const i of [0, 8, 21, 28]) rod(face[i][0] + 0.086, face[i][1], 0, 0.073, 0.91, iron, "z");
  rod(-3.79, 0.58, 0, 0.092, 1.02, black, "z");
  box(-3.9, 0.55, 0, 0.33, 0.22, 0.66, darkRed);
  box(-3.34, 0.53, 0, 0.092, 0.27, 0.095, black);
}

function wheel({ box, rod, plate, bolt }) {
  for (const sign of [-1, 1]) {
    const z = sign * 0.804;
    box(0.53, 0, z, 1.62, 0.32, 0.18, iron);
    rod(0, 0, z, 0.29, 0.29, black, "z");
    rod(0, 0, z, 0.191, 0.35, steel, "z");
    rod(0.93, 0, z, 0.146, 0.49, iron, "z");
    const wedge = [];
    for (const r of [1.53, 1.005]) {
      for (let k = -12; k <= 12; k++) {
        const a = k * 0.061 * (r === 1.53 ? 1 : -1);
        wedge.push([r * Math.cos(a), r * Math.sin(a)]);
      }
    }
    plate(wedge, z, 0.245, iron);
    for (let i = -1; i <= 1; i++) {
      box(0.984, i * 0.315, z, 0.64, 0.105, 0.31, black, i * 0.35);
      bolt(1.28, i * 0.421, z + 0.14, 0.078);
    }
  }
}

export function createPump(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true });
  if (!gl) return null;
  const renderer = new WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true });
  const scene = new Scene(),
    camera = new OrthographicCamera(-6.2, 6.2, 9.3, -0.84, 0.1, 80);
  camera.position.set(0, 0, 30);
  const model = new Group();
  scene.add(model);
  const metal = chalkMaterial();
  const part = (draw) => assembly(model, metal, draw);
  part(foundation);
  const beam = part(walkingBeam),
    crank = part(wheel);
  beam.position.y = pivot;
  crank.position.set(linkage.C[0], -linkage.C[1], 0);
  const arms = part(({ box, rod, bolt }) => {
    for (const z of [-1.022, 1.022]) {
      box(0, linkage.L / 2, z, 0.106, linkage.L, 0.074, iron);
      for (const y of [0, linkage.L]) {
        box(0, y, z, 0.195, 0.32, 0.136);
        rod(0, y, z, 0.135, 0.17, black, "z");
        bolt(0, y, z + 0.087, 0.085);
      }
    }
  });
  const cables = part(({ rod }) => {
    for (const z of [-0.25, 0.25]) rod(-radius, -0.5, z, 0.015, 1);
  });
  cables.position.y = pivot;
  const rod = part(({ rod }) => rod(-radius, 0.5, 0, 0.029, 1, silver));
  rod.position.y = 1.4;
  const carrier = part(({ box, rod }) => {
    box(-radius, 0, 0, 0.144, 0.138, 0.76, black);
    rod(-radius, 0.08, 0, 0.067, 0.37, iron);
    for (const z of [-0.25, 0.25]) rod(-radius, 0.076, z, 0.046, 0.24, black);
  });
  return {
    size({ cx, base, unit, dpr }) {
      const w = unit * 12.4,
        h = unit * 10.14;
      canvas.style.cssText = `left:${cx - w / 2}px;top:${base - unit * 9.3}px;width:${w}px;height:${h}px`;
      renderer.setPixelRatio(Math.min(2, Math.max(dpr, 1.35)));
      renderer.setSize(w, h, false);
      metal.uniforms.scale.value = renderer.getPixelRatio();
    },
    render(theta, yaw, pitch, mode) {
      const { phi, K, E, carrierY } = solvePumpjack(theta, linkage);
      beam.rotation.z = -phi;
      crank.rotation.z = -theta;
      arms.position.set(K[0], -K[1], 0);
      arms.rotation.z = Math.atan2(K[0] - E[0], K[1] - E[1]);
      carrier.position.y = -carrierY;
      cables.scale.y = pivot + carrierY;
      rod.scale.y = -carrierY - 1.4;
      model.rotation.set(pitch, yaw, 0, "XYZ");
      metal.uniforms.daylight.value = Number(mode === "day");
      metal.uniforms.night.value = Number(mode === "night");
      renderer.render(scene, camera);
    },
    dispose() {
      model.children.forEach((mesh) => mesh.geometry.dispose());
      metal.dispose();
      renderer.dispose();
    },
  };
}
