export const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);

/** Fusion en profondeur, sans modifier `base`. Les listes sont remplacées, pas mélangées. */
export function merge(base, patch) {
  const out = { ...base };
  for (const [k, v] of Object.entries(patch || {})) out[k] = isObj(v) && isObj(base?.[k]) ? merge(base[k], v) : v;
  return out;
}

const zonesOf = (z) => [...z.left, ...z.center, ...z.right];
/** Tous les éléments affichés, de gauche à droite, puis ceux que seuls les autres écrans montrent. */
export const barItems = (bar) => [...new Set([...zonesOf(bar), ...(bar.others === 'own' ? zonesOf(bar.side) : [])])];
