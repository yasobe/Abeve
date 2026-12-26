# 07. בדיקות

**בחירה:** כלי אחד לכל שכבה, וכולם רצים בפקודה אחת: `pnpm verify`.

| שכבה | כלי | גרסה (npm, ‏2026-12-25) | מה בודקים |
|---|---|---|---|
| לוגיקה ואתר | [Vitest](https://www.npmjs.com/package/vitest) | 5.1.2 | חוקים, אימות נתונים, רכיבי אתר |
| אפליקציה | [jest-expo](https://www.npmjs.com/package/jest-expo) ו-[Testing Library](https://www.npmjs.com/package/@testing-library/react-native) | 58.0.18, 14.1.1 | מסכים |
| מסד והרשאות | [PGlite](https://www.npmjs.com/package/@electric-sql/pglite) | 0.6.4 | מיגרציות ו-RLS על Postgres אמיתי, בלי Docker |
| אתר בדפדפן | [Playwright](https://www.npmjs.com/package/@playwright/test) | 1.66.1 | האתר נפתח ועובד |
| סוגים וסגנון | [TypeScript](https://www.npmjs.com/package/typescript), [ESLint](https://www.npmjs.com/package/eslint), [Prettier](https://www.npmjs.com/package/prettier) | 6.0.3, 10.17.0, 3.10.3 | טעויות לפני הרצה |

**למה שני כלים, Vitest ו-Jest:** ‏Expo מתעדת בדיקות עם Jest דרך `jest-expo`, שמדמה את החלק ה-native ([Unit testing](https://docs.expo.dev/develop/unit-testing/) [מקור]). ‏Vitest מהיר ופשוט יותר לכל השאר.

**למה PGlite ולא `supabase test db`:** הפקודה הרשמית משתמשת ב-pgTAP ורצה מול המסד המקומי של Supabase, שדורש Docker ([תיעוד](https://supabase.com/docs/guides/local-development/cli/testing-and-linting) [מקור]). ‏PGlite רץ מכל מחשב אחרי התקנה רגילה. **המגבלה:** הוא מדמה את הטבלאות והתפקידים של Supabase, ולכן אינו תחליף לניסוי מול פרויקט אמיתי לפני ייצור.

**דרישות Node:** ‏Vitest 5 דורש לפחות 22.12 ([הכרזה](https://vitest.dev/blog/vitest-5.html) [מקור 26.12]). ‏Testing Library ו-React Native דורשים 22.13 ([npm](https://www.npmjs.com/package/react-native)). לכן הריפו דורש 22.13 ומעלה.

## מה נדחה בכוונה

**Maestro** (בדיקות על טלפון אמיתי או אמולטור). הכלי עצמו חינמי. הענן עולה 250 לחודש למכשיר ([Pricing](https://maestro.dev/pricing), 2026-12-26 [חיפוש]). נוסיף כשיהיה מסך אמיתי שכדאי להגן עליו.

## חלופות

‏**Jest לכל השכבות** אפשרי, אבל איטי ומורכב יותר לקוד שאינו native. ‏**Detox** בודק אפליקציה מקצה לקצה, אבל דורש יותר הקמה מ-Maestro.

**עלות:** 0. כל הכלים שנבחרו בקוד פתוח.

**דרך יציאה:** התחביר של Vitest ו-Jest כמעט זהה, כך שמעבר ביניהם הוא בעיקר החלפת ייבוא. בדיקות המסד הן SQL רגיל ועובדות על כל Postgres.
