# מפת המערכת

מה קיים, איפה הוא יושב, ומה מחובר למה. מתעדכן בכל חבילה.

## התמונה הגדולה

```mermaid
flowchart TB
  phone[אפליקציה] --> shared[חוקים משותפים]
  web[אתר ודשבורד] --> shared
  shared --> api[Supabase API]
  api --> db[(מסד נתונים)]
```

האפליקציה והאתר לא מדברים עם המסד ישירות. הם עוברים דרך החוקים המשותפים, והמסד בודק כל פנייה שוב.

## איפה כל דבר

| מה | איפה |
|---|---|
| אפליקציה | `apps/mobile` |
| אתר ודשבורד | `apps/web` |
| חוקים, סוגים וגישה לנתונים | `packages/shared` |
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

## מי יכול מה

```mermaid
flowchart LR
  guest[אורח] --> public[מתגים והגדרות ציבוריים]
  user[משתמש] --> own[רק השורות שלו]
  admin[מנהל עם אימות דו-שלבי] --> manage[יומן, פרופילים, תפקידים, מתגים והגדרות]
```

הפירוט המלא: [specs/05-database.md](specs/05-database.md).

## מה קורה בלי מישהו שמפעיל

- משתמש חדש מקבל שורה ב-`profiles` וב-`user_settings`.
- שינוי של תפקיד, מתג או הגדרה נרשם ב-`audit_log`.
- מחיקת חשבון מוחקת את כל השורות של המשתמש.

## תחליפים מקומיים

| התחליף | במקום מה |
|---|---|
| נתונים בזיכרון (`memory-item-repository.ts`) | שרת, כשלא הוגדר Supabase |
| מסד בזיכרון (`supabase/tests/database.ts`) | Supabase, בבדיקות המהירות |
| Supabase ב-Docker (`pnpm check:stack`) | פרויקט Supabase בענן |
