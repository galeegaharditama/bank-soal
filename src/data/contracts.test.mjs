import assert from 'node:assert/strict';

import { IQuestionRepository } from '../domain/repository/question/IQuestionRepository.js';
import { IStoryRepository } from '../domain/repository/story/IStoryRepository.js';
import { ITaxonomyRepository } from '../domain/repository/taxonomy/ITaxonomyRepository.js';
import { IAuthRepository } from '../domain/repository/auth/IAuthRepository.js';
import { IImageRepository } from '../domain/repository/image/IImageRepository.js';
import { IHistoryRepository } from '../domain/repository/history/IHistoryRepository.js';

import { IRemoteQuestionDataSource } from './datasource/question/IRemoteQuestionDataSource.js';
import { IRemoteStoryDataSource } from './datasource/story/IRemoteStoryDataSource.js';
import { IRemoteTaxonomyDataSource } from './datasource/taxonomy/IRemoteTaxonomyDataSource.js';
import { IRemoteAuthDataSource } from './datasource/auth/IRemoteAuthDataSource.js';
import { IRemoteImageDataSource } from './datasource/image/IRemoteImageDataSource.js';
import { ILocalHistoryDataSource } from './datasource/history/ILocalHistoryDataSource.js';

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

const methods = (type) =>
  Object.getOwnPropertyNames(type.prototype).filter((name) => name !== 'constructor');

const assertImplements = (contract, implementation) => {
  const missing = methods(contract).filter((name) => !methods(implementation).includes(name));
  assert.deepEqual(
    missing,
    [],
    `${implementation.name} belum mengimplementasi: ${missing.join(', ')}`
  );
};

assertImplements(IQuestionRepository, QuestionRepository);
assertImplements(IStoryRepository, StoryRepository);
assertImplements(ITaxonomyRepository, TaxonomyRepository);
assertImplements(IAuthRepository, AuthRepository);
assertImplements(IImageRepository, ImageRepository);
assertImplements(IHistoryRepository, HistoryRepository);

assertImplements(IRemoteQuestionDataSource, RemoteQuestionDataSource);
assertImplements(IRemoteStoryDataSource, RemoteStoryDataSource);
assertImplements(IRemoteTaxonomyDataSource, RemoteTaxonomyDataSource);
assertImplements(IRemoteAuthDataSource, RemoteAuthDataSource);
assertImplements(IRemoteImageDataSource, RemoteImageDataSource);
assertImplements(ILocalHistoryDataSource, LocalStorageHistoryDataSource);

console.log('Repository and data source contracts passed.');
