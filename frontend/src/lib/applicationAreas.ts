/** Parse / serialize application_area (supports legacy single string or JSON array). */

export function parseApplicationAreas(value: string | null | undefined): string[] {
  if (!value || !String(value).trim()) return [];
  const s = String(value).trim();
  if (s.startsWith('[')) {
    try {
      const parsed = JSON.parse(s);
      if (Array.isArray(parsed)) {
        return parsed.map((v) => String(v).trim()).filter(Boolean);
      }
    } catch {
      /* legacy */
    }
  }
  return [s];
}

export function serializeApplicationAreas(areas: string[]): string {
  const cleaned = areas.map((a) => a.trim()).filter(Boolean);
  return cleaned.length ? JSON.stringify(cleaned) : '';
}

export function formatApplicationAreasDisplay(value: string | null | undefined): string {
  const areas = parseApplicationAreas(value);
  return areas.length ? areas.join(', ') : '';
}

export function hasApplicationAreas(value: string | null | undefined): boolean {
  return parseApplicationAreas(value).length > 0;
}
