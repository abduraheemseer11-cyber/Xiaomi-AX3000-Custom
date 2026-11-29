# AlMakhdhi SoftWare — Firmware مخصص لـ Xiaomi AX3000 (CR8806/CR8808)

OpenWrt 24.10.x (mediatek/filogic) مبني بـ **ImageBuilder الرسمي** عبر GitHub Actions،
مع واجهة LuCI بهوية **AlMakhdhi SoftWare** (شريط علوي بنفسجي، قائمة جانبية، Dashboard حقيقية، Quick Setup فعلي، RTL/LTR).

> **تنبيه قبل الفلاش:** اسم الـ profile في `build.env` (`xiaomi_mi-router-cr880x`) **تخمين لم أتحقق منه**.
> الـ workflow يطبع كل profiles الخاصة بـ Xiaomi في ImageBuilder ويفشل إن لم يوجد الاسم. صحّح `PROFILE`
> من صفحة الجهاز في openwrt.org/toh قبل أي فلاش، فصورة لطراز خاطئ قد تعطّل الجهاز.

## كيف نُفِّذت الواجهة (ولماذا)

ImageBuilder لا يبني حزماً من المصدر، لذلك لا يمكن إضافة حزمة Theme جديدة. الحل المعتمد:

1. **`scripts/prepare-theme.sh`** ينزّل حزمة `luci-theme-bootstrap` الحقيقية لنفس الإصدار والـ target، ويتحقق أن قوالبها
   (`header.ut`, `sysauth.ut`) ما زالت بالبنية المتوقعة (`cascade.css`, `#maincontent`, `menu-bootstrap`)، وإلا **يفشل البناء** بدل أن يخرج Firmware معطوب.
2. يضيف `theme/skin.css` في نهاية `cascade.css` الأصلي (فتتلوّن صفحة الدخول وكل الصفحات، ويبقى تنسيق نماذج LuCI الأصلي سليماً).
3. يستبدل وحدة القائمة `menu-bootstrap.js` بوحدة `theme/menu-bootstrap.js` التي تبني الشريط العلوي والقائمة الجانبية
   **من شجرة قوائم LuCI الحية** (`ui.menu.load()`)، فلا تُحذف أي صفحة أصلية، وتظهر تلقائياً صفحات أي حزمة تُثبَّت لاحقاً. تبويبات الصفحات الفرعية (مثل System ▸ Administration) تُرسم أيضاً.
4. صفحتان جديدتان كـ LuCI JS views رسمية: `admin/almakhdhi/dashboard` و`admin/almakhdhi/quicksetup` (ملفات `menu.d` و`rpcd/acl.d`).
   ترتيب القائمة يجعل Dashboard أول صفحة بعد تسجيل الدخول.

## الإعدادات الافتراضية (uci-defaults، تعمل مرة واحدة عند أول إقلاع)

| الملف | المحتوى |
|---|---|
| `90-almakhdhi-system` | Hostname `AbduRaheem`، LAN `192.168.1.20/255.255.255.0`، DHCPv4 وDHCPv6 وRA وNDP معطّلة |
| `91-almakhdhi-wireless` | 2.4GHz: `AbduRaheem_2G` مفتوحة، قناة 6، HE20 — 5GHz: `ABDURAHEEM_5G` مفتوحة، قناة 36، HE40 — txpower 40 (يعيد المحاولة حتى 5 إقلاعات إذا لم تُكتشف الراديوهات) |
| `92-almakhdhi-ports` | uhttpd على 80 و443 فقط، جدار LAN بسياسة REJECT مع قبول 80/443 وICMP فقط |

- **SSH معطّل في الصورة** (`DISABLED_SERVICES=dropbear` في `build.env`)، فلا منفذ غير 80/443. للاسترجاع عند المشاكل: وضع Failsafe، أو فعّل Dropbear من System ▸ Startup، أو اجعل المتغير فارغاً وأعد البناء. احذف `92-almakhdhi-ports` للإبقاء على سياسة الجدار الأصلية.
- `txpower=40` يُكتب كما طُلب، لكن المشغّل يحدّه حسب قدرة العتاد وقواعد المنطقة (country)؛ لم أضبط country لأنك لم تحدده. الشبكتان **مفتوحة بلا كلمة مرور** حسب طلبك.

## Quick Setup

أربع خطوات: Welcome ▸ LAN ▸ Wi-Fi ▸ Review/Apply. القيم الابتدائية تُقرأ من إعدادات الجهاز الحالية. التحقق قبل التطبيق:
IPv4 وقناع صالح، عنوان ليس شبكة/بث/loopback، البوابة داخل نفس الشبكة، SSID بين 1 و32 **بايت**، كلمة مرور 8–63 حرفاً أو 64 hex، قناة وعرض ضمن القائم المسموح.
يُطبَّق عبر UCI الرسمي (`uci.set` ▸ `uci.save` ▸ `ubus uci commit` ▸ `reload_config`). عند تغيير IP يظهر تحذير في المراجعة ونافذة تأكيد، ثم تحويل تلقائي إلى العنوان الجديد.

## اللغة

`luci-i18n-base-ar` (+ `firewall` و`opkg` إن توفّرتا). نصوص Dashboard وQuick Setup والشريط لها قاموس عربي/إنجليزي خاص (`resources/almakhdhi/i18n.js`).
زر اللغة في الشريط العلوي يكتب `luci.main.lang`. الاتجاه RTL يُفرض بـ `html:lang(ar){direction:rtl}` وخصائص CSS المنطقية.

## البناء

**GitHub Actions:** ارفع المحتوى كما هو إلى مستودع جديد (فرع `main`) ▸ تبويب Actions ▸ *Build AlMakhdhi firmware* ▸ Run workflow.
الخطوات: اختبارات ▸ تنزيل ImageBuilder والتحقق من sha256 ▸ بناء overlay ▸ فحص الـ profile ▸ حل الحزم ▸ `make image` ▸ رفع الناتج كـ Artifact.
**محلياً:** `sh scripts/build.sh` (يحتاج حزم ImageBuilder: make, gawk, zstd, python3…).

`build.env`: `OPENWRT_VERSION` (فارغ = أحدث 24.10.x)، `PROFILE`، `DISABLED_SERVICES`.
الحزم: `packages.txt` (إلزامية) و`packages-optional.txt` (تُتخطى بتحذير إن لم توجد). لا حزم جديدة ثقيلة؛ لا Node.js.

## الاختبارات

`sh tests/run_tests.sh` — تشغَّل أيضاً في الـ workflow قبل البناء:
صيغة JS/CSS/JSON/shell، 163 تأكيداً لمنطق التحقق وتطابق مفاتيح الترجمة، تغطية ACL لكل نداء ubus/ملف، وجود ملفات الـ views، تطابق الشعار مع الأصل (SHA-256)،
وتشغيل سكربتات `uci-defaults` الحقيقية على `uci` وهمي للتحقق من القيم النهائية (IP، SSID، القنوات، المنافذ).
**هذه الاختبارات لا تغني عن تجربة على جهاز حقيقي**، ولم تُجرَ أي تجربة كهذه.

## الشعار

`branding/logo-original.png` هو الملف المرفوع دون تعديل، ويُنشر كما هو في `/luci-static/almakhdhi/logo-original.png` (شاشة الترحيب).
نسختا 160px (الشريط العلوي وصفحة الدخول) و64px (favicon) مصغّرتان منه آلياً.
