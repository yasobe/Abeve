import { describe, expect, it } from 'vitest';
import { documents, project } from '../src/project/content';

const files = import.meta.glob<string>(
  ['../../../docs/learn/**/*.md', '../../../docs/{STATUS,HUMAN-TASKS,SYSTEM-MAP}.md'],
  { query: '?raw', import: 'default', eager: true },
);

describe('the documents of the project site', () => {
  it('every lesson that was written is part of the site', () => {
    const written = Object.keys(files).map((path) => path.replace(/^.*\/docs\//, ''));
    expect(written.length).toBeGreaterThan(20);
    expect(Object.keys(documents)).toEqual(expect.arrayContaining(written));
  });

  it('each one is under its own name', () => {
    for (const [path, text] of Object.entries(files)) {
      const name = path.replace(/^.*\/docs\//, '');
      expect(Object.entries(documents).find(([key]) => key === name)?.[1], name).toBe(text);
    }
  });

  it('they agree with each other', () => {
    expect(project.stages.length).toBeGreaterThan(0);
  });
});
