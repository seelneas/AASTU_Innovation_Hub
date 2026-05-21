/**
 * application_area column stores either a legacy plain string or a JSON string array.
 */

function normalizeApplicationArea(raw) {
  if (raw == null || raw === '') return null;
  const s = String(raw).trim();
  if (!s) return null;
  if (s.startsWith('[')) {
    try {
      const parsed = JSON.parse(s);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.map((v) => String(v).trim()).filter(Boolean);
        return cleaned.length ? JSON.stringify(cleaned) : null;
      }
    } catch {
      /* fall through */
    }
  }
  return s;
}

function applicationAreaIsEmpty(raw) {
  const normalized = normalizeApplicationArea(raw);
  if (!normalized) return true;
  if (normalized.startsWith('[')) {
    try {
      return JSON.parse(normalized).length === 0;
    } catch {
      return false;
    }
  }
  return false;
}

function formatApplicationAreaForDisplay(raw) {
  if (!raw) return '';
  const s = String(raw).trim();
  if (s.startsWith('[')) {
    try {
      const arr = JSON.parse(s);
      if (Array.isArray(arr)) return arr.join(', ');
    } catch {
      /* fall through */
    }
  }
  return s;
}

module.exports = {
  normalizeApplicationArea,
  applicationAreaIsEmpty,
  formatApplicationAreaForDisplay,
};
