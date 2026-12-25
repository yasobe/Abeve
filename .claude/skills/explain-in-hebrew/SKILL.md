---
name: explain-in-hebrew
description: Explain work, a decision or a problem to the user in simple Hebrew. Use for summaries, status updates, questions, documents in docs/learn, and whenever the user asks what something means.
---

# Explain in Hebrew

The reader is smart, is not a developer, and often reads on a phone.

## Order

1. **The result first**, in one sentence. What works now, or what is broken.
2. **What the reader has to do**, if anything. If nothing, say so.
3. **Why**, only what helps to decide.
4. **What is not certain** or was not checked.

## Style

- Short sentences. One idea in each.
- Everyday words. Explain a technical word the first time, in the same sentence: "מיגרציה, כלומר קובץ שמשנה את מבנה המסד".
- Keep names of commands, files and buttons in their original language, in `code` or **bold**, exactly as they appear on screen.
- Do not start a line with an English word. It breaks the direction of the text.
- Narrow tables only, two columns. No long code blocks.
- Numbers instead of adjectives: "51 שניות", not "מהיר".
- Say what failed as plainly as what worked. Never write that something was checked if it was not.
- No praise, no filler, no repeating the question.

## A document in `docs/learn`

Name it `NN.md` with the next number, and use these sections:

1. `## מה נבנה`
2. `## למה ככה`
3. `## איך בודקים`: steps the reader can do alone, with the expected result.
4. `## שלוש שאלות הבנה`: about reasons and consequences, not definitions. The answers go inside `<details>`.

`docs/` is public. No private details.
