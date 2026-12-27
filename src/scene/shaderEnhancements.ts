import * as THREE from 'three';
import type { EnvironmentPreset } from '../core/environmentPresets';

export interface AtmosphereShaderUniforms {
  uSunDir: { value: THREE.Vector3 };
  uFogColorWarm: { value: THREE.Color };
  uFogColorCool: { value: THREE.Color };
  uFogDensity: { value: number };
  uFogBaseY: { value: number };
  uFogHeightFalloff: { value: number };
  uRimColorWarm: { value: THREE.Color };
  uRimColorCool: { value: THREE.Color };
  uRimEnabled: { value: number };
}

/**
 * Shared global uniforms updated once per frame with zero allocations so all
 * PBR materials share consistent exponential height fog + golden-hour Mie
 * scatter + warm/cool Fresnel rim lighting.
 */
export const SHARED_ATMO_UNIFORMS: AtmosphereShaderUniforms = {
  uSunDir: { value: new THREE.Vector3(16.5, 7.6, 13.2).normalize() },
  uFogColorWarm: { value: new THREE.Color(0xcf8e5e) },
  uFogColorCool: { value: new THREE.Color(0x556480) },
  uFogDensity: { value: 0.008 },
  uFogBaseY: { value: 0.15 },
  uFogHeightFalloff: { value: 0.17 },
  uRimColorWarm: { value: new THREE.Color(0xffcc7a) },
  uRimColorCool: { value: new THREE.Color(0x70b4ff) },
  uRimEnabled: { value: 1.0 },
};

export interface PbrPatchOptions {
  /** Rim light strength (0 = disabled, e.g. ground/buildings; 0.35–0.75 = hero/NPC/interactive). */
  rimStrength?: number;
  /** Rim Fresnel power (higher = tighter razor edge). */
  rimPower?: number;
  /** Whether to inject exponential height fog with Mie sun scattering. */
  heightFog?: boolean;
  /** Optional custom tint override for the rim highlight. */
  rimTint?: THREE.ColorRepresentation;
}

/**
 * Extends any MeshStandardMaterial or MeshPhysicalMaterial via onBeforeCompile
 * while strictly keeping full PBR lighting, shadows, normal maps, roughness maps,
 * metalness maps, clearcoat, sheen, and PMREM reflections intact.
 */
export function patchPbrMaterial<T extends THREE.MeshStandardMaterial>(
  material: T,
  opts: PbrPatchOptions = {}
): T {
  const rimStrength = opts.rimStrength ?? 0;
  const rimPower = opts.rimPower ?? 2.85;
  const heightFog = opts.heightFog ?? true;
  const hasCustomTint = opts.rimTint !== undefined;
  const customTint = hasCustomTint ? new THREE.Color(opts.rimTint) : null;

  const key = `pbr_atmo_${heightFog ? 1 : 0}_${rimStrength.toFixed(2)}_${rimPower.toFixed(2)}_${hasCustomTint ? customTint!.getHexString() : 'auto'}`;
  material.customProgramCacheKey = () => key;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDir = SHARED_ATMO_UNIFORMS.uSunDir;
    shader.uniforms.uFogColorWarm = SHARED_ATMO_UNIFORMS.uFogColorWarm;
    shader.uniforms.uFogColorCool = SHARED_ATMO_UNIFORMS.uFogColorCool;
    shader.uniforms.uFogDensity = SHARED_ATMO_UNIFORMS.uFogDensity;
    shader.uniforms.uFogBaseY = SHARED_ATMO_UNIFORMS.uFogBaseY;
    shader.uniforms.uFogHeightFalloff = SHARED_ATMO_UNIFORMS.uFogHeightFalloff;
    shader.uniforms.uRimColorWarm = SHARED_ATMO_UNIFORMS.uRimColorWarm;
    shader.uniforms.uRimColorCool = SHARED_ATMO_UNIFORMS.uRimColorCool;
    shader.uniforms.uRimEnabled = SHARED_ATMO_UNIFORMS.uRimEnabled;

    if (rimStrength > 0) {
      shader.uniforms.uRimStrength = { value: rimStrength };
      shader.uniforms.uRimPower = { value: rimPower };
      if (customTint) {
        shader.uniforms.uRimCustomTint = { value: customTint };
      }
    }

    // Pass world position & world normal for physically grounded height fog + dual-tone rim
    shader.vertexShader =
      `varying vec3 vAtmoWorldPos;\nvarying vec3 vAtmoWorldNormal;\n` +
      shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 atmoWp = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          atmoWp = instanceMatrix * atmoWp;
        #endif
        atmoWp = modelMatrix * atmoWp;
        vAtmoWorldPos = atmoWp.xyz;
        vec3 atmoWn = objectNormal;
        #ifdef USE_INSTANCING
          atmoWn = mat3( instanceMatrix ) * atmoWn;
        #endif
        vAtmoWorldNormal = normalize( mat3( modelMatrix ) * atmoWn );`
      );

    let fragHeader = `
      varying vec3 vAtmoWorldPos;
      varying vec3 vAtmoWorldNormal;
      uniform vec3 uSunDir;
      uniform vec3 uFogColorWarm;
      uniform vec3 uFogColorCool;
      uniform float uFogDensity;
      uniform float uFogBaseY;
      uniform float uFogHeightFalloff;
      uniform vec3 uRimColorWarm;
      uniform vec3 uRimColorCool;
      uniform float uRimEnabled;
    `;
    if (rimStrength > 0) {
      fragHeader += `\nuniform float uRimStrength;\nuniform float uRimPower;\n`;
      if (hasCustomTint) {
        fragHeader += `uniform vec3 uRimCustomTint;\n`;
      }
    }

    shader.fragmentShader = fragHeader + shader.fragmentShader;

    if (rimStrength > 0) {
      const rimColorExpr = hasCustomTint
        ? `mix(uRimCustomTint, uRimColorWarm, sunSide * 0.45)`
        : `mix(uRimColorCool, uRimColorWarm, sunSide)`;
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `vec3 _rN = normalize( vAtmoWorldNormal );
        // Handle orthographic cameras safely using view-space normal & view position
        float _rDotNV = clamp( dot( normalize( normal ), normalize( vViewPosition ) ), 0.0, 1.0 );
        float _rFres = pow( 1.0 - _rDotNV, uRimPower );
        float _rUp = smoothstep( -0.4, 0.78, _rN.y );
        float sunSide = clamp( dot( _rN, uSunDir ) * 0.5 + 0.5, 0.0, 1.0 );
        vec3 _rCol = ${rimColorExpr};
        outgoingLight += _rCol * (_rFres * uRimStrength * (0.42 + 0.58 * _rUp) * uRimEnabled);
        #include <opaque_fragment>`
      );
    }

    if (heightFog) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <fog_fragment>',
        `#ifdef USE_FOG
          vec3 _fVec = vAtmoWorldPos - cameraPosition;
          float _fDist = max( 0.0, length( _fVec ) - 4.0 );
          vec3 _fDir = normalize( _fVec + vec3( 0.0001 ) );
          float _fHeight = exp( -max( 0.0, vAtmoWorldPos.y - uFogBaseY ) * uFogHeightFalloff );
          float _fBase = 1.0 - exp( -pow( _fDist * uFogDensity * ( 0.42 + 0.85 * _fHeight ), 2.0 ) );
          float _fDistClamp = smoothstep( 12.0, 66.0, length( vAtmoWorldPos.xz - vec2( 0.0, 2.0 ) ) );
          float _fAmt = clamp( max( _fBase, _fDistClamp * 0.55 * _fHeight ), 0.0, 0.78 );
          float _fMie = pow( max( 0.0, dot( _fDir, uSunDir ) ), 4.5 );
          vec3 _fCol = mix( uFogColorCool, uFogColorWarm, clamp( 0.35 + _fMie * 0.85 + _fHeight * 0.25, 0.0, 1.0 ) );
          gl_FragColor.rgb = mix( gl_FragColor.rgb, _fCol, _fAmt * uRimEnabled );
        #endif`
      );
    }
  };

  material.needsUpdate = true;
  return material;
}

/**
 * Updates shared fog & rim colors when the user switches environment preset.
 */
export function applyAtmospherePreset(preset: EnvironmentPreset): void {
  SHARED_ATMO_UNIFORMS.uFogColorWarm.value.set(preset.fogWarm);
  SHARED_ATMO_UNIFORMS.uFogColorCool.value.set(preset.fogCool);
  SHARED_ATMO_UNIFORMS.uRimColorWarm.value.set(preset.rimColorWarm);
  SHARED_ATMO_UNIFORMS.uRimColorCool.value.set(preset.rimColorCool);
}

/**
 * Updates shared height-fog & rim-lighting uniforms once per frame (zero allocations).
 */
export function updateAtmosphericUniforms(
  sunDir: THREE.Vector3,
  indoorActive: boolean,
  isOrtho: boolean,
  fogDensityOverride?: number
): void {
  SHARED_ATMO_UNIFORMS.uSunDir.value.copy(sunDir).normalize();
  // Soften exterior height fog & golden rim when inside enclosed buildings
  SHARED_ATMO_UNIFORMS.uRimEnabled.value = indoorActive ? 0.22 : 1.0;
  const baseFog = fogDensityOverride ?? 0.0095;
  SHARED_ATMO_UNIFORMS.uFogDensity.value = indoorActive
    ? baseFog * 0.45
    : isOrtho
      ? baseFog
      : baseFog * 1.38;
}

