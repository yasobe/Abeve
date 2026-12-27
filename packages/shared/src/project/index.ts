/** Only for the server and the tests: it brings a Markdown reader, which a phone does not need. */
export { DocumentError, wordsOf, type Block, type Inline } from './markdown';
export { SYSTEMS, type Lesson, type Project, type Source, type Stage, type Task } from './model';
export { documentOf, readProject, type Documents } from './read-project';
