# 01. אפליקציה: Expo SDK 58

**בחירה:** Expo SDK 58 עם React Native 0.88, ‏TypeScript 6.0 ו-Expo Router.

**למה:** קוד אחד לאייפון, לאנדרואיד ולדפדפן. אפשר לבנות לאייפון בענן, בלי Mac. SDK 58 הוא הגרסה היציבה; SDK 59 עדיין מסומן `next`.

| נתון | ערך | מקור (2026-12-25) |
|---|---|---|
| תאריך יציאה | 15.10.2026 | [Changelog](https://expo.dev/changelog/sdk-58) [מקור 26.12] |
| גרסה אחרונה | `expo` 58.1.5 (22.12.2026) | [npm](https://www.npmjs.com/package/expo) [npm] |
| React Native / React | 0.88.2 / 19.3.0 | [תבנית Expo](https://www.npmjs.com/package/expo-template-default) [npm] |
| TypeScript | 6.0.3 | [תבנית Expo](https://www.npmjs.com/package/expo-template-default) [npm] |
| מינימום מכשירים | iOS 16.4, Android 7 | [Reference](https://docs.expo.dev/versions/latest/) [מקור 26.12] |
| מינימום לפיתוח | Node 22.13, Xcode 26.4 | [Reference](https://docs.expo.dev/versions/latest/) [מקור 26.12] |
| מונוריפו עם pnpm | נתמך, בלי הגדרת Metro ידנית | [Monorepos](https://docs.expo.dev/guides/monorepos/) [מקור] |

**TypeScript 7 כבר קיים ([7.1.2](https://www.npmjs.com/package/typescript), 2026-12-25), ולא נבחר:** ‏`typescript-eslint` 8.77 תומך רק בגרסאות עד 6.1 ([npm](https://www.npmjs.com/package/typescript-eslint)), ותבנית Expo נשארת על 6.0.

## מגבלות שחשוב להכיר

- ‏**Expo Go** מתאים לניסוי מהיר, אבל לא מכיל כל ספרייה מותאמת. ‏Expo ממליצה על development build ([Changelog](https://expo.dev/changelog/sdk-58) [מקור 26.12]). גרסת החנות של Expo Go תומכת ב-SDK האחרון, אבל ביציאה של SDK 58 הודיעו שהיא תגיע רק "תוך כמה שבועות" ([Changelog](https://expo.dev/changelog/sdk-58) [מקור 26.12]). אם היא עוד לא שם, צריך development build ([תיעוד](https://docs.expo.dev/troubleshooting/expo-go-version-mismatch/) [מקור]).
- משתנים שמתחילים ב-`EXPO_PUBLIC_` גלויים לכל מי שמוריד את האפליקציה. אסור לשים בהם סוד ([תיעוד](https://docs.expo.dev/guides/environment-variables/) [מקור]).
- שדרוג SDK הוא עבודה קבועה: Expo שואפת לעקוב אחרי קצב הגרסאות של React Native, כיום שש בשנה ([תיעוד](https://docs.expo.dev/versions/v58.0.0/) [מקור]).

## חלופות

| חלופה | למה לא |
|---|---|
| Swift ו-Kotlin | שתי אפליקציות נפרדות, ולאייפון נדרש Mac |
| Flutter | שפה אחרת (Dart), בלי שיתוף קוד עם האתר |
| אתר בלבד (PWA) | הכי זול. נשאר אפשרי, כי האפליקציה רצה גם בדפדפן |

**עלות:** ‏Expo SDK ו-CLI חינמיים ובקוד פתוח ([FAQ](https://docs.expo.dev/faq/) [מקור]). עלויות בנייה וחנויות: [מסמך 06](06-build.md).

**דרך יציאה:** ‏`npx expo prebuild` מייצר פרויקטים רגילים של iOS ו-Android שאפשר לבנות בלי שירותי Expo. הלוגיקה יושבת ב-`packages/shared` ולא תלויה ב-Expo.
