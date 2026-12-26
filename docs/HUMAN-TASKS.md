# משימות שרק אתה יכול לעשות

שום דבר כאן לא חוסם את העבודה המקומית. לכל משימה כתוב מה משמש בינתיים במקומה.

**כלל אחד:** אף פעם לא מדביקים סוד (סיסמה, מפתח סודי, טוקן) בצ'אט או בקובץ בריפו. הריפו הזה ציבורי.

## עכשיו

### 1. לקרוא ולמזג את בקשות המיזוג, לפי הסדר

**למה רק אתה:** ביקשת שרק אתה תמזג.

**בינתיים:** כל חבילה יושבת בענף משלה, והאתר החי לא משתנה.

1. פתח את חבילה 1: [בקשה 4](https://github.com/yasobe/Abeve/pull/4). קרא את `docs/learn/01.md` שלה.
2. לחץ **Merge pull request** ואז **Confirm merge**. בחר **Create a merge commit** ולא Squash, כי החבילות בנויות זו על זו.
3. **חובה:** לחץ **Delete branch** מיד אחרי המיזוג. רק אז GitHub מעביר את הבקשה הבאה לענף הראשי.
4. פתח את הבקשה של החבילה הבאה. מתחת לכותרת צריך להופיע `into claude/tick-futures-app`. **אם מופיע שם ענף אחר, אל תמזג.** לחץ **Edit** ליד הכותרת ובחר את `claude/tick-futures-app`.
5. חזור על זה לפי הסדר: [בקשה 5](https://github.com/yasobe/Abeve/pull/5), [בקשה 6](https://github.com/yasobe/Abeve/pull/6), [בקשה 7](https://github.com/yasobe/Abeve/pull/7), [בקשה 9](https://github.com/yasobe/Abeve/pull/9), [בקשה 10](https://github.com/yasobe/Abeve/pull/10), [בקשה 11](https://github.com/yasobe/Abeve/pull/11), [בקשה 12](https://github.com/yasobe/Abeve/pull/12), [בקשה 14](https://github.com/yasobe/Abeve/pull/14), [בקשה 15](https://github.com/yasobe/Abeve/pull/15).
6. מבקשה 7 והלאה, ודא ש-**CI passed** ירוק. בבקשות הקודמות אין בדיקות ב-GitHub, כי הן נוספו רק בחבילה 4.

בקשות 1, 2 ו-3 שייכות לפרויקטים אחרים. אל תמזג אותן כחלק מהמשימה הזאת.

**חשוב:** בריפו חיה גם אפליקציית Tick, והאתר שלה מוגש מהתיקייה `docs/`. החבילות לא משנות את הקבצים שלה. קובצי ה-Markdown החדשים יהיו נגישים גם דרך כתובת האתר, ואין בהם מידע פרטי.

### 19. להעלות גרסת ניסיון עם נתוני דוגמה

**למה רק אתה:** החשבונות ב-Vercel וב-GitHub שלך, ורק אתה מאשר גישה אליהם.
**מצב:** החשבונות מחוברים, ויש שני פרויקטים ב-Vercel: `foundation-demo-web` ו-`foundation-demo-app`.

- הפרויקטים מחוברים ל**עותק** (Fork) של הריפו בחשבון שלך, כי Vercel מחבר ריפו אישי רק לבעלים שלו. העבודה עצמה נשארת בריפו המקורי.
- העותק לא מתעדכן לבד. כדי להעלות גרסה חדשה, הענף `claude/trial-preview` צריך להגיע גם אליו, ו-Claude יבקש ממך אישור.
- רק הענף הזה נבנה. ההדגמה לא יכולה לעלות לייצור: הבנייה שלה נעצרת שם.
- **אל תעביר את הריפו המקורי לחשבון אחר.** הכתובות של Tick, ‏Shaar ו-Tzalul יפסיקו לעבוד, ו-GitHub לא מפנה לכתובת החדשה ([מקור](https://docs.github.com/en/repositories/creating-and-managing-repositories/transferring-a-repository)).

### 20. לחבר לגרסת הניסיון כניסה ונתונים אמיתיים

**למה רק אתה:** פתיחת פרויקט, סיסמה ואישור להריץ שינויים במסד.
**בינתיים:** גרסת ההדגמה ממשימה 19.
**מתי:** רק אחרי שמשימה 19 עובדת. זה חינם, ואפשר לעשות הכול מהאייפון. המסלול הזה מחליף את משימות 3 ו-12 בלי טרמינל.

1. ב-[supabase.com/dashboard](https://supabase.com/dashboard) בחר את הארגון `abeve` ולחץ **New project**. תן שם שמסתיים ב-`-staging`, בחר אזור קרוב, ושמור את הסיסמה באפליקציית הסיסמאות של האייפון. אל תיגע בפרויקט הקיים.
2. כתוב ל-Claude "הפרויקט מוכן, אפשר להכין את החיבור". הוא מכין ענף נפרד לניסוי, ולא מריץ דבר במסד.
3. בפרויקט החדש פתח **Project Settings**, ואז **Integrations**. תחת **GitHub Integration** לחץ **Authorize GitHub**, ואז **Authorize Supabase**.
4. בחר את הריפו `Abeve`. ב-**Working directory** כתוב נקודה אחת: `.`
5. הפעל **Deploy to production**, ובשם הענף כתוב את הענף ש-Claude נתן לך. **לא** `claude/tick-futures-app`. השאר את **Automatic branching** כבוי, כי הוא בתשלום. לחץ **Enable integration**.
   המילה production כאן היא רק השם ש-Supabase נותן למסד הראשי של הפרויקט. זה עדיין פרויקט הניסוי.
6. Claude דוחף את הענף, ו-Supabase מריץ את הקבצים מ-`supabase/migrations`. משתמשי הדוגמה לא נטענים.
7. עשה את משימה 13 (הגדרות הכניסה). בלעדיה לא יגיע קוד במייל.
8. ב-Vercel, בפרויקט ניסוי **נפרד** ש-Claude יוצר, פתח **Settings** ואז **Environment Variables**, והוסף ל-**Preview** בלבד את הערכים מ-[environments.md](environments.md). ב-Supabase הם מופיעים תחת **Connect**. המפתח מתחיל ב-`sb_publishable_`. **אף פעם לא** `sb_secret_`.
9. כתוב ל-Claude "הערכים הוזנו". הוא בונה, פותח ובודק כניסה.

שרת המייל המובנה של Supabase שולח רק לחברי הארגון שלך, ומעט מיילים בשעה. לניסוי שלך זה מספיק. לאנשים אחרים צריך את משימה 7.

מקור, נבדק ב-2026-12-26: [חיבור GitHub של Supabase](https://supabase.com/docs/guides/deployment/branching/github-integration), [זמין בכל התוכניות](https://supabase.com/docs/guides/deployment), [שרת המייל המובנה](https://supabase.com/docs/guides/auth/auth-smtp).

## מיד אחרי המיזוג

### 10. להפעיל הגנה על הענף הראשי

**למה רק אתה:** רק בעל הריפו רואה את ההגדרה הזאת.
**בינתיים:** חסימה מקומית. git מסרב לדחוף לענף הראשי, אבל רק במחשב שבו הורץ `pnpm install`, ורק בענפים שכבר יש בהם את החבילות האלה.
**עלות:** חינם, כי הריפו ציבורי. אם תהפוך אותו לפרטי, תצטרך תוכנית בתשלום: GitHub Team עולה 4 דולר למשתמש לחודש ([מחירים](https://github.com/pricing), [התנאים](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets), נבדק ב-2026-12-25).

1. פתח את [הגדרות החוקים](https://github.com/yasobe/Abeve/settings/rules) ולחץ **New ruleset**, ואז **New branch ruleset**.
2. ב-**Ruleset Name** כתוב `main`. ב-**Enforcement status** בחר **Active**.
3. ב-**Target branches** לחץ **Add target** ובחר **Include default branch**.
4. סמן **Restrict deletions** ו-**Block force pushes**.
5. סמן **Require a pull request before merging**. השאר **Required approvals** על 0, כי אי אפשר לאשר בקשה של עצמך.
6. סמן **Require status checks to pass**, לחץ **Add checks** והוסף `CI passed`.
7. סמן **Require code scanning results** ובחר **CodeQL**. הממצאים שלו מופיעים בנפרד, ולא בתוך `CI passed`.
8. לחץ **Create**.

**שים לב, זה משפיע על Tick:** פעם בחודש רובוט מעדכן את רשימת המניות ודוחף ישירות לענף הראשי. אחרי ההפעלה הדחיפה הזאת תיחסם, והרשימה תפסיק להתעדכן. לפני ההפעלה, בקש מ-Claude: "שנה את עדכון רשימת המניות כך שיפתח בקשת מיזוג". לא שיניתי את זה, כי זה קובץ של Tick.

### 11. להפעיל התראות על פרצות

**למה רק אתה:** הגדרה של בעל הריפו.
**בינתיים:** הסריקה רצה על כל בקשת מיזוג ופעם בשבוע.
**עלות:** חינם.

1. פתח את [הגדרות האבטחה](https://github.com/yasobe/Abeve/settings/security_analysis).
2. לחץ **Enable** ליד **Dependency graph**. בלעדיו ההתראות לא עובדות.
3. לחץ **Enable** ליד **Dependabot alerts** וליד **Dependabot security updates**.
4. ודא ש-**Secret Protection** ו-**Push protection** פעילים.

## לפני שיש משתמשים אמיתיים

המחירים והמגבלות כאן נבדקו ב-2026-12-25. הקישור ליד כל מחיר מוביל למסמך ההחלטה, ושם המקור הרשמי.

### 2. להחליט מה המוצר

**למה רק אתה:** התשתית לא מנחשת מוצר.
**בינתיים:** ישות ניטרלית בשם `Item`.

כתוב ב-`docs/PLAN.md` שלושה דברים: למי זה, איזו בעיה זה פותר, ומה המסך הראשון.

### 3. לפתוח פרויקט Supabase נפרד

**למה רק אתה:** פתיחת חשבון ופרויקט.
**בינתיים:** נתונים זמניים בזיכרון, מסומנים על המסך.

1. היכנס ל-[supabase.com/dashboard](https://supabase.com/dashboard) ולחץ **New project**.
2. תן שם שמסתיים ב-`-staging`. **אל תשתמש בפרויקט של Tick.**
3. בחר אזור קרוב למשתמשים, ושמור את סיסמת המסד במנהל סיסמאות.
4. בתוכנית החינמית מותרים שני פרויקטים פעילים בסך הכול ([מקור](decisions/03-backend.md)). אם כבר יש שניים, צריך להשהות אחד או לשלם.
5. לייצור פותחים פרויקט נוסף, רצוי בתוכנית Pro (25 דולר לחודש, [מקור](decisions/03-backend.md)), כי רק בה יש גיבוי אוטומטי.

### 12. להריץ את המיגרציות על פרויקט הניסוי

**למה רק אתה:** צריך את סיסמת המסד, ו-Claude לא נוגע בסודות.
**בינתיים:** המיגרציות רצות על Supabase מקומי מלא, במחשב וב-GitHub.
**מתי:** אחרי משימה 3.

1. פתח טרמינל בתיקיית הפרויקט והרץ `pnpm --filter @repo/db exec supabase login`. ייפתח דפדפן, אשר בו.
2. הרץ `pnpm --filter @repo/db exec supabase link` ובחר את הפרויקט שמסתיים ב-`-staging`.
3. הרץ `pnpm --filter @repo/db exec supabase db push --remote --dry-run`. מוצגת רשימת הקבצים, ושום דבר לא משתנה.
4. אם הרשימה נכונה, **אל תשמיט את `--remote`:** בלעדיו הפקודה פועלת על המסד שבמחשב. הרץ את אותה פקודה בלי `--dry-run`, והזן את הסיסמה.
5. **אל תוסיף** `--include-seed`. זה טוען משתמשים לדוגמה.
   אם כבר יש במסד נתונים שחשובים לך: לפני שלב 4 הרץ `pnpm --filter @repo/db exec supabase db dump --remote --data-only -f ~/backup.sql`. הקובץ סודי, ולכן הוא מחוץ לתיקיית הפרויקט. גיבוי מלא: [backup.md](backup.md). בייצור ודא קודם ב-**Database**, ואז **Backups**, שיש גיבוי מהיום. חזרה אחורה היא שחזור של הגיבוי הזה.
6. אמור ל-Claude אילו קבצים רצו, והוא ינעל אותם לשינויים.

### 13. להגדיר את הכניסה בפרויקט Supabase

**למה רק אתה:** ההגדרות יושבות בחשבון שלך.
**בינתיים:** אותן הגדרות פעילות ב-Supabase המקומי, מהקובץ `supabase/config.jsonc`.
**מתי:** אחרי משימה 12, בכל פרויקט (ניסוי וייצור).

1. **Authentication**, ואז **Sign In / Providers**, ואז **Email**: ודא ש-**Confirm email** פעיל. ב-**Email OTP expiration** כתוב `600`, ובאורך הקוד `8`.
2. **Authentication**, ואז **Emails**, ואז **Templates**: פתח את **Confirm sign up**, והדבק את התוכן של `supabase/templates/sign-in-code.html`. לנושא העתק את השורה `subject` מ-`supabase/config.jsonc`, כדי שיהיה בשפה של המשתמש. עשה אותו דבר ב-**Magic link or OTP**. שתי התבניות חייבות להיות זהות, כדי שהמייל לא יגלה אם יש כבר חשבון.
3. **Authentication**, ואז **Rate Limits**: ודא שאימות קודים מוגבל ל-30 בחמש דקות.
4. **Authentication**, ואז **URL Configuration**: ב-**Site URL** כתוב את כתובת האתר.
5. **Authentication**, ואז **Multi-Factor**: ודא שאפליקציית אימות (TOTP) פעילה.
6. שלח קוד לעצמך מהאפליקציה. אם הגיע קישור במקום קוד, חזור לשלב 2.

שרת המייל המובנה של Supabase מיועד לניסיונות ושולח מעט מאוד מיילים בשעה ([מקור](https://supabase.com/docs/guides/auth/rate-limits)). לפני משתמשים אמיתיים צריך את משימה 7.

### 14. להפוך את עצמך למנהל

**למה רק אתה:** רק בעל המסד יכול, בכוונה.
**בינתיים:** הדשבורד פתוח במחשב המקומי בלבד, כשלא מוגדר שרת.
**מתי:** אחרי משימות 4 ו-13.

1. התקן בטלפון אפליקציית אימות, למשל Google Authenticator.
2. פתח את האתר שלך בכתובת `/sign-in` והיכנס עם המייל.
3. במסך **אימות דו-שלבי** לחץ **הוספת אימות דו-שלבי**, סרוק את הקוד והקלד את המספר.
4. ב-Supabase פתח **SQL Editor** והרץ, עם המייל שלך: `select private.grant_admin('name@example.com');`
5. פתח `/dashboard`.

החלפת טלפון או אפליקציית אימות מבטלת את הזכויות. חזור על שלבים 2 עד 4. להסרת מנהל: `select private.revoke_admin('name@example.com');`. חשבון של מנהל אי אפשר למחוק לפני ההסרה הזאת.

### 15. להפעיל כניסה עם Google או Apple (לא חובה)

**למה רק אתה:** חשבונות, ובמקרה של Apple גם תשלום (משימה 6).
**בינתיים:** הכפתורים לא מוצגים, והשרת מסרב. הכניסה במייל עובדת בלעדיהם.

1. ב-Supabase פתח **Authentication**, ואז **Sign In / Providers**, ובחר **Google**. העתק את הכתובת שמופיעה תחת **Callback URL**.
2. ב-[Google Cloud Console](https://console.cloud.google.com/auth/clients) צור **OAuth client** מסוג **Web application**, והדבק את הכתובת תחת **Authorized redirect URIs**.
3. העתק את המזהה והסוד **ישירות** למסך של Supabase, והפעל את הספק. לא בצ'אט ולא בריפו.
4. ב-**URL Configuration** הוסף ל-**Redirect URLs** את כתובת האפליקציה. Claude ייתן לך אותה אחרי שיהיה שם למוצר.
5. ב-**SQL Editor** הרץ: `update public.feature_flags set enabled = true where key = 'sign_in_google';`
6. ל-Apple אותו סדר, עם המתג `sign_in_apple`. צריך חשבון מפתחים בתשלום.

### 4. לפתוח חשבון Vercel ולחבר את הריפו

**למה רק אתה:** פתיחת חשבון וחיבור GitHub.
**בינתיים:** האתר רץ מקומית.

1. היכנס ל-[vercel.com](https://vercel.com) עם GitHub.
2. לחץ **Add New** ואז **Project**, ובחר את הריפו.
3. ב-**Root Directory** בחר `apps/web`.
4. לפני **Deploy**, הזן את שלושת הערכים של כל סביבה לפי [environments.md](environments.md). בלעדיהם הבנייה נעצרת בכוונה. **שים לב:** ייתכן שהפריסה הראשונה בפרויקט חדש תיחשב לייצור, ותקבל כתובת ציבורית.
5. אם המוצר מסחרי, צריך תוכנית Pro (20 דולר לחודש, [מקור](decisions/02-web.md)).

מיזוג לא יפרסם את האתר לבד. איך מפרסמים: [environments.md](environments.md).

### 16. להפעיל את שירותי הרקע

**למה רק אתה:** צריך מפתחות סודיים, ו-Claude לא נוגע בסודות.
**בינתיים:** השירותים כבויים בענן. במחשב הם נבדקים עם תיבת מייל מקומית במקום ספקים.
**מתי:** אחרי משימות 4 ו-13. בכל סביבה בנפרד, עם סודות אחרים.

1. צור סוד לתזמון: בטרמינל הרץ `openssl rand -hex 32`. שמור אותו במנהל הסיסמאות.
2. ב-Supabase פתח **Project Settings**, ואז **API Keys**, והעתק מפתח שמתחיל ב-`sb_secret_`.
3. ב-Vercel פתח **Settings**, ואז **Environment Variables**. הוסף `SUPABASE_SECRET_KEY` ו-`CRON_SECRET`, סמן אותם **Sensitive**, ופרוס מחדש.
4. ב-Supabase פתח **Integrations** והפעל את **Cron**. ב-**Database**, ואז **Extensions**, הפעל את `pg_net`.
5. ב-**SQL Editor** הרץ, עם הכתובת והסוד שלך:

   ```sql
   select vault.create_secret('https://YOUR-SITE', 'site_url');
   select vault.create_secret('YOUR-CRON-SECRET', 'cron_secret');
   select cron.schedule('run-jobs', '* * * * *', $$
     select net.http_post(
       url := (select decrypted_secret from vault.decrypted_secrets where name = 'site_url') || '/api/jobs/run',
       headers := jsonb_build_object('authorization',
         'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
       timeout_milliseconds := 60000
     );
   $$);
   ```

6. אחרי כמה דקות הרץ `select kind, status, last_error from private.jobs order by created_at desc limit 20;`. השורה `jobs.cleanup` צריכה להיות `done`. שורה עם `dead` היא משימה שנעצרה, והסיבה לידה.

בסביבת ניסוי, Vercel עשוי לדרוש כניסה בכתובות זמניות, ואז התזמון ייחסם. אם שום משימה לא רצה, אמור ל-Claude ותקבל הסבר איך לאפשר רק את הכתובת הזאת.

אל תשמור את השאילתה משלב 5 עם הסוד בתוכה. המקור לשיטה: [תיעוד Supabase](https://supabase.com/docs/guides/functions/schedule-functions).

### 17. לחבר מיילים, התראות ואירועים חיצוניים

**למה רק אתה:** חשבונות ומפתחות.
**בינתיים:** מיילים והתראות מופיעים בתיבה מקומית ולא יוצאים מהמחשב.
**מתי:** אחרי משימה 16. כל חלק עומד בפני עצמו.

- **מיילים** (אחרי משימה 7): ב-Vercel הוסף `EMAIL_PROVIDER` עם הערך `resend`, ‏`RESEND_API_KEY`, ו-`EMAIL_FROM` עם כתובת בדומיין שאימתת.
- **התראות** (אחרי משימה 5): הרץ `pnpm --filter @repo/mobile exec eas init`, כדי לחבר את האפליקציה לחשבון Expo. ב-Vercel הוסף `PUSH_PROVIDER` עם הערך `expo`. באייפון צריך גם חשבון מפתחים של Apple (משימה 6). באנדרואיד צריך פרויקט Firebase, ו-Claude ידריך אותך כשתגיע לזה. אחרי ההתראה הראשונה חכה חצי שעה והרץ את השאילתה ממשימה 16. שורה `push.receipts` עם `dead` אומרת בדרך כלל שהמפתחות של Apple או Google לא נכונים. הסיבה המדויקת כתובה לידה.
- **אירועים חיצוניים:** כשתבחר שירות ששולח אירועים, אמור ל-Claude את שמו. הוא יוסיף אותו לקוד, ואתה תזין את הסוד ב-Vercel.

### 5. לפתוח חשבון Expo

**למה רק אתה:** פתיחת חשבון.
**בינתיים:** האפליקציה רצה בדפדפן ודרך Expo Go.

1. הירשם ב-[expo.dev/signup](https://expo.dev/signup).
2. בטלפון, התקן את **Expo Go** מהחנות.

### 18. לבדוק את האפליקציה בטלפון אמיתי

**למה רק אתה:** צריך טלפון ביד. קורא מסך, מקלדת והחלפת כיוון לא נבדקים בדפדפן.
**בינתיים:** בדיקות אוטומטיות בדפדפן, ובדיקות של הרכיבים בלי מכשיר.
**מתי:** אחרי משימה 5. צריך מחשב וטלפון באותה רשת אלחוטית.

1. במחשב, הרץ `pnpm install` ואז `pnpm --filter @repo/mobile dev`. מופיע קוד לסריקה.
2. סרוק אותו: באייפון עם המצלמה, באנדרואיד מתוך **Expo Go**.
3. אם Expo Go כותב שהגרסה לא נתמכת, עצור ואמור ל-Claude. תצטרך קובץ התקנה (משימה 6).
4. עבור על [רשימת הבדיקה](accessibility-checklist.md), שורה אחרי שורה.
5. כתוב ל-Claude מה לא עבד, ובאיזה טלפון.

### 6. להחליט על חנויות האפליקציות

**למה רק אתה:** תשלום.
**בינתיים:** Expo Go, דפדפן, או קובץ APK באנדרואיד.

**עכשיו אין מה לעשות.** חוזרים לכאן כשיש גרסה שרוצים לפרסם. הרשימה המלאה, שלב אחרי שלב: [store-checklist.md](store-checklist.md). המחירים: [מסמך 06](decisions/06-build.md).

**Google Play, ‏25 דולר פעם אחת:**

1. היכנס ל-[play.google.com/console](https://play.google.com/console/signup) ובחר חשבון אישי או ארגוני.
2. שלם, ואמת את הזהות שלך.
3. בחשבון אישי חדש: אסוף 12 בודקים ל-14 יום רצופים לפני הפרסום.

**Apple, ‏99 דולר לשנה, רק בשביל TestFlight ו-App Store:**

1. הפעל אימות דו-שלבי בחשבון Apple שלך.
2. היכנס ל-[developer.apple.com/programs/enroll](https://developer.apple.com/programs/enroll/) ולחץ **Start Your Enrollment**.
3. בטל את החידוש האוטומטי אם אתה רוצה שנה אחת בלבד.

### 7. לקנות דומיין ולפתוח חשבון Resend

**למה רק אתה:** תשלום וחשבון.
**בינתיים:** מיילים מקומיים נתפסים ב-Mailpit ולא נשלחים.

1. קנה דומיין אצל כל רשם.
2. הירשם ב-[resend.com](https://resend.com), לחץ **Domains** ואז **Add Domain**, והעתק את הרשומות לרשם הדומיין.
3. צור מפתח API והזן אותו **ישירות** ב-Supabase, תחת **Authentication**, ‏**SMTP Settings**.

### 8. לפתוח חשבונות Sentry ו-PostHog, ולהפעיל אותם

**למה רק אתה:** חשבונות, ותנאי שימוש שאתה מאשר.
**בינתיים:** הקוד מוכן ומכובה. במחשב המקומי הדיווח נרשם עם המילים `LOCAL SUBSTITUTE`, ושום דבר לא נשלח.
**מתי:** אחרי משימות 4, 5 ו-14. כל שירות עומד בפני עצמו.

**Sentry, לתקלות:**

1. ב-[sentry.io](https://sentry.io) הירשם ובחר אזור אחסון **European Union**. אי אפשר לשנות אחר כך ([מקור](https://docs.sentry.io/organization/data-storage-location/)).
2. צור שני פרויקטים: אחד React Native ואחד Next.js. אין צורך להתקין שום דבר ממה שהאתר מציע.
3. בכל פרויקט, בהגדרות **Security & Privacy**, הפעל **Prevent Storing of IP Addresses** [חיפוש].
4. בכל פרויקט, תחת **Client Keys (DSN)**, העתק את ה-DSN. הוא לא סוד: הוא רק מאפשר לשלוח.
5. את זה של Next.js הזן ב-Vercel בשם `NEXT_PUBLIC_SENTRY_DSN`. את זה של React Native הזן ב-EAS בשם `EXPO_PUBLIC_SENTRY_DSN`.

**PostHog, למדידת שימוש:**

1. ב-[posthog.com](https://posthog.com) בחר **EU** בהרשמה. אי אפשר לשנות אחר כך.
2. בהגדרות הפרויקט, תחת **IP data capture configuration**, ודא שכתובות הרשת נזרקות.
3. העתק את **Project API key**. הוא מתחיל ב-`phc_`. מפתח שמתחיל ב-`phx_` הוא סודי, והקוד מסרב לקבל אותו.
4. הזן אותו ב-EAS בשם `EXPO_PUBLIC_POSTHOG_KEY`.

**הפעלה:**

1. פרוס מחדש את אתר הניסוי, ובנה גרסת ניסוי של האפליקציה.
2. בדשבורד, ב**מתגים והגדרות**, הפעל את `send_problems_to_sentry` או את `send_usage_to_posthog`.
3. ודא שהגיע דיווח, ושאין בו פרט אישי. אם יש, כבה את המתג וכתוב ל-Claude.
4. לפני משתמשים אמיתיים, הוסף את שני השירותים למדיניות הפרטיות.

כיבוי המתג עוצר את השליחה. באפליקציה פתוחה זה קורה בתוך כדקה, ובאתר פתוח בטעינה הבאה של העמוד.

### 19. להשלים את המסמכים המשפטיים, עם עורך דין

**למה רק אתה:** התחייבות משפטית בשמך. Claude כתב טיוטה לפי מה שהמערכת באמת שומרת, והוא לא עורך דין.
**בינתיים:** שלושת העמודים מוצגים עם הסימון "טיוטה, דורש עורך דין", ומנועי חיפוש מתבקשים לא להציג אותם.
**עלות:** לפי הצעת מחיר של עורך הדין.
**מתי:** אחרי משימה 2, ולפני שליחה לחנות.

1. הרץ `pnpm dev` ופתח `/privacy`, ‏`/terms` ו-`/delete-account` באתר.
2. שלח לעורך הדין את שלושת הטקסטים ואת [store-privacy.md](store-privacy.md).
3. שאל אותו: מה הגיל המינימלי, איזה דין חל, כמה זמן יש לטפל בבקשת מחיקה, כמה זמן מותר לשמור גיבוי, והאם צריך לרשום את המאגר.
4. אסוף את כל מה שכתוב בסוגריים מרובעים: שם בעל השירות, מייל לפניות, שמות הספקים והמיקום שלהם.
5. שלח ל-Claude את הנוסח הסופי. הוא יעדכן את שתי השפות ויסיר את הסימון. **הריפו ציבורי:** השם והמייל שתיתן יהיו גלויים לכולם, ולכן השתמש במייל ייעודי.

### 20. להכין את יום התקלה

**למה רק אתה:** אנשי קשר, והחלטה מי מדווח.
**בינתיים:** הנוהל כתוב ב-[incident.md](incident.md).
**עלות:** חינם.

1. קרא את הנוהל פעם אחת, לפני שיש תקלה.
2. שאל את עורך הדין: מתי חייבים לדווח על דליפה, למי, ותוך כמה זמן.
3. שמור במנהל הסיסמאות: הטלפון שלו, והקישורים ל-Vercel, ל-Supabase ולחנויות. לא בריפו.
4. אחרי משימה 4, לחץ פעם אחת על **Instant Rollback** באתר הניסוי, כדי לדעת איפה הוא.

### 21. לעצור רובוטים בכניסה

**למה רק אתה:** צריך חשבון אצל ספק של CAPTCHA, וסוד שמזינים ב-Supabase.
**בינתיים:** מגבלת ניסיונות של השרת לכל כתובת רשת.
**מתי:** לפני שמפרסמים את הכתובת לציבור.

1. אמור ל-Claude: "הוסף CAPTCHA למסכי הכניסה". צריך שינוי בקוד לפני שמפעילים, אחרת אף אחד לא ייכנס.
2. אחרי המיזוג, הפעל ב-Supabase תחת **Authentication**, ואז **Attack Protection** ([מקור](https://supabase.com/docs/guides/auth/auth-captcha) [חיפוש]).

### 22. להעתיק גיבוי של הקבצים

**למה רק אתה:** צריך גישה לפרויקט, והקבצים אישיים.
**בינתיים:** אין משתמשים, ואין מה לאבד. התרגיל המקומי עובר: `pnpm check:restore`.
**מתי:** מהיום שיש משתמשים אמיתיים, פעם בשבוע. Supabase לא מגבה קבצים.

1. עשה פעם אחת את חלק ב' ב-[backup.md](backup.md) על פרויקט הניסוי, כולל השחזור.
2. קבע תזכורת ביומן שלך.

## מומלץ

### 9. לאשר לסביבה של Claude גישה לעוד אתרי תיעוד

**למה רק אתה:** הגדרת רשת של הסביבה.
**בינתיים:** רוב האתרים כבר פתוחים, ורוב הנתונים אומתו בדף הרשמי. מה שנשאר מסומן [חיפוש].

בהגדרות הסביבה ב-Claude, ב-Network access, הוסף: `support.google.com`, `play.google.com`, `web.dev`, `postmarkapp.com`, `aws.amazon.com`, `maestro.dev`.
