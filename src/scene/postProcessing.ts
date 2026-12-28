import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import type { EnvironmentPreset } from '../core/environmentPresets';
import type { PostEffectSettings } from '../core/types';

export interface PostPipeline {
  setSize: (width: number, height: number, pixelRatio: number) => void;
  applySettings: (
    preset: EnvironmentPreset,
    effects: PostEffectSettings,
    sprintFactor: number,
    cinematicDof: boolean
  ) => void;
  render: (activeCamera: THREE.Camera, indoorActive: boolean, elapsed: number, focusDistance?: number) => void;
  dispose: () => void;
}

const FULLSCREEN_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Dual-camera (Orthographic + Perspective) 12-tap golden-angle SSAO shader
const SSAO_FRAG = /* glsl */ `
  precision highp float;
  #include <packing>

  uniform sampler2D tDepth;
  uniform vec2 uResolution;
  uniform float uNear;
  uniform float uFar;
  uniform float uIsOrtho;
  uniform float uOrthoW;
  uniform float uOrthoH;
  uniform float uTanHalfFov;
  uniform float uAspect;
  uniform float uRadius;
  uniform float uBias;
  uniform float uPower;

  varying vec2 vUv;

  float getLinearDepth(vec2 uv) {
    float packed = unpackRGBAToDepth(texture2D(tDepth, clamp(uv, 0.001, 0.999)));
    if (packed >= 0.9999) return uFar;
    float viewZ = uIsOrtho > 0.5
      ? orthographicDepthToViewZ(packed, uNear, uFar)
      : perspectiveDepthToViewZ(packed, uNear, uFar);
    return -viewZ;
  }

  vec3 getViewPos(vec2 uv, float depth) {
    vec2 ndc = uv * 2.0 - 1.0;
    if (uIsOrtho > 0.5) {
      return vec3(ndc.x * uOrthoW * 0.5, ndc.y * uOrthoH * 0.5, -depth);
    }
    return vec3(ndc.x * uTanHalfFov * uAspect * depth, ndc.y * uTanHalfFov * depth, -depth);
  }

  float ign(vec2 p) {
    return fract(52.9829189 * fract(0.06711056 * p.x + 0.00583715 * p.y));
  }

  void main() {
    float centerD = getLinearDepth(vUv);
    if (centerD >= uFar * 0.985) {
      gl_FragColor = vec4(1.0, 1.0, 1.0, 1.0);
      return;
    }

    vec3 centerP = getViewPos(vUv, centerD);
    vec2 texel = 1.0 / max(uResolution, vec2(1.0));

    // Reconstruct crisp view-space normal using shortest finite depth differences
    float dR = getLinearDepth(vUv + vec2(texel.x, 0.0));
    float dL = getLinearDepth(vUv - vec2(texel.x, 0.0));
    float dU = getLinearDepth(vUv + vec2(0.0, texel.y));
    float dD = getLinearDepth(vUv - vec2(0.0, texel.y));

    vec3 dPdx = abs(dR - centerD) < abs(centerD - dL)
      ? getViewPos(vUv + vec2(texel.x, 0.0), dR) - centerP
      : centerP - getViewPos(vUv - vec2(texel.x, 0.0), dL);
    vec3 dPdy = abs(dU - centerD) < abs(centerD - dD)
      ? getViewPos(vUv + vec2(0.0, texel.y), dU) - centerP
      : centerP - getViewPos(vUv - vec2(0.0, texel.y), dD);

    vec3 N = normalize(cross(dPdx, dPdy));
    if (dot(N, -centerP) < 0.0 && uIsOrtho < 0.5) N = -N;

    // World-space radius projected into screen UV space (stays physically consistent on zoom!)
    vec2 uvRadius = uIsOrtho > 0.5
      ? vec2(uRadius / max(0.5, uOrthoW), uRadius / max(0.5, uOrthoH))
      : vec2(
          uRadius / max(0.5, 2.0 * centerD * uTanHalfFov * uAspect),
          uRadius / max(0.5, 2.0 * centerD * uTanHalfFov)
        );
    uvRadius = clamp(uvRadius, texel * 1.5, vec2(0.045));

    float baseAngle = ign(gl_FragCoord.xy) * 6.2831853;
    float occ = 0.0;
    const float goldenAngle = 2.39996323;

    for (int i = 0; i < 12; i++) {
      float fi = float(i) + 0.5;
      float r = sqrt(fi / 12.0);
      float theta = baseAngle + fi * goldenAngle;
      vec2 sampleUv = vUv + vec2(cos(theta), sin(theta)) * uvRadius * r;
      float sD = getLinearDepth(sampleUv);
      vec3 sP = getViewPos(sampleUv, sD);
      vec3 diff = sP - centerP;
      float dist = length(diff);
      if (dist > 0.001 && dist < uRadius * 2.2) {
        float rangeCheck = smoothstep(uRadius * 2.2, uRadius * 0.25, dist);
        float ndotd = max(0.0, dot(N, diff / dist) - uBias);
        occ += ndotd * rangeCheck;
      }
    }

    float ao = 1.0 - clamp((occ / 12.0) * 2.35, 0.0, 0.85);
    ao = pow(ao, uPower);
    gl_FragColor = vec4(ao, ao, ao, 1.0);
  }
`;

// Depth-aware bilateral upsample + multiply composite onto HDR color buffer
const SSAO_COMPOSITE_FRAG = /* glsl */ `
  precision highp float;
  #include <packing>

  uniform sampler2D tDiffuse;
  uniform sampler2D tAO;
  uniform sampler2D tDepth;
  uniform vec2 uAoResolution;
  uniform float uStrength;
  uniform float uNear;
  uniform float uFar;
  uniform float uIsOrtho;

  varying vec2 vUv;

  float getLinearDepth(vec2 uv) {
    float packed = unpackRGBAToDepth(texture2D(tDepth, clamp(uv, 0.001, 0.999)));
    if (packed >= 0.9999) return uFar;
    float viewZ = uIsOrtho > 0.5
      ? orthographicDepthToViewZ(packed, uNear, uFar)
      : perspectiveDepthToViewZ(packed, uNear, uFar);
    return -viewZ;
  }

  void main() {
    vec4 base = texture2D(tDiffuse, vUv);
    float centerD = getLinearDepth(vUv);
    if (centerD >= uFar * 0.98 || uStrength <= 0.001) {
      gl_FragColor = base;
      return;
    }

    vec2 texel = 1.0 / max(uAoResolution, vec2(1.0));
    float sum = 0.0;
    float totalW = 0.0;

    // Smooth 3x3 cross/diamond bilateral filter to erase noise without dark foreground halos
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 off = vec2(float(x), float(y)) * texel * 1.15;
        vec2 suv = clamp(vUv + off, 0.001, 0.999);
        float sd = getLinearDepth(suv);
        float aoS = texture2D(tAO, suv).r;
        float depthW = exp(-abs(sd - centerD) * 2.4);
        float spatialW = (x == 0 && y == 0) ? 1.4 : (abs(x) + abs(y) == 1 ? 0.9 : 0.55);
        float w = depthW * spatialW;
        sum += aoS * w;
        totalW += w;
      }
    }

    float ao = totalW > 0.0001 ? sum / totalW : 1.0;
    // Apply AO more strongly in shadows/midtones than blazing emissive highlights
    float luma = dot(base.rgb, vec3(0.2126, 0.7152, 0.0722));
    float emissiveProtect = smoothstep(0.95, 2.2, luma);
    float factor = mix(1.0, ao, uStrength * (1.0 - emissiveProtect * 0.8));
    gl_FragColor = vec4(base.rgb * factor, base.a);
  }
`;

// Cohesive cinematic color grading shader (operates in linear HDR before OutputPass)
const COLOR_GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uContrast: { value: 1.06 },
    uSaturation: { value: 1.14 },
    uVignette: { value: 0.16 },
    uGrain: { value: 0.0045 },
    uChromatic: { value: 0.0 },
    uFisheye: { value: 0.014 },
    uMotionBlur: { value: 0.0 },
    uDofAmount: { value: 0.0 },
    tDepth: { value: null },
    uDepthNear: { value: 2.0 },
    uDepthFar: { value: 96.0 },
    uDepthIsOrtho: { value: 1.0 },
    uFocusDistance: { value: 8.0 },
    uInvResolution: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
    uShadowTint: { value: new THREE.Color(0x88acd8) },
    uHighlightTint: { value: new THREE.Color(0xffe1b4) },
  },
  vertexShader: FULLSCREEN_VERT,
  fragmentShader: /* glsl */ `
    precision highp float;
    #include <packing>
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform float uDepthNear;
    uniform float uDepthFar;
    uniform float uDepthIsOrtho;
    uniform float uFocusDistance;
    uniform vec2 uInvResolution;
    uniform float uTime;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uChromatic;
    uniform float uFisheye;
    uniform float uMotionBlur;
    uniform float uDofAmount;
    uniform vec3 uShadowTint;
    uniform vec3 uHighlightTint;
    varying vec2 vUv;

    float filmNoise(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime * 7.3) * 43758.5453) - 0.5;
    }

    vec2 lensUv(vec2 uv) {
      vec2 centered = uv - 0.5;
      float radius2 = dot(centered, centered);
      return clamp(0.5 + centered * (1.0 - uFisheye * radius2), vec2(0.001), vec2(0.999));
    }

    vec3 sampleWithCA(vec2 uv) {
      if (uChromatic <= 0.0001) {
        return texture2D(tDiffuse, uv).rgb;
      }
      vec2 dir = uv - 0.5;
      float r = texture2D(tDiffuse, uv + dir * uChromatic).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, uv - dir * uChromatic).b;
      return vec3(r, g, b);
    }

    void main() {
      vec2 warpedUv = lensUv(vUv);
      vec4 tex = texture2D(tDiffuse, warpedUv);
      vec3 col = max(vec3(0.0), sampleWithCA(warpedUv));

      // Subtle edge-weighted radial motion blur during high-speed sprint
      if (uMotionBlur > 0.005) {
        vec2 radial = warpedUv - 0.5;
        float dist = length(radial);
        vec2 stepUv = radial * (uMotionBlur * dist * 0.028);
        vec3 acc = col * 0.42;
        acc += texture2D(tDiffuse, warpedUv - stepUv).rgb * 0.28;
        acc += texture2D(tDiffuse, warpedUv - stepUv * 2.0).rgb * 0.18;
        acc += texture2D(tDiffuse, warpedUv - stepUv * 3.0).rgb * 0.12;
        col = max(vec3(0.0), acc);
      }

      // Depth-aware tilt-shift: a narrow horizontal focus plane with gradually
      // increasing foreground/background blur, like a real miniature photography lens.
      if (uDofAmount > 0.01) {
        vec2 depthUv = warpedUv;
        float packedDepth = unpackRGBAToDepth(texture2D(tDepth, depthUv));
        float viewZ = uDepthIsOrtho > 0.5
          ? orthographicDepthToViewZ(packedDepth, uDepthNear, uDepthFar)
          : perspectiveDepthToViewZ(packedDepth, uDepthNear, uDepthFar);
        float sceneDepth = packedDepth >= 0.9999 ? uDepthFar : -viewZ;

        // The horizontal band is sharp; blur rolls off smoothly toward both frame edges.
        float bandDistance = abs(vUv.y - 0.50);
        float bandBlur = smoothstep(0.16, 0.47, bandDistance);
        // Keep the focus plane near the subject distance, reducing foreground/background bleed.
        float depthDelta = abs(sceneDepth - uFocusDistance);
        float depthBlur = smoothstep(
          max(0.18, uFocusDistance * 0.035),
          max(0.75, uFocusDistance * 0.22),
          depthDelta
        );
        float blurMask = clamp(max(bandBlur, depthBlur * 0.48), 0.0, 1.0);
        float blurRadius = uDofAmount * (1.0 + blurMask * 7.0);

        if (blurRadius > 0.15 && packedDepth < 0.9999) {
          vec2 px = uInvResolution * blurRadius;
          vec3 blurSum = col * 0.28;
          float weightSum = 0.28;
          const float TAU = 6.28318530718;

          // Two compact hexagonal rings; bilateral depth weights protect silhouettes.
          for (int i = 0; i < 6; i++) {
            float angle = float(i) * (TAU / 6.0);
            vec2 dir = vec2(cos(angle), sin(angle));
            vec2 uv1 = clamp(warpedUv + dir * px, 0.001, 0.999);
            vec2 uv2 = clamp(warpedUv + dir * px * 1.85, 0.001, 0.999);
            float d1Packed = unpackRGBAToDepth(texture2D(tDepth, uv1));
            float d2Packed = unpackRGBAToDepth(texture2D(tDepth, uv2));
            float d1z = uDepthIsOrtho > 0.5
              ? orthographicDepthToViewZ(d1Packed, uDepthNear, uDepthFar)
              : perspectiveDepthToViewZ(d1Packed, uDepthNear, uDepthFar);
            float d2z = uDepthIsOrtho > 0.5
              ? orthographicDepthToViewZ(d2Packed, uDepthNear, uDepthFar)
              : perspectiveDepthToViewZ(d2Packed, uDepthNear, uDepthFar);
            float d1 = d1Packed >= 0.9999 ? uDepthFar : -d1z;
            float d2 = d2Packed >= 0.9999 ? uDepthFar : -d2z;
            float w1 = exp(-abs(d1 - sceneDepth) / max(0.22, sceneDepth * 0.025));
            float w2 = exp(-abs(d2 - sceneDepth) / max(0.22, sceneDepth * 0.025));
            blurSum += texture2D(tDiffuse, uv1).rgb * w1 * 0.085;
            blurSum += texture2D(tDiffuse, uv2).rgb * w2 * 0.045;
            weightSum += w1 * 0.085 + w2 * 0.045;
          }

          vec3 miniatureBlur = blurSum / max(weightSum, 0.001);
          col = mix(col, miniatureBlur, clamp(blurMask * uDofAmount * 1.12, 0.0, 0.88));
        }
      }

      // Slightly stronger micro-contrast and saturation reinforce the miniature-photo read,
      // without turning the scene into a toy/cartoon filter.
      col = max(vec3(0.0), (col - 0.18) * (uContrast + uDofAmount * 0.055) + 0.18);

      // Split toning shadows -> highlights tuned per environment preset
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float shadowMask = 1.0 - smoothstep(0.04, 0.36, luma);
      float hiMask = smoothstep(0.24, 0.95, luma);
      col *= mix(vec3(1.0), mix(vec3(1.0), uShadowTint, 0.22), shadowMask);
      col *= mix(vec3(1.0), mix(vec3(1.0), uHighlightTint, 0.16), hiMask);

      // Subtle cinematic vibrance
      float sat = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = max(vec3(0.0), mix(vec3(sat), col, uSaturation * (1.0 + uDofAmount * 0.14)));

      // Subtle warm highlight halation kiss
      float halMask = smoothstep(0.75, 1.85, luma);
      col += vec3(0.055, 0.026, 0.008) * halMask;

      // Gentle cinema vignette hugging outer corners
      vec2 centered = (vUv - 0.5) * vec2(1.16, 1.04);
      float vig = 1.0 - smoothstep(0.48, 0.98, length(centered)) * uVignette;
      col *= vig;

      // Ultra-subtle film grain to eliminate gradient banding
      col = max(vec3(0.0), col + filmNoise(vUv * 512.0) * uGrain);

      gl_FragColor = vec4(col, tex.a);
    }
  `,
};

/**
 * Modern HDR post-processing stack for GPU WebGL2 (bypassed on software WebGL):
 * 1. HDR HalfFloat RenderPass
 * 2. Custom dual-camera half-res Depth-Based SSAO (works on Ortho ISO & Perspective 3RD/1ST!)
 * 3. Subtle half-res UnrealBloomPass (high threshold so only sun, lamps, neon & headlights bloom)
 * 4. Cohesive golden-hour cinematic color grading + subtle vignette & anti-banding grain
 * 5. OutputPass (ACESFilmicToneMapping + sRGB output — zero double tone-mapping!)
 */
export function createPostPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  initialCamera: THREE.Camera,
  width: number,
  height: number,
  pixelRatio: number,
  ssaoExcludeObjects: THREE.Object3D[]
): PostPipeline {
  const effW = Math.max(1, Math.floor(width * pixelRatio));
  const effH = Math.max(1, Math.floor(height * pixelRatio));
  const halfW = Math.max(1, Math.floor(effW * 0.5));
  const halfH = Math.max(1, Math.floor(effH * 0.5));

  // Half-res packed depth buffer (reliable on all WebGL2 drivers & super fast!)
  const depthRT = new THREE.WebGLRenderTarget(halfW, halfH, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    depthBuffer: true,
    stencilBuffer: false,
  });
  const depthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
  });

  // Half-res AO computation target
  const aoRT = new THREE.WebGLRenderTarget(halfW, halfH, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    depthBuffer: false,
    stencilBuffer: false,
  });
  const aoScene = new THREE.Scene();
  const aoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const aoGeo = new THREE.PlaneGeometry(2, 2);
  const aoMat = new THREE.ShaderMaterial({
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: SSAO_FRAG,
    uniforms: {
      tDepth: { value: depthRT.texture },
      uResolution: { value: new THREE.Vector2(halfW, halfH) },
      uNear: { value: 2.0 },
      uFar: { value: 96.0 },
      uIsOrtho: { value: 1.0 },
      uOrthoW: { value: 24.0 },
      uOrthoH: { value: 14.0 },
      uTanHalfFov: { value: 0.72 },
      uAspect: { value: width / Math.max(1, height) },
      uRadius: { value: 0.65 },
      uBias: { value: 0.08 },
      uPower: { value: 1.35 },
    },
    depthWrite: false,
    depthTest: false,
  });
  const aoQuad = new THREE.Mesh(aoGeo, aoMat);
  aoScene.add(aoQuad);

  // Main HDR composer target (linear floating-point for crisp bloom & grading)
  const composerRT = new THREE.WebGLRenderTarget(effW, effH, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    depthBuffer: true,
    stencilBuffer: false,
  });
  const composer = new EffectComposer(renderer, composerRT);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(width, height);

  const renderPass = new RenderPass(scene, initialCamera);
  composer.addPass(renderPass);

  // Subtle depth-aware SSAO composite into linear HDR scene buffer
  const ssaoCompositePass = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      // ShaderPass clones its uniforms in the constructor. Assign render-target
      // textures after construction because those textures cannot be cloned.
      tAO: { value: null },
      tDepth: { value: null },
      uAoResolution: { value: new THREE.Vector2(halfW, halfH) },
      uStrength: { value: 0.44 },
      uNear: { value: 2.0 },
      uFar: { value: 96.0 },
      uIsOrtho: { value: 1.0 },
    },
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: SSAO_COMPOSITE_FRAG,
  });
  ssaoCompositePass.uniforms.tAO.value = aoRT.texture;
  ssaoCompositePass.uniforms.tDepth.value = depthRT.texture;
  composer.addPass(ssaoCompositePass);

  // Subtle half-res bloom strictly on bright sun reflections, lamps, neon signs & headlights
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5))),
    0.22,
    0.42,
    0.96
  );
  composer.addPass(bloomPass);

  // Cohesive golden-hour cinematic color grading pass
  const colorGradePass = new ShaderPass(COLOR_GRADE_SHADER);
  colorGradePass.uniforms.tDepth.value = depthRT.texture;
  colorGradePass.uniforms.uInvResolution.value.set(1 / effW, 1 / effH);
  composer.addPass(colorGradePass);

  // Final ACES Filmic tone mapping + sRGB conversion
  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  const savedVis: boolean[] = new Array(ssaoExcludeObjects.length);
  const _prevClearColor = new THREE.Color();

  let ssaoEnabled = true;
  let bloomBase = 0.15;
  let vignetteBase = 0.16;

  return {
    setSize(w: number, h: number, pr: number) {
      const ew = Math.max(1, Math.floor(w * pr));
      const eh = Math.max(1, Math.floor(h * pr));
      const hw = Math.max(1, Math.floor(ew * 0.5));
      const hh = Math.max(1, Math.floor(eh * 0.5));
      depthRT.setSize(hw, hh);
      aoRT.setSize(hw, hh);
      aoMat.uniforms.uResolution.value.set(hw, hh);
      ssaoCompositePass.uniforms.uAoResolution.value.set(hw, hh);
      composer.setPixelRatio(pr);
      composer.setSize(w, h);
      colorGradePass.uniforms.uInvResolution.value.set(1 / ew, 1 / eh);
      bloomPass.resolution.set(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
    },
    applySettings(
      preset: EnvironmentPreset,
      effects: PostEffectSettings,
      sprintFactor: number,
      cinematicDof: boolean
    ) {
      ssaoEnabled = effects.ssao;
      bloomBase = effects.bloom ? preset.bloomStrength : 0.0;
      vignetteBase = effects.vignette ? preset.vignette : 0.0;
      colorGradePass.uniforms.uContrast.value = preset.contrast;
      colorGradePass.uniforms.uSaturation.value = preset.saturation;
      colorGradePass.uniforms.uGrain.value = effects.grain ? preset.grain : 0.0;
      colorGradePass.uniforms.uChromatic.value = effects.chromaticAberration ? 0.0024 : 0.0;
      colorGradePass.uniforms.uMotionBlur.value = effects.motionBlur ? sprintFactor : 0.0;
      colorGradePass.uniforms.uDofAmount.value =
        effects.dof && cinematicDof ? THREE.MathUtils.clamp(effects.dofStrength, 0.0, 1.0) : 0.0;
      colorGradePass.uniforms.uShadowTint.value.set(preset.shadowTint);
      colorGradePass.uniforms.uHighlightTint.value.set(preset.highlightTint);
      renderer.toneMapping =
        effects.tonemap === 'agx' ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping;
    },
    render(activeCamera: THREE.Camera, indoorActive: boolean, elapsed: number, focusDistance = 8.0) {
      renderPass.camera = activeCamera;

      // Update camera projection uniforms for both Ortho (ISO) & Perspective (3RD/1ST)
      const isOrtho = (activeCamera as THREE.OrthographicCamera).isOrthographicCamera === true;
      let near = 2.0;
      let far = 96.0;
      if (isOrtho) {
        const oc = activeCamera as THREE.OrthographicCamera;
        near = oc.near;
        far = oc.far;
        aoMat.uniforms.uIsOrtho.value = 1.0;
        aoMat.uniforms.uOrthoW.value = Math.max(1, oc.right - oc.left);
        aoMat.uniforms.uOrthoH.value = Math.max(1, oc.top - oc.bottom);
        aoMat.uniforms.uRadius.value = 0.72;
        ssaoCompositePass.uniforms.uIsOrtho.value = 1.0;
      } else {
        const pc = activeCamera as THREE.PerspectiveCamera;
        near = pc.near;
        far = pc.far;
        aoMat.uniforms.uIsOrtho.value = 0.0;
        aoMat.uniforms.uTanHalfFov.value = Math.tan(THREE.MathUtils.degToRad(pc.fov * 0.5));
        aoMat.uniforms.uAspect.value = Math.max(0.2, pc.aspect);
        aoMat.uniforms.uRadius.value = indoorActive ? 0.45 : 0.62;
        ssaoCompositePass.uniforms.uIsOrtho.value = 0.0;
      }
      aoMat.uniforms.uNear.value = near;
      aoMat.uniforms.uFar.value = far;
      colorGradePass.uniforms.uDepthNear.value = near;
      colorGradePass.uniforms.uDepthFar.value = far;
      colorGradePass.uniforms.uDepthIsOrtho.value = isOrtho ? 1.0 : 0.0;
      colorGradePass.uniforms.uFocusDistance.value = THREE.MathUtils.clamp(focusDistance, near + 0.1, far * 0.9);
      ssaoCompositePass.uniforms.uNear.value = near;
      ssaoCompositePass.uniforms.uFar.value = far;
      ssaoCompositePass.uniforms.uStrength.value = ssaoEnabled ? (indoorActive ? 0.30 : 0.38) : 0.0;

      // Subtle atmospheric tuning indoors vs outdoors
      colorGradePass.uniforms.uTime.value = elapsed;
      colorGradePass.uniforms.uVignette.value = indoorActive ? vignetteBase * 0.75 : vignetteBase;
      bloomPass.strength = indoorActive ? bloomBase * 0.72 : bloomBase;

      // 1. Half-res packed depth pre-pass (skip sky dome, light cones, motes, puddles & shadows)
      for (let i = 0; i < ssaoExcludeObjects.length; i++) {
        savedVis[i] = ssaoExcludeObjects[i].visible;
        ssaoExcludeObjects[i].visible = false;
      }
      const prevOverride = scene.overrideMaterial;
      const prevBg = scene.background;
      const prevRT = renderer.getRenderTarget();
      const prevAutoClear = renderer.autoClear;
      const prevShadow = renderer.shadowMap.autoUpdate;
      renderer.getClearColor(_prevClearColor);
      const prevClearAlpha = renderer.getClearAlpha();

      scene.overrideMaterial = depthMat;
      scene.background = null;
      renderer.shadowMap.autoUpdate = false;
      renderer.autoClear = true;
      renderer.setRenderTarget(depthRT);
      renderer.setClearColor(0xffffff, 1);
      renderer.clear(true, true, false);
      renderer.render(scene, activeCamera);

      scene.overrideMaterial = prevOverride;
      scene.background = prevBg;
      renderer.shadowMap.autoUpdate = prevShadow;
      renderer.setClearColor(_prevClearColor, prevClearAlpha);
      for (let i = 0; i < ssaoExcludeObjects.length; i++) {
        ssaoExcludeObjects[i].visible = savedVis[i];
      }

      // 2. Half-res golden-angle SSAO computation pass
      renderer.setRenderTarget(aoRT);
      renderer.render(aoScene, aoCam);

      // 3. Restore default RT & run HDR EffectComposer (Render -> SSAO -> Bloom -> ColorGrade -> ACES Output)
      renderer.setRenderTarget(prevRT);
      renderer.autoClear = prevAutoClear;
      composer.render();
    },
    dispose() {
      depthRT.dispose();
      aoRT.dispose();
      depthMat.dispose();
      aoGeo.dispose();
      aoMat.dispose();
      bloomPass.dispose();
      composerRT.dispose();
      composer.dispose();
    },
  };
}
