import {
  questionRepository,
  historyRepository,
  imageRepository,
  isBackendConfigured,
  backendHint,
} from '../../data/container.js';
import { $, longDate, setStatus } from '../shared/ui.js';
import { createStartView } from './startView.js';
import { createSessionView } from './sessionView.js';
import { createResultView } from './resultView.js';
import { createHistoryView } from './historyView.js';

const showView = (name) => {
  for (const view of ['start', 'session', 'result']) {
    $(`${view}-view`).hidden = view !== name;
  }
  window.scrollTo(0, 0);
};

const historyView = createHistoryView({ historyRepository });

const sessionView = createSessionView({
  imageRepository,
  onFinish(items, filter) {
    const score = items.filter((item) => item.correct).length;

    historyRepository.save({
      at: new Date().toISOString(),
      subject: filter.subject,
      grade: filter.grade,
      chapters: filter.chapters,
      score,
      total: items.length,
      wrongIds: items.filter((item) => !item.correct).map((item) => item.question.id),
    });

    resultView.show({ items, score, filter });
    showView('result');
  },
  onExit() {
    showView('start');
    historyView.render();
  },
});

const resultView = createResultView({
  imageRepository,
  onRepeat(questions, filter) {
    sessionView.start(questions, filter);
    showView('session');
  },
  onChangeFilter() {
    showView('start');
    historyView.render();
  },
});

const startView = createStartView({
  onStart(questions, filter) {
    sessionView.start(questions, filter);
    showView('session');
  },
});

async function boot() {
  if (!isBackendConfigured) {
    $('loading').hidden = true;
    setStatus(backendHint, 'error');
    return;
  }

  try {
    const pool = await questionRepository.list({ activeOnly: true });
    const updatedAt = await questionRepository.latestUpdate().catch(() => null);
    $('data-version').textContent = updatedAt ? `Data per ${longDate(updatedAt)}` : '';

    startView.setPool(pool);
    startView.render();
    historyView.render();
    $('loading').hidden = true;
    showView('start');
  } catch (error) {
    $('loading').hidden = true;
    setStatus(error.message, 'error', boot);
  }
}

boot();
