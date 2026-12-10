const listeners = new Set<() => void>();

export function onInboxInvalidated(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function invalidateInbox() {
  listeners.forEach((listener) => listener());
}
