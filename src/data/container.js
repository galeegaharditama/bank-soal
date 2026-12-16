import { createRemoteGateways } from './remote/util/provider/supabase/index.js';
import { QuestionRepository } from './repository/question/QuestionRepository.js';
import { StoryRepository } from './repository/story/StoryRepository.js';
import { TaxonomyRepository } from './repository/taxonomy/TaxonomyRepository.js';
import { AuthRepository } from './repository/auth/AuthRepository.js';
import { ImageRepository } from './repository/image/ImageRepository.js';
import { HistoryRepository } from './repository/history/HistoryRepository.js';
import { RemoteQuestionDataSource } from './remote/question/RemoteQuestionDataSource.js';
import { RemoteStoryDataSource } from './remote/story/RemoteStoryDataSource.js';
import { RemoteTaxonomyDataSource } from './remote/taxonomy/RemoteTaxonomyDataSource.js';
import { RemoteAuthDataSource } from './remote/auth/RemoteAuthDataSource.js';
import { RemoteImageDataSource } from './remote/image/RemoteImageDataSource.js';
import { LocalStorageHistoryDataSource } from './local/history/LocalStorageHistoryDataSource.js';

// Composition root: the only place that knows which provider is installed.
const remote = createRemoteGateways();

export const isBackendConfigured = remote.isConfigured;
export const backendHint =
  'Isi SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY di src/data/remote/util/provider/supabase/config.js dulu.';

export const questionRepository = new QuestionRepository(new RemoteQuestionDataSource(remote.table));
export const storyRepository = new StoryRepository(new RemoteStoryDataSource(remote.table));
export const taxonomyRepository = new TaxonomyRepository(new RemoteTaxonomyDataSource(remote.table));
export const authRepository = new AuthRepository(new RemoteAuthDataSource(remote.auth));
export const imageRepository = new ImageRepository(new RemoteImageDataSource(remote.storage));
export const historyRepository = new HistoryRepository(new LocalStorageHistoryDataSource());
