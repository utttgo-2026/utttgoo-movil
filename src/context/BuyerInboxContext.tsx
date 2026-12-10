import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { useAuth } from './AuthContext';
import { onInboxInvalidated } from '@/services/push/inboxEvents';

const InboxContext = createContext({ count: undefined as number | undefined, revision: 0,
  refreshCount: () => {}, applyCount: (_count: number) => {} });

export const useBuyerInbox = () => useContext(InboxContext);

export function BuyerInboxProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, user, productPhotoSessionRevision } = useAuth();
  return <InboxScope key={isAuthenticated && user ? `${user.id}:${productPhotoSessionRevision}` : 'guest'}>{children}</InboxScope>;
}

function InboxScope({ children }: { children: ReactNode }) {
  const { isAuthenticated, user, notificationUnreadCount } = useAuth();
  const [count, setCount] = useState<number>();
  const [revision, setRevision] = useState(0);
  const enabled = isAuthenticated && !!user;
  const live = useRef(false);
  const seq = useRef(0);
  const pending = useRef<AbortController | undefined>(undefined);
  const queued = useRef(false);
  const unavailable = useRef(false);
  const retryAt = useRef(0);
  const invalidateCountRequest = useCallback(() => { ++seq.current; }, []);
  const applyCount = useCallback((value: number) => { invalidateCountRequest(); setCount(value); }, [invalidateCountRequest]);
  const refreshCount = useCallback(function refresh() {
    if (!live.current || !enabled || !notificationUnreadCount || unavailable.current || Date.now() < retryAt.current) return;
    if (pending.current) { queued.current = true; return; }
    const controller = new AbortController();
    pending.current = controller;
    const version = seq.current;
    void (async () => {
      try {
        const result = await notificationUnreadCount(controller.signal);
        if (!live.current || controller.signal.aborted) return;
        if (result.success) { if (version === seq.current) setCount(result.data); }
        else if (result.status === 404) unavailable.current = true;
        else if (result.status === 429) retryAt.current = Date.now() + (result.retryAfterMs ?? 60000);
      } finally {
        if (pending.current === controller) {
          pending.current = undefined;
          if (queued.current) { queued.current = false; refresh(); }
        }
      }
    })().catch(() => undefined);
  }, [enabled, notificationUnreadCount]);

  useEffect(() => {
    if (!enabled) return;
    live.current = true;
    refreshCount();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const sync = () => { setRevision((value) => value + 1); refreshCount(); };
    const schedule = (delay: number) => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { timer = undefined; sync(); }, delay);
    };
    const unsubscribe = onInboxInvalidated(() => {
      schedule(1000);
      if (retry) clearTimeout(retry);
      // FCM can win the race with inbox persistence. Retry once per push burst.
      retry = setTimeout(sync, 5000);
    });
    let previous = AppState.currentState;
    const listener = AppState.addEventListener('change', (next) => {
      if (next === 'active' && (previous === 'background' || previous === 'inactive') && !timer) schedule(250);
      previous = next;
    });
    return () => {
      live.current = false; invalidateCountRequest();
      pending.current?.abort(); pending.current = undefined; queued.current = false;
      if (timer) clearTimeout(timer);
      if (retry) clearTimeout(retry);
      unsubscribe(); listener.remove();
    };
  }, [enabled, refreshCount, invalidateCountRequest]);
  const value = useMemo(() => ({ count, revision, refreshCount, applyCount }), [count, revision, refreshCount, applyCount]);
  return <InboxContext.Provider value={value}>{children}</InboxContext.Provider>;
}
