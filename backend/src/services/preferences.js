// Settings a person keeps on their account. Each setting is checked here, so only known keys with valid values
// ever reach the database. Add new settings by handling another key in `parsePreferencePatch`.
const HEX = /^#[0-9a-f]{6}$/i;

// A colour theme is three hex colours, or null to go back to the default.
export function cleanPalette(input) {
  if (input === null) return { ok: true, value: null };
  if (!input || typeof input !== 'object') return { ok: false };
  const { id, bg, text, accent } = input;
  if (![bg, text, accent].every((value) => typeof value === 'string' && HEX.test(value))) return { ok: false };
  return {
    ok: true,
    value: {
      id: typeof id === 'string' && /^[a-z0-9-]{1,24}$/.test(id) ? id : 'custom',
      bg: bg.toLowerCase(),
      text: text.toLowerCase(),
      accent: accent.toLowerCase(),
    },
  };
}

// Returns `{ set }` (a Mongo $set) for the keys that were sent, or `{ error }`.
export function parsePreferencePatch(body) {
  const set = {};
  if (body && 'palette' in body) {
    const palette = cleanPalette(body.palette);
    if (!palette.ok) return { error: 'Choose valid colours, like #1a2b3c.' };
    set['preferences.palette'] = palette.value;
  }
  return Object.keys(set).length ? { set } : { error: 'There is nothing to save.' };
}
