# שלוש סביבות נפרדות

סביבה היא עותק מלא של המערכת, עם מסד וכתובת משלה. כך ניסוי לא נוגע במשתמשים אמיתיים.

| | פיתוח | ניסוי | ייצור |
|---|---|---|---|
| **מי משתמש** | Claude ואתה | אתה | משתמשים אמיתיים |
| **ערך `APP_ENV`** | `development` | `staging` | `production` |
| **מסד** | זמני, או Supabase מקומי | פרויקט Supabase נפרד | פרויקט Supabase נפרד |
| **אתר** | המחשב שלך | Vercel, סביבת Preview | Vercel, סביבת Production |
| **אפליקציה** | Expo Go | פרופיל `preview` ב-EAS | פרופיל `production` ב-EAS |
| **שם על הטלפון** | Foundation (dev) | Foundation (staging) | Foundation |
| **מי מעדכן** | Claude | Claude, אחרי שתחבר חשבונות | **רק אתה** |

## גרסת הדגמה

חוץ משלוש הסביבות יש `demo`: האתר והאפליקציה בדפדפן, עם נתוני דוגמה בלבד ובלי שרת. היא נועדה לפתיחה מהירה מהטלפון.

- בונים אותה רק בפקודה `build:demo`, של האתר או של האפליקציה.
- בכל מסך כתוב "גרסת הדגמה". הדשבורד פתוח בה בלי כניסה, כי אין בו אנשים אמיתיים.
- הבנייה נעצרת אם Vercel בונה לייצור, או אם הוגדרה כתובת או מפתח של מסד.
- שינוי בדשבורד נשמר בזיכרון של השרת לזמן קצר, וייתכן שמבקר אחר יראה אותו. לא להקליד שם מידע אמיתי.
- הדרישות של `staging` ו-`production` לא השתנו.

## מה מונע ערבוב

- **האתר:** אם Vercel בונה גרסת ניסוי עם הגדרות ייצור, או להפך, הבנייה נעצרת.
- **האפליקציה:** לפני כל בנייה נבדקים הערכים. ערך חסר, כתובת מקומית או מפתח סודי עוצרים אותה.
- **הטלפון:** לכל סביבה מזהה אחר, ולכן גרסת ניסוי לא מחליפה את האמיתית.
- **ייצור לא עולה לבד:** מיזוג לענף הראשי לא מפרסם את האתר. זה מוגדר ב-`apps/web/vercel.json`.
- **Claude חסום** מפריסה לייצור, וסודות הייצור לא נמצאים אצלו.

מה שאף בדיקה לא יכולה לדעת: אם הדבקת בסביבת הניסוי את הכתובת של מסד הייצור. לכן כדאי ששמות הפרויקטים יסתיימו ב-`-staging` וב-`-production`.

## איפה מזינים ערכים

הערכים האלה לא סודיים, אבל הם שונים בין הסביבות.

| שירות | איפה |
|---|---|
| Vercel | **Settings**, ואז **Environment Variables**. בוחרים Preview או Production |
| EAS | באתר [expo.dev](https://expo.dev), בפרויקט, תחת **Environment variables** |

לאתר: `NEXT_PUBLIC_APP_ENV`, ‏`NEXT_PUBLIC_SUPABASE_URL`, ‏`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

לאפליקציה: `EXPO_PUBLIC_SUPABASE_URL`, ‏`EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. הערך `EXPO_PUBLIC_APP_ENV` כבר כתוב ב-`apps/mobile/eas.json`.

לא חובה, לתקלות ולמדידה: `NEXT_PUBLIC_SENTRY_DSN` באתר, `EXPO_PUBLIC_SENTRY_DSN` ו-`EXPO_PUBLIC_POSTHOG_KEY` באפליקציה. ערך ריק אומר שלא נשלח כלום. איך מפעילים: משימה 8 ב-[HUMAN-TASKS.md](HUMAN-TASKS.md).

## הדרך של שינוי עד למשתמשים

1. Claude עובד בענף ופותח בקשת מיזוג.
2. הבדיקות רצות ב-GitHub. אם Vercel מחובר, נוצר גם אתר ניסוי.
3. אתה בודק וממזג.
4. מיגרציות רצות קודם על מסד הניסוי, ורק אחר כך על הייצור.
5. Claude מכין גרסה (`/release-version`) בענף חדש שיוצא מהענף הראשי, ולכן יש בו את כל מה שמוזג.
6. אתה מפרסם את גרסת הניסוי **של הענף הזה בלבד**: ב-Vercel, בתפריט שלה, **Promote to Production**. Vercel בונה אותה מחדש עם הגדרות הייצור.

**למה לא גרסת ניסוי אחרת:** בענף ישן חסר מה שמוזג אחריו, והוא היה נעלם מהאתר.

מקורות, נבדקו ב-2026-12-25: [הגדרות Git של Vercel](https://vercel.com/docs/project-configuration/git-configuration), [קידום לייצור ב-Vercel](https://vercel.com/docs/deployments/promote-preview-to-production), [סביבות ב-EAS](https://docs.expo.dev/eas/environment-variables/).
