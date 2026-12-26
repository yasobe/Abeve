# 04. מייל: Resend

**בחירה:** ‏Resend, מחובר ל-Supabase Auth דרך SMTP. בפיתוח מקומי: Mailpit, שמגיע עם Supabase.

**למה בכלל צריך ספק:** המייל המובנה של Supabase מיועד לניסיון בלבד. הוא שולח רק לחברי הצוות ([Test auth flows](https://supabase.com/docs/guides/auth/testing-auth-flows) [מקור]), עד 2 הודעות בשעה, בכל תוכנית ([Rate limits](https://supabase.com/docs/guides/auth/rate-limits) [מקור 26.12]).

**למה Resend:** המסלול החינמי הגדול מבין אלה שהושוו עם מחיר ידוע, חיבור מתועד ל-Supabase, והגדרה פשוטה.

| ספק | חינם | בתשלום | מקור (2026-12-25) |
|---|---|---|---|
| **Resend** | 3,000 בחודש, עד 100 ביום, 3 דומיינים | 20 לחודש ל-50,000. מעבר לזה 0.90 לאלף | [Pricing](https://resend.com/pricing), [Quotas](https://resend.com/docs/knowledge-base/account-quotas-and-limits) [מקור 26.12] |
| Postmark | 100 בחודש | 15 לחודש ל-10,000. מעבר לזה 1.80 לאלף | [Pricing](https://postmarkapp.com/pricing) [חיפוש] |
| Amazon SES | אין יותר ללקוחות חדשים, מ-21.7.2026. יש קרדיט ל-AWS בחצי השנה הראשונה | מ-0.16 לאלף (Essentials) | [Pricing](https://aws.amazon.com/ses/pricing/) [חיפוש] |

## מה צריך לדעת

- צריך **דומיין משלך** ואימות שלו לפני שליחה למשתמשים ([SMTP](https://resend.com/docs/send-with-smtp) [מקור 26.12]).
- חיבור ל-Supabase: שרת `smtp.resend.com`, פורט 465, משתמש `resend`, והסיסמה היא מפתח ה-API ([מדריך](https://resend.com/docs/send-with-supabase-smtp) [מקור 26.12]). המפתח מוזן בלוח הבקרה של Supabase ולא נשמר בריפו.
- אחרי חיבור SMTP בלוח הבקרה, המגבלה ב-Supabase עולה ל-30 בשעה, ואפשר לשנות אותה ([Custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) [מקור 26.12]).
- בפיתוח מקומי שום מייל לא יוצא מהמחשב. רואים אותם ב-Mailpit, ‏`localhost:54324` ([תיעוד](https://supabase.com/docs/guides/local-development/cli/testing-and-linting) [מקור]).

## חלופות

‏**Postmark** ממוקד במיילים תפעוליים, אבל החינם קטן. ‏**Amazon SES** הזול ביותר בנפח גדול, אבל דורש חשבון AWS ויותר הגדרות.

**עלות:** 0 עד 100 מיילים ביום. מעבר לזה 20 לחודש. דומיין נקנה בנפרד.

**דרך יציאה:** החיבור הוא SMTP רגיל. מחליפים שרת, משתמש וסיסמה בלוח הבקרה, ומעדכנים את רשומות ה-DNS של הדומיין. אין שינוי קוד.
