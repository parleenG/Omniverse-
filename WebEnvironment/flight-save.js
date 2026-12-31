export function normaliseFlightSave(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { position:[0,0,95], surveyed:[] };
  const raw = Array.isArray(value.position) ? value.position : [];
  const position = [0,1,2].map((index,fallback) => Number.isFinite(raw[index]) ? Math.max(-1000000,Math.min(1000000,raw[index])) : [0,0,95][fallback]);
  const surveyed = Array.isArray(value.surveyed) ? [...new Set(value.surveyed.filter(item=>typeof item==='string'&&item.length<=180))].slice(0,500) : [];
  return { position, surveyed };
}
export function loadFlightSave(storage,key) {
  try { const raw=storage.getItem(key); return raw ? normaliseFlightSave(JSON.parse(raw)) : normaliseFlightSave(null); }
  catch { return normaliseFlightSave(null); }
}
export function persistFlightSave(storage,key,state) {
  const safe=normaliseFlightSave(state);
  try { storage.setItem(key,JSON.stringify({version:1,...safe})); return true; }
  catch { return false; }
}
