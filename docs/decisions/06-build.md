# 06. בנייה והפצה: EAS

**בחירה:** ‏EAS Build. ‏Expo שינתה את השם ל-Expo Build, אבל הפקודה `eas` והקובץ `eas.json` נשארו ([Pricing](https://expo.dev/pricing) [מקור 26.12]).

**למה:** בונה אפליקציית אייפון בענן, בלי Mac. שומר את החתימות ומפריד בין פיתוח, ניסוי וייצור.

## עלות

| תוכנית | מחיר לחודש | מה כלול | מקור (2026-12-25) |
|---|---|---|---|
| Free | 0 | 15 בניות Android ו-15 בניות iOS, תור איטי | [Pricing](https://expo.dev/pricing) [מקור 26.12] |
| Starter | 19 | 45 דולר קרדיט לבניות | [Plans](https://docs.expo.dev/billing/plans/) [מקור] |
| Production | 199 | 225 דולר קרדיט | [Pricing](https://expo.dev/pricing) [מקור 26.12] |

בתוכנית החינמית **אי אפשר לחרוג ולהתחייב בטעות** ([Plans](https://docs.expo.dev/billing/plans/) [מקור]). בתשלום, בנייה עולה 1 עד 4 דולר לפי סוג השרת ([Usage pricing](https://docs.expo.dev/billing/usage-based-pricing/) [מקור]).

**עלות החנויות, בנפרד:**

| חנות | מחיר | הערה | מקור (2026-12-25) |
|---|---|---|---|
| Apple | 99 לשנה | חובה ל-TestFlight ול-App Store | [Enroll](https://developer.apple.com/programs/enroll/) [מקור 26.12], [השוואת חברויות](https://developer.apple.com/support/compare-memberships/) [מקור] |
| Google Play | 25, פעם אחת | חשבון אישי חדש: 12 בודקים במשך 14 יום רצופים לפני פרסום | [הרשמה](https://support.google.com/googleplay/android-developer/answer/6112435), [בודקים](https://support.google.com/googleplay/android-developer/answer/14151465) [חיפוש] |

## מה אפשר בלי לשלם

- להריץ באייפון ובאנדרואיד דרך Expo Go.
- לבנות קובץ APK ולהתקין אותו ישירות באנדרואיד.
- להריץ את האפליקציה בדפדפן.

**מה אי אפשר:** להתקין גרסה עצמאית באייפון דרך EAS, או לפרסם ב-App Store. אין צורך להחליט על זה עכשיו.

## חלופות

| חלופה | למה לא |
|---|---|
| ‏`eas build --local` | אותו תהליך על המחשב שלך. לאייפון נדרש Mac. טוב כגיבוי ([תיעוד](https://docs.expo.dev/build-reference/local-builds/) [מקור]) |
| GitHub Actions ו-Fastlane | יותר שליטה, אבל ניהול חתימות ידני |

**דרך יציאה:** ‏`npx expo prebuild` ואז Xcode ו-Android Studio רגילים. לפני עזיבה מורידים את מפתחות החתימה עם `eas credentials`.
