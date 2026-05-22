const STORAGE_VERSION = 'v1';
const MAX_STORED_IDS = 300;

function toastedKey(userId: string) {
  return `aastu_notif_toasted_${STORAGE_VERSION}_${userId}`;
}

function initKey(userId: string) {
  return `aastu_notif_toast_init_${STORAGE_VERSION}_${userId}`;
}

export function getToastedNotificationIds(userId: string): Set<string> {
  try {
    const raw = localStorage.getItem(toastedKey(userId));
    if (!raw) return new Set();
    const ids = JSON.parse(raw) as string[];
    return new Set(Array.isArray(ids) ? ids : []);
  } catch {
    return new Set();
  }
}

export function markNotificationsToasted(userId: string, ids: string[]): void {
  if (!ids.length) return;
  const set = getToastedNotificationIds(userId);
  ids.forEach((id) => set.add(id));
  const arr = Array.from(set);
  const trimmed = arr.length > MAX_STORED_IDS ? arr.slice(-MAX_STORED_IDS) : arr;
  localStorage.setItem(toastedKey(userId), JSON.stringify(trimmed));
}

/** One-time: existing unread items before this feature should not all toast on first load. */
export function seedExistingUnreadWithoutToasts(userId: string, unreadIds: string[]): boolean {
  if (localStorage.getItem(initKey(userId))) return false;
  if (unreadIds.length) markNotificationsToasted(userId, unreadIds);
  localStorage.setItem(initKey(userId), '1');
  return true;
}

export function clearNotificationToastState(userId: string): void {
  localStorage.removeItem(toastedKey(userId));
  localStorage.removeItem(initKey(userId));
}
