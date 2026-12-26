import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { noTextInScreens } from './text-rules.mjs';

const linter = new Linter();
const problems = (code) =>
  linter.verify(
    code,
    {
      files: ['**/*.tsx'],
      languageOptions: { parser: tseslint.parser },
      rules: { 'no-restricted-syntax': noTextInScreens },
    },
    'screen.tsx',
  );

for (const code of [
  `const x = <Text>שלום</Text>;`,
  `const x = <Text>Hello</Text>;`,
  `const x = <Text>{'Hello there'}</Text>;`,
  `const x = <Text>{isNew ? 'Save' : t('items.save')}</Text>;`,
  `const x = <Text>{isNew && 'Save'}</Text>;`,
  'const x = <Text>{`Save ${name}`}</Text>;',
  'const x = <Text>{isNew ? `Save ${name}` : null}</Text>;',
  `const x = <Button label={name ?? 'Save'} />;`,
  `const x = <Button label="Save" />;`,
  `const x = <Button label={'Save'} />;`,
  'const x = <Button label={`Save ${name}`} />;',
  `const x = <Button label={isNew ? 'Save' : t('items.save')} />;`,
  `const x = <View aria-label="Menu" />;`,
  `const problem = 'משהו השתבש';`,
  'const problem = `שלום ${name}`;',
  `export const metadata = { title: 'Dashboard' };`,
]) {
  test(`refuses ${code}`, () => {
    const found = problems(code);
    assert.ok(found.length > 0);
    assert.ok(found.every(({ ruleId }) => ruleId === 'no-restricted-syntax'));
  });
}

for (const code of [
  `const x = <Text>{t('items.title')}</Text>;`,
  `const x = <Button label={t(isNew ? 'items.new' : 'items.save')} kind="main" />;`,
  `const x = <Text>✓</Text>;`,
  `const x = <Text>{kind === 'main' && t('items.save')}</Text>;`,
  'const x = <Text>{`${count} / ${total}`}</Text>;',
  `const steps = [{ title: 'welcome.first.title' }];`,
  `console.error('Saving failed');`,
]) {
  test(`allows ${code}`, () => {
    assert.deepEqual(problems(code), []);
  });
}
