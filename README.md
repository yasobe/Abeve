# תשתית לאפליקציית מובייל

אפליקציה, אתר, דשבורד ומסד נתונים בריפו אחד. המוצר עדיין לא נבחר, ולכן כל הדוגמאות משתמשות בישות ניטרלית בשם `Item`.

- **מה גמור ומה חסום:** [docs/STATUS.md](docs/STATUS.md)
- **מה רק אתה יכול לעשות:** [docs/HUMAN-TASKS.md](docs/HUMAN-TASKS.md)
- **הסברים פשוטים:** [docs/learn](docs/learn)
- **פיתוח, ניסוי וייצור:** [docs/environments.md](docs/environments.md)
- **למה נבחר כל כלי:** [docs/decisions](docs/decisions/README.md)

## התחלה

צריך [Node](https://nodejs.org) בגרסה 22.13 ומעלה.

```bash
npm install -g pnpm   # פעם אחת במחשב
pnpm install          # מתקין את הפרויקט
pnpm dev              # מריץ את הכול
```

| מה              | איפה                            |
| --------------- | ------------------------------- |
| אתר             | http://localhost:3000           |
| דשבורד          | http://localhost:3000/dashboard |
| אפליקציה בדפדפן | http://localhost:8081           |

להרצה בטלפון: התקן **Expo Go**, הרץ `pnpm --filter @repo/mobile dev` וסרוק את הקוד. הטלפון והמחשב צריכים להיות באותה רשת.

## בדיקה

```bash
pnpm verify
```

הפקודה מריצה הכול: עיצוב, חוקי קוד, סוגים, בדיקות, הרשאות במסד, בנייה ובדיקה בדפדפן. בסוף מופיע `VERIFY PASSED`, או שם השלב שנכשל. אחרי שינוי שנכשל בעיצוב, `pnpm format` מתקן לבד.

אותן בדיקות רצות ב-GitHub על כל בקשת מיזוג. אפשר להריץ רק חלק: `pnpm verify tests`, או `quality`, ‏`types`, ‏`build`.

`pnpm install` מפעיל גם שתי חסימות של git: אי אפשר לשמור סוד, ואי אפשר לדחוף ישירות לענף הראשי.

## מה יש בכל תיקייה

| תיקייה            | תוכן                                                    |
| ----------------- | ------------------------------------------------------- |
| `apps/mobile`     | האפליקציה (Expo)                                        |
| `apps/web`        | האתר והדשבורד (Next.js)                                 |
| `packages/shared` | חוקים, סוגי נתונים וגישה לנתונים. משותף לשתי האפליקציות |
| `packages/ui`     | צבעים, מידות ורכיבי תצוגה משותפים                       |
| `supabase`        | מבנה המסד, הרשאות ובדיקות שלהן                          |
| `scripts`         | פקודות העבודה, והבדיקות של סודות ומיגרציות              |
| `.claude`         | הכללים, המדריכים והחסימות של Claude                     |
| `docs`            | החלטות, מצב, משימות והסברים                             |

## משתני סביבה

בהרצה הראשונה `pnpm dev` יוצר לכל אפליקציה קובץ `.env.local` מתוך [`apps/web/.env.example`](apps/web/.env.example) ו-[`apps/mobile/.env.example`](apps/mobile/.env.example).

- בלי שרת מוגדר, הכול רץ על **נתונים זמניים**, ויש על כך הודעה על המסך.
- בעלייה נבדקים הערכים. ערך שגוי עוצר את האפליקציה עם הודעה שמסבירה מה לתקן.
- בסביבת ניסוי ובייצור חובה להגדיר שרת, ורק עם `https`.
- **אף פעם לא שמים כאן סוד.** המשתנים האלה גלויים לכל מי שמוריד את האפליקציה.

## מסד נתונים מקומי (לא חובה)

הבדיקות רצות בלי Docker. כדי להריץ Supabase מלא על המחשב צריך Docker:

```bash
pnpm --filter @repo/db exec supabase start
pnpm --filter @repo/db exec supabase stop
```

## מה עוד נמצא בריפו

שלוש אפליקציות קיימות, שהתשתית לא נוגעת בהן:

- **Tick (טיק)**: יומן מסחר. חי ב-https://yasobe.github.io/Abeve/. למפתחים: [HANDOFF.md](HANDOFF.md)
- **Shaar (שער)**: שומר לאפליקציות מסיחות. מדריך: [SHAAR.md](SHAAR.md)
- **Tzalul (צלול)**: ב-`docs/tzalul`

הקבצים שלהן: `src`, `tools`, `tests`, `build.py`, `supabase*.sql`, `supabase/shaar.sql`, `supabase/functions`, והקבצים שאינם Markdown ב-`docs`.

**חשוב:** האתר של Tick מוגש מהתיקייה `docs`. לכן כל קובץ שנוסף שם הופך לציבורי.
