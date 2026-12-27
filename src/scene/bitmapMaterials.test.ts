import test from 'node:test';
import assert from 'node:assert/strict';
import { BITMAP_PALETTES, isValidBitmapPalette, type BitmapPaletteId } from './bitmapMaterials';

test('all low-colour bitmap palettes contain valid opaque RGB hex colours', () => {
  const ids = Object.keys(BITMAP_PALETTES) as BitmapPaletteId[];
  assert.ok(ids.length >= 6, 'expected a broad set of reusable period palettes');
  for (const id of ids) {
    const palette = BITMAP_PALETTES[id];
    assert.equal(isValidBitmapPalette(palette), true, `${id} contains an invalid colour`);
    assert.equal(Object.keys(palette).length, 8);
  }
});

test('period palettes remain visually distinct', () => {
  assert.notEqual(BITMAP_PALETTES['tatra-industrial'].accent, BITMAP_PALETTES['vb-police'].accent);
  assert.notEqual(BITMAP_PALETTES['favorit-80s'].mid, BITMAP_PALETTES['crt-monitor'].mid);
  assert.notEqual(BITMAP_PALETTES.newspaper.paper, BITMAP_PALETTES['czechoslovak-80s'].paper);
});

test('invalid palette values are rejected', () => {
  assert.equal(isValidBitmapPalette({
    ink: '#000000',
    shadow: '#111111',
    mid: '#222222',
    light: '#333333',
    paper: '#444444',
    accent: '#555555',
    warning: '#666666',
    highlight: 'transparent',
  }), false);
});
