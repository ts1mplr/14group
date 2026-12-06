// Đọc/ghi JSON vào localStorage hoặc sessionStorage, tự lùi về bộ nhớ khi chạy test (Node).
const memory = { local: new Map(), session: new Map() };

function backend(kind) {
  try {
    const s = kind === 'session' ? globalThis.sessionStorage : globalThis.localStorage;
    if (s) return s;
  } catch {
    /* trình duyệt chặn storage */
  }
  const m = memory[kind];
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

export function readJSON(key, fallback = null, kind = 'local') {
  try {
    const raw = backend(kind).getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeJSON(key, value, kind = 'local') {
  try {
    backend(kind).setItem(key, JSON.stringify(value));
  } catch {
    /* hết dung lượng hoặc bị chặn – bỏ qua trong bản demo */
  }
}

export function removeKey(key, kind = 'local') {
  try {
    backend(kind).removeItem(key);
  } catch {
    /* bỏ qua */
  }
}
