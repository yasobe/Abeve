# מפת המערכת

מה קיים, איפה הוא יושב, ומה מחובר למה. מתעדכן בכל חבילה.

## התמונה הגדולה

```mermaid
flowchart TB
  phone[אפליקציה] --> shared[חוקים משותפים]
  web[אתר ודשבורד] --> shared
  shared --> api[Supabase API]
  shared --> auth[שרת הכניסה]
  auth --> mail[מייל עם קוד]
  auth --> db
  outside[מערכת חיצונית] -->|אירוע חתום| server[שירותי רקע]
  schedule[תזמון, כל דקה] --> server
  server --> db
  server --> providers[מייל והתראות]
  server --> files[קבצים]
  api --> db[(מסד נתונים)]
```

האפליקציה והאתר לא מדברים עם המסד ישירות. הם עוברים דרך החוקים המשותפים, והמסד בודק כל פנייה שוב.

## איפה כל דבר

| מה | איפה |
|---|---|
| אפליקציה | `apps/mobile` |
| אתר ודשבורד | `apps/web` |
| חוקים, סוגים וגישה לנתונים | `packages/shared` |
| כניסה וחשבון, החוקים | `packages/shared/src/auth.ts` |
| מסכי כניסה וחשבון | `apps/mobile/src/app`, `apps/web/src/app/sign-in`, `apps/web/src/app/two-step` |
| תבנית המייל עם הקוד | `supabase/templates` |
| בדיקות מקצה לקצה מול Supabase מקומי | `e2e/stack` |
| משימות, מיילים, התראות, קבצים ואירועים | `packages/server` |
| הכתובות של שירותי הרקע | `apps/web/src/app/api` |
| רכיבי מסך | `packages/ui` |
| מיגרציות, נתוני דוגמה ובדיקות הרשאה | `supabase` |
| בדיקות ב-GitHub | `.github/workflows/ci.yml` |

## הטבלאות

| טבלה | של מי השורה |
|---|---|
| `items` | של המשתמש |
| `profiles`, `user_settings`, `devices` | של המשתמש, ונמחקות עם החשבון |
| `user_roles` | של המשתמש, ורק השרת כותב |
| `audit_log` | של מי שביצע את הפעולה. נשארת אחרי מחיקה, בלי המזהה שלו |
| `feature_flags`, `app_settings` | של המערכת |
| `private.jobs`, `private.deliveries`, `private.job_schedules` | של השרת. אף משתמש לא מגיע, גם לא מנהל |

קבצים יושבים באחסון `user-files`, בתיקייה לכל משתמש.

## מי יכול מה

```mermaid
flowchart LR
  guest[אורח] --> public[מתגים והגדרות ציבוריים]
  user[משתמש] --> own[רק השורות שלו]
  admin[מנהל עם אימות דו-שלבי] --> manage[יומן, פרופילים, תפקידים, מתגים והגדרות]
```

הפירוט המלא: [specs/05-database.md](specs/05-database.md).

בכל פנייה המסד בודק גם שהסשן פתוח. יציאה סוגרת את הגישה מיד.

**איך נעשים מנהל:** נכנסים באתר, מוסיפים אימות דו-שלבי, ואז בעל המסד מריץ `private.grant_admin`. אין דרך אחרת.

## מה קורה בלי מישהו שמפעיל

- משתמש חדש מקבל שורה ב-`profiles` וב-`user_settings`.
- שינוי של תפקיד, מתג או הגדרה נרשם ב-`audit_log`.
- מחיקת חשבון מוחקת את כל השורות של המשתמש, ומשימה מוחקת את הקבצים שלו.
- קובץ חדש נבדק לפי התוכן שלו, ונמחק אם הוא לא מה שהוצהר.
- מנהל חדש מקבל על זה מייל.
- פעם ביום נמחקות משימות ישנות.

## תחליפים מקומיים

| התחליף | במקום מה |
|---|---|
| נתונים בזיכרון (`memory-item-repository.ts`) | שרת, כשלא הוגדר Supabase |
| משתמש לדוגמה וקוד קבוע (`memory-auth-service.ts`) | שרת כניסה ומייל, כשלא הוגדר Supabase |
| Mailpit | שליחת מיילים והתראות אמיתית |
| מסד בזיכרון (`supabase/tests/database.ts`) | Supabase, בבדיקות המהירות |
| Supabase ב-Docker (`pnpm check:stack`) | פרויקט Supabase בענן |
