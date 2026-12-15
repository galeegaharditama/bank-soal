import { ILocalHistoryDataSource } from '../../datasource/history/ILocalHistoryDataSource.js';

const KEY = 'question-bank.history';
const MAX_ENTRIES = 20;

/** Last sessions on this device: at, subject, grade, chapters, score, total, wrongIds (PRD 9). */
export class LocalStorageHistoryDataSource extends ILocalHistoryDataSource {
  load() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  }

  save(entry) {
    try {
      localStorage.setItem(KEY, JSON.stringify([entry, ...this.load()].slice(0, MAX_ENTRIES)));
    } catch {
      // storage full or private mode: the score is lost, practice still works
    }
  }
}
