import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import type { TextInput } from 'react-native';
import { textModerationRejected, type RejectedTextField } from '@/services/api/errors';

export type ModerationFailure = { status?: number; code?: string; rejectedFields?: readonly RejectedTextField[] };
type TextFields = { name?: string; description?: string; storeName?: string; ingredients?: readonly string[] };
type FieldGroup = keyof TextFields;
type Issues = Record<string, string>;
type TextInputHandle = ComponentRef<typeof TextInput>;
export const isTextRejection = (failure: ModerationFailure) => failure.status === 422 && failure.code === textModerationRejected;
const fieldGroup = (field: string): FieldGroup | undefined => {
  if (/^ingredients\[(0|[1-9]\d*)\]$/.test(field)) return 'ingredients';
  if (field === 'name' || field === 'description' || field === 'storeName') return field;
};

/** Apply errors only to keys present in the submitted payload, never arbitrary response keys. */
export function mapTextIssues(failure: ModerationFailure, sent: TextFields, stillCurrent: (group: FieldGroup) => boolean): Issues {
  const issues: Issues = Object.create(null);
  if (!isTextRejection(failure)) return issues;
  for (const { field, message } of failure.rejectedFields ?? []) {
    const group = fieldGroup(field);
    if (!group || !stillCurrent(group)) continue;
    const index = group === 'ingredients' ? Number(field.slice(12, -1)) : -1;
    if (group === 'ingredients' ? index >= 0 && index < (sent.ingredients?.length ?? 0) : sent[group] !== undefined) {
      issues[field] ??= message;
    }
  }
  return issues;
}

export function useTextModeration(order: readonly (FieldGroup)[]) {
  const [issues, setIssues] = useState<Issues>({});
  const [target, setTarget] = useState<{ field: string }>();
  const inputs = useRef<Record<string, TextInputHandle | null>>({});
  const revisions = useRef({ name: 0, description: 0, storeName: 0, ingredients: 0 });
  const epoch = useRef(0);
  useEffect(() => () => { ++epoch.current; }, []);
  useEffect(() => {
    if (!target) return;
    const frame = requestAnimationFrame(() => inputs.current[target.field]?.focus());
    return () => cancelAnimationFrame(frame);
  }, [target]);
  const refFor = (field: string) => (input: TextInputHandle | null) => { inputs.current[field] = input; };
  const change = (group: Exclude<FieldGroup, 'ingredients'>) => {
    ++revisions.current[group];
    setIssues((old) => { const next = { ...old }; delete next[group]; return next; });
  };
  const changeIngredients = (before: readonly string[], after: readonly string[], removed?: number) => {
    ++revisions.current.ingredients;
    setIssues((old) => {
      const next = Object.fromEntries(Object.entries(old).filter(([field]) => fieldGroup(field) !== 'ingredients'));
      before.forEach((value, index) => {
        const newIndex = removed === undefined ? index : index > removed ? index - 1 : index;
        const message = old[`ingredients[${index}]`];
        if (index !== removed && message && value === after[newIndex]) next[`ingredients[${newIndex}]`] = message;
      });
      return next;
    });
  };
  const reset = useCallback(() => { ++epoch.current; setIssues({}); setTarget(undefined); }, []);
  const begin = (sent: TextFields) => {
    const key = epoch.current;
    const revision = { ...revisions.current };
    return (failure: ModerationFailure) => {
      if (key !== epoch.current || !isTextRejection(failure)) return;
      const mapped = mapTextIssues(failure, sent, (group) => revision[group] === revisions.current[group]);
      setIssues((old) => ({ ...old, ...mapped }));
      const sorted = Object.keys(mapped).sort((a, b) => order.indexOf(fieldGroup(a)!) - order.indexOf(fieldGroup(b)!) || a.localeCompare(b, 'es-MX', { numeric: true }));
      if (sorted[0]) setTarget({ field: sorted[0] });
    };
  };
  return { issues, refFor, change, changeIngredients, reset, begin };
}
