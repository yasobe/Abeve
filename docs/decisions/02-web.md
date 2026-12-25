# 02. אתר ודשבורד: Next.js על Vercel

**בחירה:** ‏Next.js 16 באפליקציה אחת שמכילה אתר (`/`) ודשבורד (`/dashboard`), באירוח Vercel.

**למה:** אותו React ואותו TypeScript כמו באפליקציה. כל בקשת מיזוג יכולה לקבל כתובת תצוגה משלה. אפשר להריץ גם מחוץ ל-Vercel.

| נתון | ערך | מקור (2026-12-25) |
|---|---|---|
| גרסה אחרונה | 16.5.3 | [npm](https://www.npmjs.com/package/next) [npm] |
| מינימום Node | 20.9 | [Installation](https://nextjs.org/docs/app/getting-started/installation) [מקור] |
| מינימום TypeScript | 5.1 | [Upgrade 16](https://nextjs.org/docs/app/guides/upgrading/version-16) [מקור] |
| כלי הבנייה | Turbopack, ברירת מחדל | [Upgrade 16](https://nextjs.org/docs/app/guides/upgrading/version-16) [מקור] |
| ‏`next lint` | הוסר. מריצים ESLint ישירות | [Upgrade 16](https://nextjs.org/docs/app/guides/upgrading/version-16) [מקור] |

## עלות

| תוכנית | מחיר | מה חשוב | מקור (2026-12-25) |
|---|---|---|---|
| Hobby | 0 | **לשימוש אישי או לא מסחרי בלבד** | [Terms](https://vercel.com/legal/terms) [חיפוש] |
| Hobby | 0 | 100GB תעבורה בחודש. חריגה עלולה להשהות את האתר | [Pricing](https://vercel.com/docs/pricing), [Fair use](https://vercel.com/docs/limits/fair-use-guidelines) [חיפוש] |
| Pro | 20 לחודש | מושב מפתח אחד ו-20 דולר קרדיט שימוש | [Pro plan](https://vercel.com/docs/plans/pro-plan) [חיפוש] |

ב-Pro מוגדר כברירת מחדל תקציב שימוש נוסף של 200 דולר ([Pro plan](https://vercel.com/docs/plans/pro-plan) [חיפוש]). אם משדרגים, מורידים אותו ביום הראשון.

**המשמעות:** ברגע שהמוצר מרוויח כסף, צריך Pro.

## סביבות

ל-Vercel יש `development`, ‏`preview` ו-`production` ([תיעוד](https://vercel.com/docs/deployments/environments) [מקור]). ‏`preview` ישמש אותנו כסביבת הניסוי. סביבה מותאמת בשם `staging` היא תכונה של תוכניות בתשלום ([Pricing](https://vercel.com/pricing) [חיפוש], לא אומת איזו תוכנית).

## חלופות

| חלופה | למה לא |
|---|---|
| Expo Web גם לאתר | מתאים לאפליקציה, פחות לאתר תוכן ולחיפוש בגוגל |
| Cloudflare או Netlify | אפשריים, אבל דורשים שכבת התאמה ל-Next.js |
| שתי אפליקציות נפרדות | כפל תחזוקה לפני שיש סיבה |

**דרך יציאה:** ‏Next.js רץ כשרת Node או בתוך Docker עם כל התכונות ([Deploying](https://nextjs.org/docs/app/getting-started/deploying) [מקור]). אין בקוד שימוש בשירותים שקיימים רק ב-Vercel.
