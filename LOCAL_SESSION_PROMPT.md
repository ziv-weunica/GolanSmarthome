אני ממשיך עבודה מסשן קודם בענן. רקע:

הפרויקט: Golan Smart Home, אפליקציית טאבלט ב־React + Vite (עברית, RTL) בתיקייה app/, ששולטת בבית דרך Home Assistant.
- Repo: https://github.com/ziv-weunica/GolanSmarthome
- האתר: https://ziv-weunica.github.io/GolanSmarthome/ (מתפרסם אוטומטית ב־push ל־main, דרך .github/workflows/pages.yml)
- העבודה האחרונה (מצב קיוסק לטאבלט, בניית APK לאנדרואיד, רדיו, אפליקציית Mac ב־Electron בתיקייה app/native/mac, וטאב Spotify) נמצאת בענף claude/gallant-galileo-uzmgv5, ב־PR #3 ל־main, שעדיין פתוח: https://github.com/ziv-weunica/GolanSmarthome/pull/3
- ה־APK נבנה רק ב־GitHub Actions (.github/workflows/android.yml) עם Capacitor 7, שמותקן רק ב־CI. לא לשנות את package.json ולא להתקין כלי אנדרואיד על המק. מורידים את ה־APK מה־Artifacts של הריצה (golan-smart-home-apk).
- המצלמות באפליקציה מגיעות מ־Home Assistant (camera.*), ומגדירים אותן ב־Settings ← ניהול התקנים.

המשימה הראשונה, וזו הסיבה שאני בסשן מקומי: חיברתי לרשת הביתית מצלמת אבטחה חדשה.
1. תמצא אותה ברשת המקומית: רשימת המכשירים (arp -a או dns-sd), ותזהה לפי יצרן או כתובת MAC.
2. תבדוק אילו פורטים פתוחים בה (80, 443, 554, 8000, 8080, 8554) ואם יש בה RTSP או ONVIF.
3. אם יש ממשק ווב או RTSP, תבדוק אם אפשר להתחבר. אם צריך שם משתמש וסיסמה, תשאל אותי, ואל תכתוב אותם בקבצים ב־repo.
4. תסכם: IP, יצרן או דגם אם אפשר לזהות, פורטים, כתובת ה־RTSP (בלי סיסמה), ואיך לחבר אותה ל־Home Assistant (אינטגרציית ONVIF, או Generic Camera עם RTSP).

אחרי זה נמשיך לבנות את האפליקציה. לפני שמשנים קוד:
- תבדוק אם git ו־node מותקנים (git --version, node -v). אם לא, תגיד לי מה להתקין ואל תתקין בלי אישור.
- תעשה clone ל־repo, תעבור לענף claude/gallant-galileo-uzmgv5, ותריץ בתיקייה app/: npm ci && npm run build.
- ממשיכים לעבוד על אותו ענף. לא לדחוף ישירות ל־main.

דבר איתי בעברית.
