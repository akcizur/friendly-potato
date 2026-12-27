import React from 'react';
import { DEFAULT_TRANSITION_CONFIG, type MotionBlurQuality } from '../core/cameraTransition';
import {
  getGamepadProfileLabel,
  getInputGlyphs,
  type GamepadProfile,
  type InputDevice,
} from '../core/inputSystem';
import {
  ENVIRONMENT_PRESETS,
  formatTimeOfDay,
} from '../core/environmentPresets';
import {
  DEFAULT_CAMERA_SETTINGS,
  DEFAULT_CONFIG,
  DEFAULT_MOUSE_LOOK,
  DEFAULT_POST_EFFECTS,
  DEFAULT_SUBTITLE_SETTINGS,
  type EnvironmentPresetId,
  type MouseLookSettings,
  type MovementConfig,
  type PostEffectSettings,
  type StudioCameraSettings,
  type SubtitleBackdrop,
  type SubtitleSettings,
  type SubtitleSize,
  type TonemapMode,
} from '../core/types';
import type { AccessibilitySettings, AudioMixerSettings } from '../core/persistence';

interface SettingsViewProps {
  config: MovementConfig;
  onUpdateConfig: (patch: Partial<MovementConfig>) => void;
  cameraSettings: StudioCameraSettings;
  onUpdateCameraSettings: (patch: Partial<StudioCameraSettings>) => void;
  envPresetId: EnvironmentPresetId;
  onChangeEnvPreset: (id: EnvironmentPresetId) => void;
  timeOfDay: number;
  onChangeTimeOfDay: (hours: number) => void;
  postEffects: PostEffectSettings;
  onUpdatePostEffects: (patch: Partial<PostEffectSettings>) => void;
  subtitleSettings: SubtitleSettings;
  onUpdateSubtitleSettings: (patch: Partial<SubtitleSettings>) => void;
  onPreviewSubtitle: () => void;
  mouseLook: MouseLookSettings;
  onUpdateMouseLook: (patch: Partial<MouseLookSettings>) => void;
  onOpenKeybinds: () => void;
  blurTier: MotionBlurQuality;
  inputDevice: InputDevice;
  gamepadProfile: GamepadProfile;
  gamepadConnected: boolean;
  gamepadName: string | null;
  audioMixer: AudioMixerSettings;
  onUpdateAudioMixer: (patch: Partial<AudioMixerSettings>) => void;
  a11y: AccessibilitySettings;
  onUpdateA11y: (patch: Partial<AccessibilitySettings>) => void;
  onOpenOnboarding: () => void;
  onOpenCommandPalette: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  config,
  onUpdateConfig,
  cameraSettings,
  onUpdateCameraSettings,
  envPresetId,
  onChangeEnvPreset,
  timeOfDay,
  onChangeTimeOfDay,
  postEffects,
  onUpdatePostEffects,
  subtitleSettings,
  onUpdateSubtitleSettings,
  onPreviewSubtitle,
  mouseLook,
  onUpdateMouseLook,
  onOpenKeybinds,
  blurTier,
  inputDevice,
  gamepadProfile,
  gamepadConnected,
  gamepadName,
  audioMixer,
  onUpdateAudioMixer,
  a11y,
  onUpdateA11y,
  onOpenOnboarding,
  onOpenCommandPalette,
}) => {
  const handleResetAll = () => {
    onUpdateConfig({
      applyRootMotion: DEFAULT_CONFIG.applyRootMotion,
      walkSpeed: DEFAULT_CONFIG.walkSpeed,
      runSpeed: DEFAULT_CONFIG.runSpeed,
      crouchSpeed: DEFAULT_CONFIG.crouchSpeed,
      jumpHeight: DEFAULT_CONFIG.jumpHeight,
      rotationSpeed: DEFAULT_CONFIG.rotationSpeed,
      gravity: DEFAULT_CONFIG.gravity,
    });
    onUpdateCameraSettings({
      ...DEFAULT_CAMERA_SETTINGS,
      transition: { ...DEFAULT_TRANSITION_CONFIG },
    });
    onUpdatePostEffects({ ...DEFAULT_POST_EFFECTS });
    onUpdateSubtitleSettings({ ...DEFAULT_SUBTITLE_SETTINGS });
    onUpdateMouseLook({ ...DEFAULT_MOUSE_LOOK });
  };

  return (
    <div className="flex flex-col gap-5 font-mono text-[#eee8dc]">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#ebe4d6]/20 pb-3.5">
        <div>
          <h2 className="text-base font-bold tracking-wider text-[#fcf9f2]">
            Nastavení simulace a kamery
          </h2>
          <p className="mt-1 text-xs text-[#a69f92]">
            Parametry se mění zde v hlavním menu. Během hry je konfigurace pevně uzamčená.
          </p>
        </div>
        <button
          type="button"
          onClick={handleResetAll}
          className="keycap px-3.5 py-2 text-[11px] whitespace-nowrap"
        >
          RST výchozí
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Movement & Physics */}
        <section className="nc-box p-5">
          <div className="mb-4 border-b border-[#ebe4d6]/14 pb-2 text-xs font-bold tracking-wider text-[#f2a22a]">
            01. Pohyb a fyzika
          </div>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] text-[#a69f92]">Režim pohybu</span>
              <div className="flex border border-[#ebe4d6]/22 bg-[#0d0c0a]">
                <button
                  type="button"
                  onClick={() => onUpdateConfig({ applyRootMotion: true })}
                  className={`flex-1 py-2 text-xs font-semibold transition-colors ${
                    config.applyRootMotion ? 'nc-selected' : 'text-[#dcd5c8] hover:bg-[#f2a22a]/12 hover:text-[#fcf9f2]'
                  }`}
                >
                  Root Motion
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateConfig({ applyRootMotion: false })}
                  className={`flex-1 border-l border-[#ebe4d6]/22 py-2 text-xs font-semibold transition-colors ${
                    !config.applyRootMotion ? 'nc-selected' : 'text-[#dcd5c8] hover:bg-[#f2a22a]/12 hover:text-[#fcf9f2]'
                  }`}
                >
                  In-Place
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="flex justify-between text-xs">
                  <span className="text-[#a69f92]">walkSpeed</span>
                  <span className="tabular-nums font-medium text-[#fcf9f2]">{config.walkSpeed.toFixed(1)} m/s</span>
                </span>
                <input
                  type="range"
                  min={0.8}
                  max={4.0}
                  step={0.1}
                  value={config.walkSpeed}
                  onChange={(e) => onUpdateConfig({ walkSpeed: parseFloat(e.target.value) })}
                  className="studio-slider"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="flex justify-between text-xs">
                  <span className="text-[#a69f92]">runSpeed</span>
                  <span className="tabular-nums font-medium text-[#fcf9f2]">{config.runSpeed.toFixed(1)} m/s</span>
                </span>
                <input
                  type="range"
                  min={3.0}
                  max={8.5}
                  step={0.1}
                  value={config.runSpeed}
                  onChange={(e) => onUpdateConfig({ runSpeed: parseFloat(e.target.value) })}
                  className="studio-slider"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="flex justify-between text-xs">
                  <span className="text-[#a69f92]">crouchSpeed</span>
                  <span className="tabular-nums font-medium text-[#fcf9f2]">{config.crouchSpeed.toFixed(1)} m/s</span>
                </span>
                <input
                  type="range"
                  min={0.6}
                  max={2.5}
                  step={0.1}
                  value={config.crouchSpeed}
                  onChange={(e) => onUpdateConfig({ crouchSpeed: parseFloat(e.target.value) })}
                  className="studio-slider"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="flex justify-between text-xs">
                  <span className="text-[#a69f92]">jumpHeight</span>
                  <span className="tabular-nums font-medium text-[#fcf9f2]">{config.jumpHeight.toFixed(2)} m</span>
                </span>
                <input
                  type="range"
                  min={0.5}
                  max={2.6}
                  step={0.05}
                  value={config.jumpHeight}
                  onChange={(e) => onUpdateConfig({ jumpHeight: parseFloat(e.target.value) })}
                  className="studio-slider"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="flex justify-between text-xs">
                  <span className="text-[#a69f92]">rotationSpeed</span>
                  <span className="tabular-nums font-medium text-[#fcf9f2]">{config.rotationSpeed.toFixed(1)}</span>
                </span>
                <input
                  type="range"
                  min={4}
                  max={24}
                  step={0.5}
                  value={config.rotationSpeed}
                  onChange={(e) => onUpdateConfig({ rotationSpeed: parseFloat(e.target.value) })}
                  className="studio-slider"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="flex justify-between text-xs">
                  <span className="text-[#a69f92]">gravity</span>
                  <span className="tabular-nums font-medium text-[#fcf9f2]">{config.gravity.toFixed(1)} m/s²</span>
                </span>
                <input
                  type="range"
                  min={-35}
                  max={-8}
                  step={0.5}
                  value={config.gravity}
                  onChange={(e) => onUpdateConfig({ gravity: parseFloat(e.target.value) })}
                  className="studio-slider"
                />
              </label>
            </div>
          </div>
        </section>

        {/* Isometric Camera & Slerp */}
        <section className="nc-box p-5">
          <div className="mb-4 border-b border-[#ebe4d6]/14 pb-2 text-xs font-bold tracking-wider text-[#f2a22a]">
            02. Kamera a přechody
          </div>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] text-[#a69f92]">Sklon projekce</span>
              <div className="flex border border-[#ebe4d6]/22 bg-[#0d0c0a]">
                {(['true', 'fake'] as const).map((mode, idx) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdateCameraSettings({ isoProjection: mode })}
                    className={`flex-1 py-2 text-xs font-semibold transition-colors ${idx > 0 ? 'border-l border-[#ebe4d6]/22' : ''} ${
                      cameraSettings.isoProjection === mode
                        ? 'nc-selected'
                        : 'text-[#dcd5c8] hover:bg-[#f2a22a]/12 hover:text-[#fcf9f2]'
                    }`}
                  >
                    {mode === 'true' ? '35.3° True Iso' : '30° Fake Iso'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] text-[#a69f92]">Rychlost simulace animací</span>
              <div className="flex border border-[#ebe4d6]/22 bg-[#0d0c0a]">
                {[0.25, 0.5, 1.0].map((s, idx) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onUpdateCameraSettings({ timeScale: s })}
                    className={`flex-1 py-2 text-xs font-semibold tabular-nums transition-colors ${idx > 0 ? 'border-l border-[#ebe4d6]/22' : ''} ${
                      cameraSettings.timeScale === s
                        ? 'nc-selected'
                        : 'text-[#dcd5c8] hover:bg-[#f2a22a]/12 hover:text-[#fcf9f2]'
                    }`}
                  >
                    {s}×
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="flex justify-between text-xs">
                  <span className="text-[#a69f92]">Slerp délka</span>
                  <span className="tabular-nums font-medium text-[#fcf9f2]">
                    {cameraSettings.transition.duration.toFixed(2)} s
                  </span>
                </span>
                <input
                  type="range"
                  min={0.05}
                  max={1.0}
                  step={0.05}
                  value={cameraSettings.transition.duration}
                  onChange={(e) =>
                    onUpdateCameraSettings({
                      transition: {
                        ...cameraSettings.transition,
                        duration: parseFloat(e.target.value),
                      },
                    })
                  }
                  className="studio-slider"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="flex justify-between text-xs">
                  <span className="text-[#a69f92]">blurMax</span>
                  <span className="tabular-nums font-medium text-[#fcf9f2]">
                    {cameraSettings.transition.blurMax.toFixed(2)}
                  </span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={cameraSettings.transition.blurMax}
                  onChange={(e) =>
                    onUpdateCameraSettings({
                      transition: {
                        ...cameraSettings.transition,
                        blurMax: parseFloat(e.target.value),
                      },
                    })
                  }
                  className="studio-slider"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#ebe4d6]/14 pt-3.5 text-xs">
              <div className="flex flex-wrap items-center gap-5">
                <label className="inline-flex cursor-pointer items-center gap-2 text-[#eee8dc]">
                  <input
                    type="checkbox"
                    checked={cameraSettings.transition.blurEnabled}
                    onChange={(e) =>
                      onUpdateCameraSettings({
                        transition: {
                          ...cameraSettings.transition,
                          blurEnabled: e.target.checked,
                        },
                      })
                    }
                    className="crt-check h-4 w-4"
                  />
                  <span>Motion Blur</span>
                </label>

                <label className="inline-flex cursor-pointer items-center gap-2 text-[#eee8dc]">
                  <input
                    type="checkbox"
                    checked={cameraSettings.showGizmos}
                    onChange={(e) => onUpdateCameraSettings({ showGizmos: e.target.checked })}
                    className="crt-check h-4 w-4"
                  />
                  <span>Zobrazit gizmo</span>
                </label>
              </div>

              <div className="flex items-center gap-2 text-[11px] tabular-nums">
                <span className="text-[#a69f92]">Blur:</span>
                <span
                  className={`font-semibold ${
                    blurTier === 'Full'
                      ? 'text-[#78d892]'
                      : blurTier === 'HalfRes'
                        ? 'text-[#f2a22a]'
                        : 'text-[#8e877a]'
                  }`}
                >
                  {blurTier}
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Environment Presets + Time of Day + Post Effects */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="nc-box p-5">
          <div className="mb-3.5 border-b border-[#ebe4d6]/14 pb-2 text-xs font-bold tracking-wider text-[#f2a22a]">
            03. Prostředí a denní doba
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {ENVIRONMENT_PRESETS.map((preset) => {
              const active = envPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onChangeEnvPreset(preset.id)}
                  className={`flex flex-col gap-1.5 border p-2.5 text-left transition-colors ${
                    active
                      ? 'border-[#f2a22a] bg-[#f2a22a]/14 text-[#fcf9f2]'
                      : 'border-[#ebe4d6]/16 bg-[#13120f] text-[#dcd5c8] hover:border-[#ebe4d6]/45'
                  }`}
                >
                  <div
                    className="h-3.5 w-full border border-[#ebe4d6]/25"
                    style={{ background: preset.swatch }}
                  />
                  <span className="text-[11px] font-bold">{preset.label}</span>
                </button>
              );
            })}
          </div>
          <label className="mt-4 flex flex-col gap-1.5">
            <span className="flex justify-between text-xs">
              <span className="text-[#a69f92]">Čas dne (azimut a výška slunce)</span>
              <span className="tabular-nums font-bold text-[#f2a22a]">{formatTimeOfDay(timeOfDay)}</span>
            </span>
            <input
              type="range"
              min={0}
              max={24}
              step={0.1}
              value={timeOfDay}
              onChange={(e) => onChangeTimeOfDay(parseFloat(e.target.value))}
              className="studio-slider"
            />
          </label>
        </section>

        <section className="nc-box p-5">
          <div className="mb-3.5 border-b border-[#ebe4d6]/14 pb-2 text-xs font-bold tracking-wider text-[#f2a22a]">
            04. Světla a post-processing
          </div>
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#a69f92]">Tonemapping</span>
              <div className="flex border border-[#ebe4d6]/22 bg-[#0d0c0a]">
                {(['aces', 'agx'] as TonemapMode[]).map((tm, idx) => (
                  <button
                    key={tm}
                    type="button"
                    onClick={() => onUpdatePostEffects({ tonemap: tm })}
                    className={`px-3 py-1 text-[11px] font-bold uppercase ${idx > 0 ? 'border-l border-[#ebe4d6]/22' : ''} ${
                      postEffects.tonemap === tm ? 'nc-selected' : 'text-[#dcd5c8]'
                    }`}
                  >
                    {tm}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex flex-col gap-1">
              <span className="flex justify-between text-xs">
                <span className="text-[#a69f92]">Expozice</span>
                <span className="tabular-nums text-[#fcf9f2]">{postEffects.exposure.toFixed(2)}×</span>
              </span>
              <input
                type="range"
                min={0.65}
                max={1.45}
                step={0.05}
                value={postEffects.exposure}
                onChange={(e) => onUpdatePostEffects({ exposure: parseFloat(e.target.value) })}
                className="studio-slider"
              />
            </label>

            <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-1 text-[11px] sm:grid-cols-3">
              {(
                [
                  ['bloom', 'Bloom'],
                  ['ssao', 'SSAO'],
                  ['dof', 'Tilt-shift / Miniatura'],
                  ['motionBlur', 'Sprint blur'],
                  ['chromaticAberration', 'Chrom. aberace'],
                  ['vignette', 'Vinětace'],
                  ['grain', 'Filmové zrno'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="inline-flex cursor-pointer items-center gap-1.5 text-[#eee8dc]">
                  <input
                    type="checkbox"
                    checked={postEffects[key]}
                    onChange={(e) => onUpdatePostEffects({ [key]: e.target.checked })}
                    className="crt-check h-3.5 w-3.5"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
            {postEffects.dof && (
              <label className="flex flex-col gap-1.5 border-t border-[#ebe4d6]/14 pt-3">
                <span className="flex justify-between text-xs">
                  <span className="text-[#a69f92]">Síla miniaturizačního zaostření</span>
                  <span className="tabular-nums text-[#fcf9f2]">
                    {Math.round(postEffects.dofStrength * 100)} %
                  </span>
                </span>
                <input
                  type="range"
                  min={0.25}
                  max={1}
                  step={0.05}
                  value={postEffects.dofStrength}
                  onChange={(e) => onUpdatePostEffects({ dofStrength: parseFloat(e.target.value) })}
                  className="studio-slider"
                  aria-label="Síla tilt-shift efektu"
                />
                <span className="text-[10px] leading-relaxed text-[#8e877a]">
                  Úzká ostrá rovina a plynulé rozostření popředí i pozadí. Aktivuje se pouze v ISO pohledu.
                </span>
              </label>
            )}
          </div>
        </section>
      </div>

      {/* Subtitles (default size L) + Mouse Look + Keybind Remap */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="nc-box p-5">
          <div className="mb-3.5 flex items-center justify-between border-b border-[#ebe4d6]/14 pb-2">
            <span className="text-xs font-bold tracking-wider text-[#f2a22a]">
              05. Filmové titulky
            </span>
            <button
              type="button"
              onClick={onPreviewSubtitle}
              className="keycap px-2.5 py-1 text-[10px]"
            >
              Náhled titulku
            </button>
          </div>
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 text-[#fcf9f2]">
                <input
                  type="checkbox"
                  checked={subtitleSettings.enabled}
                  onChange={(e) => onUpdateSubtitleSettings({ enabled: e.target.checked })}
                  className="crt-check h-4 w-4"
                />
                <span>Zobrazovat titulky</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-[#dcd5c8]">
                <input
                  type="checkbox"
                  checked={subtitleSettings.karaoke}
                  onChange={(e) => onUpdateSubtitleSettings({ karaoke: e.target.checked })}
                  className="crt-check h-3.5 w-3.5"
                />
                <span>Karaoke zvýraznění</span>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-[11px] text-[#a69f92]">
                <span>Velikost (výchozí L)</span>
                <select
                  value={subtitleSettings.size}
                  onChange={(e) => onUpdateSubtitleSettings({ size: e.target.value as SubtitleSize })}
                  className="border border-[#ebe4d6]/25 bg-[#0d0c0a] px-2.5 py-1.5 text-xs text-[#fcf9f2]"
                  data-testid="subtitle-size-select"
                >
                  <option value="S">S — malá</option>
                  <option value="M">M — střední</option>
                  <option value="L">L — filmová (výchozí)</option>
                  <option value="XL">XL — velká</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-[#a69f92]">
                <span>Podklad titulku</span>
                <select
                  value={subtitleSettings.backdrop}
                  onChange={(e) =>
                    onUpdateSubtitleSettings({ backdrop: e.target.value as SubtitleBackdrop })
                  }
                  className="border border-[#ebe4d6]/25 bg-[#0d0c0a] px-2.5 py-1.5 text-xs text-[#fcf9f2]"
                >
                  <option value="off">Vypnuto (čistý stín)</option>
                  <option value="subtle">Jemný gradient (výchozí)</option>
                  <option value="on">Výrazný gradient</option>
                </select>
              </label>
            </div>
          </div>
        </section>

        <section className="nc-box p-5">
          <div className="mb-3.5 flex items-center justify-between border-b border-[#ebe4d6]/14 pb-2">
            <span className="text-xs font-bold tracking-wider text-[#f2a22a]">
              06. Myš a vazby kláves
            </span>
            <button
              type="button"
              onClick={onOpenKeybinds}
              className="keycap-amber px-2.5 py-1 text-[10px]"
            >
              Přemapovat…
            </button>
          </div>
          <div className="space-y-3 text-xs">
            <label className="flex flex-col gap-1">
              <span className="flex justify-between">
                <span className="text-[#a69f92]">Citlivost rozhlížení</span>
                <span className="tabular-nums text-[#fcf9f2]">{mouseLook.sensitivity.toFixed(2)}×</span>
              </span>
              <input
                type="range"
                min={0.3}
                max={2.4}
                step={0.05}
                value={mouseLook.sensitivity}
                onChange={(e) => onUpdateMouseLook({ sensitivity: parseFloat(e.target.value) })}
                className="studio-slider"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="flex justify-between">
                <span className="text-[#a69f92]">Akcelerace myši</span>
                <span className="tabular-nums text-[#fcf9f2]">{Math.round(mouseLook.acceleration * 100)}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={mouseLook.acceleration}
                onChange={(e) => onUpdateMouseLook({ acceleration: parseFloat(e.target.value) })}
                className="studio-slider"
              />
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-[#eee8dc]">
              <input
                type="checkbox"
                checked={mouseLook.invertY}
                onChange={(e) => onUpdateMouseLook({ invertY: e.target.checked })}
                className="crt-check h-3.5 w-3.5"
              />
              <span>Invertovat osu Y</span>
            </label>
          </div>
        </section>
      </div>

      {/* Auto-Detected Input Devices */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {(
          [
            {
              id: 'kbm' as const,
              tag: 'KBM',
              title: 'Klávesnice a myš',
              detail: getInputGlyphs('kbm', gamepadProfile).hintGameplay,
              status: inputDevice === 'kbm' ? 'Aktivní' : 'Připraveno',
            },
            {
              id: 'gamepad' as const,
              tag: 'PAD',
              title: gamepadConnected ? `Gamepad (${getGamepadProfileLabel(gamepadProfile)})` : 'Gamepad',
              detail: getInputGlyphs('gamepad', gamepadProfile).hintGameplay,
              status: inputDevice === 'gamepad' ? 'Aktivní' : gamepadConnected ? 'Připojen' : 'Odpojen',
            },
            {
              id: 'touch' as const,
              tag: 'TCH',
              title: 'Dotyk (mobil / tablet)',
              detail: getInputGlyphs('touch', gamepadProfile).hintGameplay,
              status: inputDevice === 'touch' ? 'Aktivní' : 'Připraveno',
            },
          ] as const
        ).map((item) => {
          const active = inputDevice === item.id;
          return (
            <div
              key={item.id}
              className={`border px-4 py-3.5 text-xs transition-colors ${
                active
                  ? 'border-[#f2a22a]/75 bg-[#f2a22a]/8 text-[#eee8dc]'
                  : 'border-[#ebe4d6]/16 bg-[#13120f] text-[#a69f92]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#fcf9f2]">
                  <span className="mr-1.5 text-[#f2a22a]">{item.tag}</span>
                  <span aria-hidden="true" className="mr-1.5 text-[#787166]">·</span>
                  {item.title}
                </span>
                <span
                  className={`text-[10.5px] font-semibold ${
                    active
                      ? 'text-[#f2a22a]'
                      : item.id === 'gamepad' && gamepadConnected
                        ? 'text-[#78d892]'
                        : 'text-[#787166]'
                  }`}
                >
                  {item.status}
                </span>
              </div>
              <p className="mt-2 leading-relaxed text-[11px]">{item.detail}</p>
              {item.id === 'gamepad' && gamepadName && (
                <p className="mt-1.5 truncate text-[10px] text-[#f2a22a]">{gamepadName}</p>
              )}
            </div>
          );
        })}
      </div>

      {/* Audio Mixer + Accessibility & Tour */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="nc-box p-5">
          <div className="mb-3.5 border-b border-[#ebe4d6]/14 pb-2 text-xs font-bold tracking-wider text-[#f2a22a]">
            07. Audio mixer (4 kanály)
          </div>
          <div className="space-y-3 text-xs">
            {(
              [
                ['master', 'Master hlasitost', null],
                ['ambient', 'Ambient prostředí', 'ambientMuted'],
                ['sfx', 'SFX (kroky, údery, UI)', 'sfxMuted'],
                ['voice', 'Dialog / voice-over', 'voiceMuted'],
              ] as const
            ).map(([field, label, muteKey]) => (
              <div key={field} className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#a69f92]">{label}</span>
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums text-[#fcf9f2]">
                      {Math.round(audioMixer[field] * 100)}%
                    </span>
                    {muteKey && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateAudioMixer({ [muteKey]: !audioMixer[muteKey] })
                        }
                        className={`px-2 py-0.5 text-[10px] font-bold ${
                          audioMixer[muteKey] ? 'keycap-red' : 'keycap'
                        }`}
                      >
                        {audioMixer[muteKey] ? 'MUTE' : 'ON'}
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audioMixer[field]}
                  onChange={(e) =>
                    onUpdateAudioMixer({ [field]: parseFloat(e.target.value) })
                  }
                  className="studio-slider w-full"
                />
              </div>
            ))}

            <div className="flex items-center justify-between gap-2 border-t border-[#ebe4d6]/12 pt-2.5">
              <span className="text-[#a69f92]">Režim voice-overu</span>
              <div className="flex border border-[#ebe4d6]/22 bg-[#0d0c0a]">
                {(
                  [
                    ['off', 'Vyp'],
                    ['beep', 'Beep'],
                    ['tts', 'TTS (CS)'],
                  ] as const
                ).map(([mode, label], idx) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdateAudioMixer({ voiceOverMode: mode })}
                    className={`px-2.5 py-1 text-[10.5px] font-semibold ${
                      idx > 0 ? 'border-l border-[#ebe4d6]/22' : ''
                    } ${audioMixer.voiceOverMode === mode ? 'nc-selected' : 'text-[#dcd5c8]'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="nc-box p-5">
          <div className="mb-3.5 border-b border-[#ebe4d6]/14 pb-2 text-xs font-bold tracking-wider text-[#f2a22a]">
            08. Přístupnost a průvodce
          </div>
          <div className="flex flex-col gap-3 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2 text-[#fcf9f2]">
              <input
                type="checkbox"
                checked={a11y.highContrast}
                onChange={(e) => onUpdateA11y({ highContrast: e.target.checked })}
                className="crt-check h-4 w-4"
              />
              <span>Vysoký kontrast UI a titulků</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-[#fcf9f2]">
              <input
                type="checkbox"
                checked={a11y.reducedEffects}
                onChange={(e) => onUpdateA11y({ reducedEffects: e.target.checked })}
                className="crt-check h-4 w-4"
              />
              <span>Omezit pohybové efekty (shake, blur, částice)</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-[#dcd5c8]">
              <input
                type="checkbox"
                checked={a11y.optInTelemetry}
                onChange={(e) => onUpdateA11y({ optInTelemetry: e.target.checked })}
                className="crt-check h-4 w-4"
              />
              <span>Anonymní diagnostika chyb v konzoli (opt-in)</span>
            </label>

            <div className="mt-2 flex flex-wrap gap-2 border-t border-[#ebe4d6]/12 pt-3">
              <button
                type="button"
                onClick={onOpenOnboarding}
                className="keycap-amber px-3 py-1.5 text-[11px]"
              >
                Spustit průvodce (3 kroky)
              </button>
              <button
                type="button"
                onClick={onOpenCommandPalette}
                className="keycap px-3 py-1.5 text-[11px]"
              >
                Paleta příkazů (Ctrl+K)
              </button>
            </div>
          </div>
        </section>
      </div>

      <p className="border-t border-[#ebe4d6]/12 pt-3 text-[11px] text-[#8e877a]">
        Systém se automaticky přepne podle posledního aktivního zařízení (klávesnice/myš, gamepad nebo dotyk).
      </p>
    </div>
  );
};
