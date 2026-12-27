import React, { useMemo, useState } from 'react';
import { ROOT_MOTION_DECISIONS } from '../core/catalog';
import { generateUnityPackageFiles } from '../core/unityPackage';
import type { MovementConfig } from '../core/types';

interface PackageViewProps {
  config: MovementConfig;
  onUpdateConfig: (patch: Partial<MovementConfig>) => void;
  onDownloadZip: () => void;
  downloading: boolean;
}

export const PackageView: React.FC<PackageViewProps> = ({
  config,
  onUpdateConfig,
  onDownloadZip,
  downloading,
}) => {
  const files = useMemo(() => generateUnityPackageFiles(config), [config]);
  const [selectedPath, setSelectedPath] = useState<string>(files[0].path);
  const [copied, setCopied] = useState(false);

  const selectedFile = files.find((f) => f.path === selectedPath) ?? files[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(selectedFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-5 font-mono text-[#eee8dc]">
      <div className="flex flex-col justify-between gap-4 border-b border-[#ebe4d6]/20 pb-3.5 md:flex-row md:items-end">
        <div>
          <h2 className="text-base font-bold tracking-wider text-[#fcf9f2]">
            Unity export a C# skripty
          </h2>
          <p className="mt-1 max-w-[66ch] text-xs text-[#a69f92]">
            Změny parametrů ihned upraví chování postavy i vygenerované C# skripty, Editor wizard a{' '}
            <span className="text-[#f2a22a]">package.json</span>.
          </p>
        </div>
        <button
          type="button"
          onClick={onDownloadZip}
          disabled={downloading}
          className="keycap-red px-4 py-2 text-xs whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          {downloading ? 'Balím ZIP...' : 'Stáhnout .ZIP'}
        </button>
      </div>

      {/* Live Inspector / Package configuration */}
      <section className="nc-box p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#ebe4d6]/14 pb-2.5">
          <h3 className="text-xs font-bold tracking-wider text-[#f2a22a]">01. Konfigurace manifestu</h3>
          <div className="flex border border-[#ebe4d6]/22 bg-[#0d0c0a]">
            <button
              type="button"
              onClick={() => onUpdateConfig({ applyRootMotion: true })}
              className={`px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                config.applyRootMotion
                  ? 'nc-selected'
                  : 'text-[#dcd5c8] hover:bg-[#f2a22a]/12 hover:text-[#fcf9f2]'
              }`}
            >
              Root Motion
            </button>
            <button
              type="button"
              onClick={() => onUpdateConfig({ applyRootMotion: false })}
              className={`border-l border-[#ebe4d6]/22 px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                !config.applyRootMotion
                  ? 'nc-selected'
                  : 'text-[#dcd5c8] hover:bg-[#f2a22a]/12 hover:text-[#fcf9f2]'
              }`}
            >
              In-Place
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex flex-col gap-1.5 text-xs">
            <span className="text-[#a69f92]">Název balíčku (UPM)</span>
            <input
              type="text"
              value={config.packageName}
              onChange={(e) => onUpdateConfig({ packageName: e.target.value })}
              className="border border-[#ebe4d6]/26 bg-[#0d0c0a] px-3 py-2 text-xs text-[#fcf9f2] transition-colors focus:border-[#f2a22a] focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs">
            <span className="text-[#a69f92]">Autor</span>
            <input
              type="text"
              value={config.authorName}
              onChange={(e) => onUpdateConfig({ authorName: e.target.value })}
              className="border border-[#ebe4d6]/26 bg-[#0d0c0a] px-3 py-2 text-xs text-[#fcf9f2] transition-colors focus:border-[#f2a22a] focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs">
            <span className="text-[#a69f92]">Verze</span>
            <input
              type="text"
              value={config.packageVersion}
              onChange={(e) => onUpdateConfig({ packageVersion: e.target.value })}
              className="border border-[#ebe4d6]/26 bg-[#0d0c0a] px-3 py-2 text-xs text-[#fcf9f2] transition-colors focus:border-[#f2a22a] focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs">
            <span className="text-[#a69f92]">Unity verze</span>
            <select
              value={config.unityVersion}
              onChange={(e) => onUpdateConfig({ unityVersion: e.target.value })}
              className="border border-[#ebe4d6]/26 bg-[#0d0c0a] px-3 py-2 text-xs text-[#fcf9f2] transition-colors focus:border-[#f2a22a] focus:outline-none"
            >
              <option value="2021.3">2021.3 LTS</option>
              <option value="2022.3">2022.3 LTS</option>
              <option value="6000.0">Unity 6 (6000.0)</option>
            </select>
          </label>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[#ebe4d6]/14 pt-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            ['walkSpeed', 0.8, 4.0, 0.1, 'm/s'],
            ['runSpeed', 3.0, 8.5, 0.1, 'm/s'],
            ['crouchSpeed', 0.5, 2.5, 0.1, 'm/s'],
            ['jumpHeight', 0.5, 2.6, 0.05, 'm'],
            ['gravity', -32, -9.8, 0.5, 'm/s²'],
          ].map(([key, min, max, step, unit]) => {
            const k = key as keyof MovementConfig;
            const val = config[k] as number;
            return (
              <label key={key as string} className="flex flex-col gap-1.5 text-xs">
                <span className="flex justify-between">
                  <span className="text-[#a69f92]">{key as string}</span>
                  <span className="tabular-nums font-medium text-[#fcf9f2]">
                    {val.toFixed(1)} {unit as string}
                  </span>
                </span>
                <input
                  type="range"
                  min={min as number}
                  max={max as number}
                  step={step as number}
                  value={val}
                  onChange={(e) => onUpdateConfig({ [k]: parseFloat(e.target.value) })}
                  className="studio-slider"
                />
              </label>
            );
          })}
        </div>
      </section>

      {/* File explorer + Code preview split pane */}
      <section className="grid grid-cols-1 overflow-hidden border border-[#ebe4d6]/24 bg-[#0d0c0a] lg:grid-cols-12">
        <aside className="border-b border-[#ebe4d6]/18 bg-[#12110e] p-3.5 lg:col-span-4 lg:border-r lg:border-b-0">
          <div className="mb-2.5 border-b border-[#ebe4d6]/14 px-1.5 pb-2 text-[11px] font-bold tracking-wider text-[#f2a22a]">
            {config.packageName}/
          </div>
          <div className="flex flex-col gap-0.5">
            {files.map((file) => {
              const active = file.path === selectedFile.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 text-left text-[11px] transition-colors ${
                    active
                      ? 'nc-selected'
                      : 'text-[#dcd5c8] hover:bg-[#f2a22a]/12 hover:text-[#fcf9f2]'
                  }`}
                >
                  <span className="truncate">{file.path}</span>
                </button>
              );
            })}
          </div>
        </aside>

        <div className="flex flex-col lg:col-span-8">
          <div className="flex items-center justify-between gap-4 border-b border-[#ebe4d6]/18 bg-[#141310] px-4 py-2.5">
            <div className="min-w-0">
              <div className="truncate text-xs font-bold text-[#fcf9f2]">{selectedFile.path}</div>
              <div className="truncate text-[11px] text-[#a69f92]">{selectedFile.description}</div>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className={`px-3 py-1.5 text-[11px] whitespace-nowrap shrink-0 ${
                copied ? 'keycap-amber' : 'keycap'
              }`}
            >
              {copied ? 'Zkopírováno' : 'Kopírovat'}
            </button>
          </div>
          <pre className="hud-scroll max-h-[380px] overflow-auto bg-[#0d0c0a] p-4 text-[11.5px] leading-relaxed text-[#e6dfd2]">
            <code>{selectedFile.content}</code>
          </pre>
        </div>
      </section>

      {/* Root Motion vs In-Place Decision Table */}
      <section className="nc-box p-5">
        <h3 className="text-xs font-bold tracking-wider text-[#f2a22a]">02. Root Motion vs. In-Place</h3>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#ebe4d6]/20 text-[11px] font-semibold text-[#a69f92]">
                <th className="py-2.5 pr-4">Situace</th>
                <th className="py-2.5 pr-4">Doporučení</th>
                <th className="py-2.5">Poznámka</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ebe4d6]/10 text-[11.5px]">
              {ROOT_MOTION_DECISIONS.map((row) => (
                <tr key={row.situation}>
                  <td className="py-2.5 pr-4 font-semibold text-[#fcf9f2]">{row.situation}</td>
                  <td className="py-2.5 pr-4 font-medium text-[#f2a22a]">{row.recommendation}</td>
                  <td className="py-2.5 text-[#a69f92]">{row.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
