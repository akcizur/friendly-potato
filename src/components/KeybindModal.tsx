import React, { useEffect, useState } from 'react';
import {
  DEFAULT_GAMEPAD_BINDINGS,
  DEFAULT_KEY_BINDINGS,
  findGamepadConflicts,
  findKeyConflicts,
  formatGamepadButton,
  formatKeyCode,
  GAMEPAD_ACTION_LIST,
  KEYBOARD_ACTION_LIST,
  type GamepadActionId,
  type GamepadBindings,
  type KeyboardActionId,
  type KeyBindings,
} from '../core/keyBindings';

interface KeybindModalProps {
  open: boolean;
  onClose: () => void;
  keyBindings: KeyBindings;
  gamepadBindings: GamepadBindings;
  onChangeKeys: (next: KeyBindings) => void;
  onChangeGamepad: (next: GamepadBindings) => void;
  onNotify: (msg: string) => void;
}

export const KeybindModal: React.FC<KeybindModalProps> = ({
  open,
  onClose,
  keyBindings,
  gamepadBindings,
  onChangeKeys,
  onChangeGamepad,
  onNotify,
}) => {
  const [tab, setTab] = useState<'keyboard' | 'gamepad'>('keyboard');
  const [capturingKey, setCapturingKey] = useState<KeyboardActionId | null>(null);
  const [capturingPad, setCapturingPad] = useState<GamepadActionId | null>(null);

  useEffect(() => {
    if (!open || !capturingKey) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setCapturingKey(null);
        return;
      }
      const next = { ...keyBindings, [capturingKey]: e.code };
      onChangeKeys(next);
      setCapturingKey(null);
      onNotify(`Klávesa uložena: ${formatKeyCode(e.code)}`);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, capturingKey, keyBindings, onChangeKeys, onNotify]);

  useEffect(() => {
    if (!open || !capturingPad) return;
    let raf = 0;
    const poll = () => {
      const pads = typeof navigator !== 'undefined' ? navigator.getGamepads?.() : null;
      const gp = pads ? Array.from(pads).find((p) => p && p.connected) : null;
      if (gp) {
        for (let i = 0; i < gp.buttons.length; i++) {
          if (gp.buttons[i].pressed || gp.buttons[i].value > 0.65) {
            const next = { ...gamepadBindings, [capturingPad]: i };
            onChangeGamepad(next);
            setCapturingPad(null);
            onNotify(`Gamepad tlačítko uloženo: ${formatGamepadButton(i)}`);
            return;
          }
        }
      }
      raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(raf);
  }, [open, capturingPad, gamepadBindings, onChangeGamepad, onNotify]);

  if (!open) return null;

  const kbConflicts = findKeyConflicts(keyBindings);
  const gpConflicts = findGamepadConflicts(gamepadBindings);
  const hasAnyKbConflict = Object.values(kbConflicts).some((arr) => arr.length > 0);
  const hasAnyGpConflict = Object.values(gpConflicts).some((arr) => arr.length > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0c0a]/82 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Přemapování ovládání"
    >
      <div className="nc-window flex max-h-[88vh] w-full max-w-[620px] flex-col font-mono ui-fade-in">
        <div className="flex items-center justify-between border-b border-[#ebe4d6]/24 px-5 py-3">
          <div>
            <h2 className="text-sm font-bold tracking-wide text-[#fcf9f2]">
              Přemapování ovládání
            </h2>
            <p className="mt-0.5 text-[10.5px] text-[#a69f92]">
              Vazby se ukládají trvale do prohlížeče.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setCapturingKey(null);
              setCapturingPad(null);
              onClose();
            }}
            className="keycap-red h-8 px-3 text-[11px]"
          >
            ZAVŘÍT
          </button>
        </div>

        {/* Device Tabs */}
        <div className="flex items-center gap-1 border-b border-[#ebe4d6]/16 px-5 py-2">
          <button
            type="button"
            onClick={() => {
              setCapturingPad(null);
              setTab('keyboard');
            }}
            className={`h-8 px-3 text-[11px] ${tab === 'keyboard' ? 'keycap-amber' : 'keycap'}`}
          >
            Klávesnice
          </button>
          <button
            type="button"
            onClick={() => {
              setCapturingKey(null);
              setTab('gamepad');
            }}
            className={`h-8 px-3 text-[11px] ${tab === 'gamepad' ? 'keycap-amber' : 'keycap'}`}
          >
            Gamepad
          </button>
          <button
            type="button"
            onClick={() => {
              if (tab === 'keyboard') {
                onChangeKeys({ ...DEFAULT_KEY_BINDINGS });
                onNotify('Klávesnice obnovena na výchozí');
              } else {
                onChangeGamepad({ ...DEFAULT_GAMEPAD_BINDINGS });
                onNotify('Gamepad obnoven na výchozí');
              }
            }}
            className="crt-btn ml-auto h-8 px-3 text-[10.5px] text-[#dcd5c8]"
          >
            Obnovit výchozí
          </button>
        </div>

        {/* Conflict Warning Banner */}
        {(tab === 'keyboard' ? hasAnyKbConflict : hasAnyGpConflict) && (
          <div className="border-b border-[#dc4b38]/40 bg-[#dc4b38]/14 px-5 py-1.5 text-[10.5px] font-semibold text-[#ef6350]">
            Detekován konflikt kláves/tlačítek — dvě akce sdílí stejný vstup.
          </div>
        )}

        <div className="hud-scroll flex-1 overflow-y-auto px-5 py-3">
          {tab === 'keyboard' ? (
            <div className="space-y-1.5">
              {KEYBOARD_ACTION_LIST.map((item) => {
                const isListening = capturingKey === item.id;
                const conflicts = kbConflicts[item.id];
                return (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-3 border px-3 py-2 text-xs ${
                      conflicts.length > 0
                        ? 'border-[#dc4b38]/70 bg-[#dc4b38]/10'
                        : 'border-[#ebe4d6]/14 bg-[#141310]'
                    }`}
                  >
                    <div>
                      <span className="font-semibold text-[#fcf9f2]">{item.label}</span>
                      <span className="ml-2 text-[10px] text-[#8e877a]">{item.group}</span>
                      {conflicts.length > 0 && (
                        <div className="text-[9.5px] text-[#ef6350]">
                          Konflikt s: {conflicts.join(', ')}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setCapturingKey(isListening ? null : item.id)}
                      className={`h-7 min-w-[104px] px-3 text-[11px] font-bold ${
                        isListening ? 'keycap-red' : 'keycap'
                      }`}
                    >
                      {isListening ? 'Stiskni klávesu…' : formatKeyCode(keyBindings[item.id])}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="mb-2 text-[10.5px] text-[#a69f92]">
                Připojte ovladač, klikněte na tlačítko akce a stiskněte libovolné tlačítko na gamepadu.
              </div>
              {GAMEPAD_ACTION_LIST.map((item) => {
                const isListening = capturingPad === item.id;
                const conflicts = gpConflicts[item.id];
                return (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-3 border px-3 py-2 text-xs ${
                      conflicts.length > 0
                        ? 'border-[#dc4b38]/70 bg-[#dc4b38]/10'
                        : 'border-[#ebe4d6]/14 bg-[#141310]'
                    }`}
                  >
                    <div>
                      <span className="font-semibold text-[#fcf9f2]">{item.label}</span>
                      {conflicts.length > 0 && (
                        <div className="text-[9.5px] text-[#ef6350]">
                          Konflikt s: {conflicts.join(', ')}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setCapturingPad(isListening ? null : item.id)}
                      className={`h-7 min-w-[110px] px-3 text-[11px] font-bold ${
                        isListening ? 'keycap-red' : 'keycap'
                      }`}
                    >
                      {isListening ? 'Čekám na stisk…' : formatGamepadButton(gamepadBindings[item.id])}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
