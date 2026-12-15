import { ITaxonomyRepository } from '../../../domain/repository/taxonomy/ITaxonomyRepository.js';
import { planTaxonomy } from '../../../domain/model/taxonomy/TaxonomyPlan.js';
import { chapterKey, nameKey, normalizeName } from '../../../domain/model/taxonomy/Taxonomy.js';
import { toSubject, toChapter } from '../../mapper/TaxonomyMapper.js';

/** Implements the domain contract on top of a provider-agnostic taxonomy data source. */
export class TaxonomyRepository extends ITaxonomyRepository {
  constructor(remote) {
    super();
    this.remote = remote;
  }

  async listSubjects() {
    return (await this.remote.listSubjects()).map(toSubject);
  }

  async listChapters(filter) {
    return (await this.remote.listChapters(filter)).map(toChapter);
  }

  async createSubject(name) {
    return toSubject(await this.remote.createSubject(normalizeName(name)));
  }

  async renameSubject(id, name) {
    return toSubject(await this.remote.renameSubject(id, normalizeName(name)));
  }

  async removeSubject(id) {
    return this.remote.removeSubject(id);
  }

  async createChapter(chapter) {
    return toChapter(await this.remote.createChapter({ ...chapter, name: normalizeName(chapter.name) }));
  }

  async renameChapter(id, name) {
    return toChapter(await this.remote.renameChapter(id, normalizeName(name)));
  }

  async removeChapter(id) {
    return this.remote.removeChapter(id);
  }

  /** Read-only: which mapel/bab an import would create. */
  async plan(questions) {
    const [subjects, chapters] = await Promise.all([this.listSubjects(), this.listChapters()]);
    return planTaxonomy(questions, subjects, chapters);
  }

  /** Create whatever an import needs, then hand back the id lookups. */
  async ensure(questions) {
    const [subjects, chapters] = await Promise.all([this.listSubjects(), this.listChapters()]);
    const plan = planTaxonomy(questions, subjects, chapters);

    const subjectByKey = new Map(subjects.map((subject) => [nameKey(subject.name), subject]));
    for (const name of plan.missingSubjects) {
      const created = await this.createSubject(name);
      subjectByKey.set(nameKey(name), created);
    }

    const chapterByKey = new Map(
      chapters.map((chapter) => [chapterKey(chapter.subjectId, chapter.grade, chapter.name), chapter])
    );
    for (const chapter of plan.missingChapters) {
      const subject = subjectByKey.get(nameKey(chapter.subjectName));
      if (!subject) continue;

      const created = await this.createChapter({
        subjectId: subject.id,
        grade: chapter.grade,
        name: chapter.name,
      });
      chapterByKey.set(chapterKey(subject.id, chapter.grade, chapter.name), created);
    }

    return {
      subjectIdFor: (name) => subjectByKey.get(nameKey(name))?.id ?? null,
      chapterIdFor: (question) => {
        const subject = subjectByKey.get(nameKey(question.subject));
        if (!subject) return null;
        return chapterByKey.get(chapterKey(subject.id, question.grade, question.chapter))?.id ?? null;
      },
    };
  }
}
