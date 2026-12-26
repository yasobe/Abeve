# 05. ניטור ומדידה: Sentry ו-PostHog מול Expo Observe

**בחירה:** ‏**Sentry** לתקלות, ‏**PostHog** למדידת שימוש. ‏Expo Observe נשאר תוספת חינמית לשלב שאחרי ההשקה.

**למה:** יש לנו אפליקציה וגם אתר. ‏Expo Observe מודד את האפליקציה בלבד, ולא עונה על שאלות מוצר כמו "כמה משתמשים חזרו".

| | Sentry | PostHog | Expo Observe |
|---|---|---|---|
| תקלות באפליקציה | כן | כן, קריסות native בהפעלה ידנית | כן, מ-SDK 57 |
| תקלות באתר ובשרת | כן | כן | לא |
| ביצועים | כן | חלקי | כן, זה הייעוד |
| שימוש, משפכים, חזרה | לא | כן | אירועים בלבד |
| חינם בחודש | 5,000 תקלות, משתמש אחד | 1M אירועים, 100K תקלות, פרויקט אחד | 100K אירועים |
| בתשלום | 29 (או 26 בתשלום שנתי) | לפי שימוש | כלול בתוכניות Expo, מ-19 |

מקורות, 2026-12-25: ‏Sentry: [Pricing](https://sentry.io/pricing/), [Billing docs](https://docs.sentry.io/pricing/) [מקור 26.12]. ‏PostHog: [Pricing](https://posthog.com/pricing), [Error tracking](https://posthog.com/docs/error-tracking/pricing) [מקור 26.12]. ‏Expo Observe: [Introduction](https://docs.expo.dev/eas/observe/introduction/), [Errors](https://docs.expo.dev/eas/observe/errors/), [Billing plans](https://docs.expo.dev/billing/plans/) [מקור].

## מה צריך לדעת

- ‏**Expo Observe לא עובד ב-Expo Go** ([Get started](https://docs.expo.dev/eas/observe/get-started/) [מקור]). גם קריסות native של PostHog דורשות תוסף native.
- **פרטיות:** ב-PostHog בוחרים אזור אחסון (ארה"ב או האיחוד האירופי) בהקמה, **ואי אפשר לשנות אחר כך** ([Expo guide](https://docs.expo.dev/guides/using-posthog/) [מקור 26.12]). העברת אירועים בין אזורים אפשרית רק דרך התמיכה, בתוכניות היקרות ([בלוג](https://posthog.com/blog/posthog-cloud-eu) [מקור 26.12]). ההמלצה: האיחוד האירופי.
- העלאת מפות קוד ל-Sentry דורשת `SENTRY_AUTH_TOKEN`. זה סוד: הוא נשמר ב-EAS וב-GitHub ולא בריפו ([תיעוד](https://docs.sentry.io/platforms/react-native/sourcemaps/uploading/expo/) [מקור 26.12]).
- לא שולחים מיילים, שמות או תוכן של משתמשים לאף אחד מהשירותים.

## חלופות

- **PostHog בלבד:** אפשרי, ופחות ספקים. ‏Sentry נבחר כי תקלות הן הייעוד שלו. אם נרצה לצמצם, זה הוויתור הראשון.
- **Expo Observe בלבד:** מספיק אם מוותרים על האתר ועל מדידת מוצר.

**מצב כרגע (חבילה 9):** הקוד מוכן ומכובה. צריך חשבונות, וזה רשום ב-[HUMAN-TASKS](../HUMAN-TASKS.md), משימה 8.

**בלי ערכות פיתוח, בינתיים:** הדיווחים נשלחים בפנייה רגילה לשרת של כל שירות. ערכת פיתוח אוספת לבד גם כתובות, לחיצות ופרטי מכשיר. כאן נשלח רק מה שבחרנו, אחרי ניקוי. המחיר: אין קריסות native, ואין מפות קוד. כשיהיה קובץ התקנה אפשר להחליף את זה בקובץ אחד, `packages/shared/src/telemetry/telemetry.ts`.

מקורות, 2026-12-26: פורמט השליחה של Sentry ([Envelopes](https://develop.sentry.dev/sdk/foundations/envelopes/) [מקור]), ושל PostHog ([Capture API](https://posthog.com/docs/api/capture) [מקור]).

**עלות:** 0 בהתחלה.

**דרך יציאה:** כל הקריאות עוברות דרך ממשק אחד, כך שהחלפת ספק נוגעת בקובץ אחד. ‏PostHog ניתן גם לאירוח עצמי, בלי תמיכה מהחברה ([בלוג](https://posthog.com/blog/posthog-cloud-eu) [מקור 26.12]).
