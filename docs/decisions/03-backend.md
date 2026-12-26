# 03. שרת ומסד: Supabase מול Firebase

**בחירה:** Supabase.

**למה:** זה Postgres רגיל. הרשאות (RLS) ושינויי מסד הם קובצי SQL בריפו, שאפשר לבדוק אוטומטית ולקחת לכל מקום. כשהמוצר לא ידוע, מסד טבלאי גמיש יותר לשינויים.

| נושא | Supabase | Firebase |
|---|---|---|
| מסד | Postgres | Firestore (מסמכים) |
| חינם: נפח | 500MB לפרויקט ([Billing](https://supabase.com/docs/guides/platform/billing-on-supabase) [מקור]) | מכסה יומית: 50K קריאות, 20K כתיבות ([Quotas](https://firebase.google.com/docs/firestore/quotas) [מקור 26.12]) |
| חינם: משתמשים בחודש | 50,000 ([Billing](https://supabase.com/docs/guides/platform/billing-on-supabase) [מקור]) | 50,000 ([Pricing](https://firebase.google.com/pricing) [מקור 26.12]) |
| חינם: פונקציות | 500,000 הפעלות ([Billing](https://supabase.com/docs/guides/platform/billing-on-supabase) [מקור]) | דורש Blaze וכרטיס אשראי ([Plans](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans) [מקור 26.12]) |
| ייצוא מלא | בכל תוכנית, בארבע פקודות. ראה "דרך יציאה" | ייצוא מנוהל דורש Blaze ([Export](https://firebase.google.com/docs/firestore/manage-data/export-import) [מקור 26.12]) |
| אירוח עצמי | כן, Docker ([תיעוד](https://supabase.com/docs/guides/self-hosting/docker) [מקור]) | לא |

כל הנתונים נבדקו ב-2026-12-25.

## מגבלות החינם ב-Supabase

- **שני פרויקטים פעילים** לכל היותר, בכל הארגונים יחד ([Billing](https://supabase.com/docs/guides/platform/billing-on-supabase) [מקור]). פרויקט של אפליקציה אחרת תופס מקום.
- **השהיה** אחרי 7 ימים של פעילות נמוכה. אפשר לשחזר עד שנה ([Pausing](https://supabase.com/docs/guides/platform/free-project-pausing) [מקור]).
- **אין גיבוי אוטומטי.** ב-Pro יש גיבוי יומי ל-7 ימים ([Backups](https://supabase.com/docs/guides/platform/backups) [מקור]).

**עלות:** 0 לפיתוח ולניסוי. לייצור Pro ב-25 לחודש, כולל 10 דולר קרדיט שמכסה פרויקט Micro אחד. כל פרויקט נוסף בארגון עולה מ-10 לחודש ([Compute](https://supabase.com/docs/guides/platform/manage-your-usage/compute) [מקור]).

## כללי אבטחה שנגזרים מהבחירה

- באפליקציה ובאתר משתמשים רק במפתח `sb_publishable_`. מפתח `sb_secret_` עוקף את כל ההרשאות ונשאר בשרת.
- המפתחות הישנים `anon` ו-`service_role` יוצאים משימוש בתחילת 2027, ולכן לא נשתמש בהם ([API keys](https://supabase.com/docs/guides/getting-started/api-keys) [מקור]).
- RLS פעיל על כל טבלה, מהמיגרציה הראשונה.

## חלופות

**Firebase** טוב לסנכרון אופליין ולהודעות push. הוא נדחה בגלל נעילה במבנה מסמכים קנייני. **שרת עצמאי** (Node ו-Postgres) נדחה כי צריך לבנות לבד הזדהות, קבצים וגיבויים.

**דרך יציאה:** ייצוא מלא דורש **ארבע** פקודות. ברירת המחדל לא כוללת נתונים, ומשמיטה את החוקים שהוספנו לטבלאות של Supabase עצמה. צריך Docker:

```bash
supabase db dump --remote --role-only -f roles.sql
supabase db dump --remote -f schema.sql
supabase db dump --remote --data-only --use-copy -f data.sql
supabase db dump --remote --schema auth,storage -f auth_storage.sql
```

**הקבצים האלה רגישים:** הם מכילים גיבובי סיסמאות ומידע של משתמשים. שומרים אותם מחוץ לריפו ומוחקים אחרי השחזור.

קבצים שהועלו ל-Storage לא כלולים ומועברים בנפרד. הנוהל המלא, שנוסה בפועל: [backup.md](../backup.md). את הקבצים טוענים לכל Postgres אחר או ל-Supabase באירוח עצמי. מקורות, 2026-12-25: [db dump](https://supabase.com/docs/reference/cli/supabase-db-dump), [מדריך שחזור](https://supabase.com/docs/guides/self-hosting/restore-from-platform) [מקור 26.12]. הקוד ניגש לנתונים רק דרך ממשק ב-`packages/shared`, כך שמחליפים מימוש אחד.
