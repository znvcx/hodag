const HEADER = '# Écrit par Hodag. Tes retouches à la main marchent, mais seront\n# remplacées la prochaine fois que tu appliques un rice depuis l’application.\n';

/** Mini-émetteur YAML : chaînes toujours entre guillemets, structures indentées. */
export function yaml(value, depth = 0) {
  const pad = '  '.repeat(depth);
  const flat = (v) => (typeof v === 'string' ? JSON.stringify(v) : String(v));
  const scalar = (v) => v === null || typeof v !== 'object';
  if (scalar(value)) return flat(value);
  if (Array.isArray(value)) {
    if (value.every(scalar)) return `[${value.map(flat).join(', ')}]`;
    return value.map((v) => `\n${pad}- ${scalar(v) ? flat(v) : yaml(v, depth + 1).replace(/^\s*\n?\s*/, '')}`).join('');
  }
  const entries = Object.entries(value).filter(([, v]) => v !== undefined);
  if (!entries.length) return '{}';
  return entries.map(([k, v]) => {
    const key = /^[a-z_][\w-]*$/i.test(k) ? k : JSON.stringify(k);
    return `\n${pad}${key}: ${yaml(v, depth + 1)}`;
  }).join('').replace(/: \n/g, ':\n');
}
/** Un fichier complet, avec son en-tête. */
export const doc = (o) => HEADER + yaml(o).replace(/^\n/, '') + '\n';
