import * as THREE from 'three';

const MAGIC_SHIELD_VERTEX = /* glsl */ `
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vObjPos;

  void main() {
    vObjPos = position;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const MAGIC_SHIELD_INNER_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uAlpha;
  uniform float uBurst;
  uniform float uClipBottom;
  uniform float uHexGrid;
  uniform vec3 uCoreColor;
  uniform vec3 uRimColor;
  uniform vec3 uSparkColor;

  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vObjPos;

  float hexEdgeDist(vec2 p) {
    vec2 r = vec2(1.0, 1.7320508);
    vec2 h = r * 0.5;
    vec2 a = mod(p, r) - h;
    vec2 b = mod(p - h, r) - h;
    vec2 gv = dot(a, a) < dot(b, b) ? a : b;
    return 0.5 - max(abs(gv.x), dot(abs(gv), normalize(r)));
  }

  float triplanarHexGrid(vec3 p, float scale) {
    vec3 w = pow(abs(p), vec3(6.0));
    w /= max(w.x + w.y + w.z, 0.0001);
    float ex = 1.0 - smoothstep(0.018, 0.072, hexEdgeDist(p.zy * scale));
    float ey = 1.0 - smoothstep(0.018, 0.072, hexEdgeDist(p.xz * scale));
    float ez = 1.0 - smoothstep(0.018, 0.072, hexEdgeDist(p.xy * scale));
    return ex * w.x + ey * w.y + ez * w.z;
  }

  void main() {
    vec3 n = normalize(vNormalView);
    vec3 v = normalize(vViewPos);
    float ndotv = clamp(abs(dot(n, v)), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 1.65);

    // Smooth flowing arcane spectrum waves across the sphere
    vec3 p = normalize(vObjPos + vec3(0.0001));
    float flow1 = sin(p.y * 5.2 - uTime * 2.6 + sin(p.x * 3.4 + uTime * 1.4)) * 0.5 + 0.5;
    float flow2 = sin(p.x * 4.5 + p.z * 4.5 + uTime * 2.1) * 0.5 + 0.5;
    float auraWave = flow1 * 0.62 + flow2 * 0.38;

    float hexLine = uHexGrid > 0.5 ? triplanarHexGrid(p, 5.2) : 0.0;
    float hexWave = uHexGrid > 0.5 ? (0.45 + 0.55 * sin(p.y * 6.0 - uTime * 4.8)) : 0.0;
    float hexGlow = hexLine * (0.38 + 0.62 * fresnel + 0.35 * hexWave);

    float shimmer = pow(auraWave, 2.2) * (0.45 + fresnel * 0.85);
    vec3 baseCol = mix(uCoreColor, uRimColor, clamp(fresnel * 0.92 + auraWave * 0.25, 0.0, 1.0));
    vec3 col = mix(baseCol, uSparkColor, clamp(fresnel * 0.48 + shimmer * 0.42 + hexGlow * 0.65 + uBurst * 0.45, 0.0, 1.0));

    // Optional soft ground fade when enclosing floor-mounted towers
    float groundFade = uClipBottom > 0.0
      ? smoothstep(-0.92, -0.42, p.y)
      : 1.0;

    float pulse = 0.92 + 0.08 * sin(uTime * 4.2);
    float alpha = (0.14 + fresnel * 0.88 + shimmer * 0.22 + hexGlow * 0.52) * uAlpha * pulse * groundFade;
    gl_FragColor = vec4(col * (1.28 + hexGlow * 0.35 + uBurst * 0.65), clamp(alpha, 0.0, 1.0));
  }
`;

const MAGIC_SHIELD_HALO_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uAlpha;
  uniform float uBurst;
  uniform float uClipBottom;
  uniform vec3 uRimColor;
  uniform vec3 uSparkColor;

  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vObjPos;

  void main() {
    vec3 n = normalize(vNormalView);
    vec3 v = normalize(vViewPos);
    float ndotv = clamp(abs(dot(n, v)), 0.0, 1.0);

    // Zero hard edge at silhouette (ndotv -> 0), bright soft luminous ring around inner sphere
    float edgeFeather = pow(smoothstep(0.0, 0.56, ndotv), 1.45);
    float centerHollow = 0.38 + 0.62 * (1.0 - smoothstep(0.45, 1.0, ndotv));
    float haloProfile = edgeFeather * centerHollow;

    vec3 p = normalize(vObjPos + vec3(0.0001));
    float groundFade = uClipBottom > 0.0
      ? smoothstep(-0.92, -0.35, p.y)
      : 1.0;

    float breathe = 0.9 + 0.1 * sin(uTime * 3.6 + p.y * 2.5);
    vec3 col = mix(uRimColor, uSparkColor, 0.28 + uBurst * 0.45);
    float alpha = haloProfile * uAlpha * breathe * groundFade;
    gl_FragColor = vec4(col * (1.2 + uBurst * 0.5), clamp(alpha, 0.0, 1.0));
  }
`;

export interface MagicShieldMaterials {
  innerMat: THREE.ShaderMaterial;
  haloMat: THREE.ShaderMaterial;
}

export function createMagicShieldMaterials(options: {
  coreColor: number;
  rimColor: number;
  sparkColor?: number;
  coreAlpha?: number;
  haloAlpha?: number;
  clipBottom?: boolean;
  hexGrid?: boolean;
}): MagicShieldMaterials {
  const coreVec = new THREE.Color(options.coreColor);
  const rimVec = new THREE.Color(options.rimColor);
  const sparkVec = new THREE.Color(options.sparkColor ?? 0xe0f2fe);
  const clipFlag = options.clipBottom ? 1.0 : 0.0;
  const hexFlag = options.hexGrid ? 1.0 : 0.0;

  const innerMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uAlpha: { value: options.coreAlpha ?? 0.75 },
      uBurst: { value: 0 },
      uClipBottom: { value: clipFlag },
      uHexGrid: { value: hexFlag },
      uCoreColor: { value: coreVec },
      uRimColor: { value: rimVec },
      uSparkColor: { value: sparkVec },
    },
    vertexShader: MAGIC_SHIELD_VERTEX,
    fragmentShader: MAGIC_SHIELD_INNER_FRAGMENT,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  const haloMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uAlpha: { value: options.haloAlpha ?? 0.5 },
      uBurst: { value: 0 },
      uClipBottom: { value: clipFlag },
      uRimColor: { value: rimVec.clone() },
      uSparkColor: { value: sparkVec.clone() },
    },
    vertexShader: MAGIC_SHIELD_VERTEX,
    fragmentShader: MAGIC_SHIELD_HALO_FRAGMENT,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  return { innerMat, haloMat };
}
