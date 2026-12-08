const ITEM_KEY = "bussola-financeira:local-pluggy-item:v1";

export function getLocalPluggyItemId(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(ITEM_KEY);
}

export function setLocalPluggyItemId(itemId: string | null): void {
  if (typeof window === "undefined") return;
  if (itemId) window.localStorage.setItem(ITEM_KEY, itemId);
  else window.localStorage.removeItem(ITEM_KEY);
}
