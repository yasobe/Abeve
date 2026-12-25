// A small shell reader for the command guard. It understands quotes, line continuations, redirects,
// heredocs and nested commands, so the guard sees what would run and not how it was typed.

/**
 * Splits text into simple commands: `words` without quotes, `writes` (files that `>` writes to) and
 * `heredocs` (text passed with `<<`).
 */
export function parseCommands(text) {
  const commands = [];
  let command = newCommand();
  let word = null; // null: not inside a word
  let isWriteTarget = false;
  let openHeredocs = [];
  let i = 0;

  const endWord = () => {
    if (word === null) return;
    (isWriteTarget ? command.writes : command.words).push(word);
    word = null;
    isWriteTarget = false;
  };
  const endCommand = () => {
    endWord();
    isWriteTarget = false;
    if (command.words.length + command.writes.length + command.heredocs.length > 0) {
      commands.push(command);
    }
    command = newCommand();
  };
  const addNested = (inner) => commands.push(...parseCommands(inner));

  while (i < text.length) {
    const rest = text.slice(i);
    const char = text[i];
    const continuation = /^\\\r?\n/.exec(rest);

    if (continuation) {
      i += continuation[0].length;
    } else if (char === '\\') {
      word = (word ?? '') + (text[i + 1] ?? '');
      i += 2;
    } else if (char === "'") {
      const end = indexOrEnd(text, "'", i + 1);
      word = (word ?? '') + text.slice(i + 1, end);
      i = end + 1;
    } else if (char === '"') {
      const { value, end } = readDoubleQuotes(text, i + 1, addNested);
      word = (word ?? '') + value;
      i = end;
    } else if (/^[$<>]\(/.test(rest)) {
      const end = closingParenthesis(text, i + 2);
      addNested(text.slice(i + 2, end));
      word = (word ?? '') + '$()';
      i = end + 1;
    } else if (char === '`') {
      const end = indexOrEnd(text, '`', i + 1);
      addNested(text.slice(i + 1, end));
      word = (word ?? '') + '$()';
      i = end + 1;
    } else if (char === '#' && word === null) {
      i = indexOrEnd(text, '\n', i);
    } else if (/^<<-?[ \t]*(?=[\w'"\\])/.test(rest) && !rest.startsWith('<<<')) {
      endWord();
      const [match, quoted, plain] = /^<<-?[ \t]*(?:\\?(["'])?([\w-]+)\1?)?/.exec(rest);
      openHeredocs.push({ delimiter: plain ?? quoted ?? '', command });
      i += match.length;
    } else if (rest.startsWith('<<<')) {
      endWord();
      i += 3;
    } else if (/^(?:&>>?|>>|>\||>)/.test(rest)) {
      if (word !== null && /^\d+$/.test(word)) word = null; // The number in `2>`.
      endWord();
      i += /^(?:&>>?|>>|>\||>)/.exec(rest)[0].length;
      const duplicate = /^&(?:\d+|-)/.exec(text.slice(i)); // `2>&1` writes to no file.
      if (duplicate) i += duplicate[0].length;
      else isWriteTarget = true;
    } else if (char === '<') {
      endWord();
      i += 1;
    } else if (char === '\n') {
      endCommand();
      i += 1;
      for (const { delimiter, command: owner } of openHeredocs) {
        const end = new RegExp(`^[ \\t]*${delimiter}[ \\t]*\\r?$`, 'm').exec(text.slice(i));
        const length = end ? end.index : text.length - i;
        owner.heredocs.push(text.slice(i, i + length));
        i += length + (end?.[0].length ?? 0);
      }
      openHeredocs = [];
    } else if (/[;&|()]/.test(char)) {
      endCommand();
      i += 1;
    } else if (/\s/.test(char)) {
      endWord();
      i += 1;
    } else {
      word = (word ?? '') + char;
      i += 1;
    }
  }
  endCommand();
  return commands;
}

function newCommand() {
  return { words: [], writes: [], heredocs: [] };
}

function indexOrEnd(text, search, from) {
  const index = text.indexOf(search, from);
  return index === -1 ? text.length : index;
}

function closingParenthesis(text, from) {
  let depth = 1;
  for (let i = from; i < text.length; i += 1) {
    if (text[i] === '(') depth += 1;
    if (text[i] === ')') depth -= 1;
    if (depth === 0) return i;
  }
  return text.length;
}

function readDoubleQuotes(text, from, addNested) {
  let value = '';
  let i = from;
  while (i < text.length && text[i] !== '"') {
    if (text[i] === '\\') {
      const escaped = text[i + 1] ?? '';
      if (escaped !== '\n') value += /["\\$`]/.test(escaped) ? escaped : `\\${escaped}`;
      i += 2;
    } else if (text.startsWith('$(', i)) {
      const end = closingParenthesis(text, i + 2);
      addNested(text.slice(i + 2, end));
      value += '$()';
      i = end + 1;
    } else if (text[i] === '`') {
      const end = indexOrEnd(text, '`', i + 1);
      addNested(text.slice(i + 1, end));
      value += '$()';
      i = end + 1;
    } else {
      value += text[i];
      i += 1;
    }
  }
  return { value, end: i + 1 };
}
