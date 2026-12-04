import { createOrderJournal } from '../orderJournal';

export function orderJournalFixture(values = new Map<string, string>()) {
  return createOrderJournal({
    get: async (key) => values.get(key) ?? null,
    set: async (key, value) => { values.set(key, value); },
    remove: async (key) => { values.delete(key); },
  });
}
