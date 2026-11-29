'use strict';
'require baseclass';

/* Strings used by the AlMakhdhi dashboard, quick-setup and shell.
   Menu / LuCI core strings keep using LuCI's own gettext (luci-i18n-*-ar). */

var D = {
en: {
	brand: 'AlMakhdhi SoftWare', menu: 'Menu', language: 'Language', switch_lang: 'العربية',
	dashboard: 'Dashboard', quicksetup: 'Quick Setup',
	loading: 'Loading…', load_error: 'Could not read system data.',
	device: 'Device', hostname: 'Hostname', model: 'Model', firmware: 'Firmware', kernel: 'Kernel',
	cpu: 'Processor', cores: '%1 core(s)', load: 'Load average', temperature: 'Temperature', local_time: 'Local time',
	uptime: 'Uptime', ipaddr: 'IP address', internet: 'Internet', wifi: 'Wi-Fi', memory: 'Memory', storage: 'Storage',
	up: 'Up', down: 'Down', na: 'Not available', used: 'used', free: 'free', of: 'of',
	default_route: 'Default route via %1', no_default_route: 'No default route', test_conn: 'Test connection',
	testing: 'Testing…', reachable: 'Internet reachable', unreachable: 'Internet unreachable (ping failed)',
	radio: 'Radio', ssid: 'Network name', channel: 'Channel', width: 'Width', security: 'Security',
	open_net: 'Open (no password)', enabled: 'Enabled', disabled: 'Disabled', no_wifi: 'No Wi-Fi radio found.',
	interfaces: 'Interfaces', iface: 'Interface', state: 'State', address: 'Address', ram_trend: 'Memory in use (last samples)',
	load_trend: 'Load average 1 min (last samples)', wifi_status: 'Wireless', net_status: 'Network interfaces',
	days: 'd', hours: 'h', minutes: 'm',
	qs_title: 'Quick Setup', qs_sub: 'Set the router address and Wi-Fi in four steps.',
	step_welcome: 'Welcome', step_lan: 'LAN', step_wifi: 'Wi-Fi', step_review: 'Review',
	welcome_title: 'Welcome to AlMakhdhi SoftWare',
	welcome_text: 'This wizard changes the router IP address and the Wi-Fi networks. Nothing is applied until the last step.',
	start: 'Start setup', next: 'Next', back: 'Back', apply: 'Apply settings', cancel: 'Cancel', continue_: 'Continue',
	lan_ip: 'Router IP address', netmask: 'Subnet mask', gateway: 'Gateway (optional)', dns: 'DNS server (optional)',
	band_24: '2.4 GHz network', band_5: '5 GHz network', auto: 'Auto',
	sec_open: 'Open (no password)', sec_wpa2: 'WPA2-PSK', sec_wpa3: 'WPA2/WPA3 mixed',
	wifi_password: 'Wi-Fi password', password_hint: '8–63 characters', show_pw: 'Show password',
	wifi_security: 'Wi-Fi security',
	review_lan: 'Router address', review_changed: 'changed', review_same: 'unchanged',
	warn_ip_title: 'The router address will change',
	warn_ip: 'The connection will drop for a moment. Reconnect at %1 after applying.',
	warn_open: 'Open Wi-Fi: anyone nearby can join the network.',
	warn_wifi: 'Wi-Fi clients are disconnected while the radios restart.',
	confirm_title: 'Apply these settings?',
	confirm_ip: 'You will lose this connection. Open %1 afterwards.',
	confirm_plain: 'The network services restart and the page may reconnect.',
	applying: 'Applying…', applied: 'Settings applied',
	applied_ip: 'Redirecting to %1 in %2 s.', applied_plain: 'Reloading in %2 s.', go_now: 'Open now',
	err_ip: 'Enter a valid IPv4 address for the router (not a network, broadcast or loopback address).',
	err_mask: 'Choose a valid subnet mask.', err_gw: 'The gateway must be an IPv4 address inside the same subnet as the router.',
	err_dns: 'The DNS server must be a valid IPv4 address.', err_ssid: 'The %1 name must be 1–32 characters.',
	err_psk: 'The Wi-Fi password must be 8–63 printable characters or 64 hex digits.',
	err_channel: 'Choose a valid channel for %1.', err_width: 'Choose a valid channel width for %1.',
	err_apply: 'Applying failed: %1', no_radio: 'No %1 radio is configured on this device; it is skipped.'
},
ar: {
	brand: 'AlMakhdhi SoftWare', menu: 'القائمة', language: 'اللغة', switch_lang: 'English',
	dashboard: 'لوحة المعلومات', quicksetup: 'الإعداد السريع',
	loading: 'جارٍ التحميل…', load_error: 'تعذّرت قراءة بيانات النظام.',
	device: 'الجهاز', hostname: 'اسم الجهاز', model: 'الطراز', firmware: 'الفيرموير', kernel: 'النواة',
	cpu: 'المعالج', cores: '%1 نواة', load: 'متوسط الحمل', temperature: 'درجة الحرارة', local_time: 'الوقت المحلي',
	uptime: 'مدة التشغيل', ipaddr: 'عنوان IP', internet: 'الإنترنت', wifi: 'الواي فاي', memory: 'الذاكرة', storage: 'التخزين',
	up: 'متصل', down: 'غير متصل', na: 'غير متاح', used: 'مستخدم', free: 'متاح', of: 'من',
	default_route: 'المسار الافتراضي عبر %1', no_default_route: 'لا يوجد مسار افتراضي', test_conn: 'اختبار الاتصال',
	testing: 'جارٍ الاختبار…', reachable: 'الإنترنت متاح', unreachable: 'الإنترنت غير متاح (فشل ping)',
	radio: 'الراديو', ssid: 'اسم الشبكة', channel: 'القناة', width: 'العرض', security: 'الحماية',
	open_net: 'مفتوحة (بدون كلمة مرور)', enabled: 'مفعّل', disabled: 'معطّل', no_wifi: 'لم يتم العثور على راديو واي فاي.',
	interfaces: 'الواجهات', iface: 'الواجهة', state: 'الحالة', address: 'العنوان', ram_trend: 'الذاكرة المستخدمة (آخر القراءات)',
	load_trend: 'متوسط الحمل لدقيقة (آخر القراءات)', wifi_status: 'الشبكة اللاسلكية', net_status: 'واجهات الشبكة',
	days: 'يوم', hours: 'س', minutes: 'د',
	qs_title: 'الإعداد السريع', qs_sub: 'اضبط عنوان الراوتر والواي فاي في أربع خطوات.',
	step_welcome: 'الترحيب', step_lan: 'الشبكة المحلية', step_wifi: 'الواي فاي', step_review: 'المراجعة',
	welcome_title: 'مرحباً بك في AlMakhdhi SoftWare',
	welcome_text: 'يغيّر هذا المعالج عنوان IP للراوتر وشبكات الواي فاي. لا يُطبَّق أي تغيير قبل الخطوة الأخيرة.',
	start: 'بدء الإعداد', next: 'التالي', back: 'رجوع', apply: 'تطبيق الإعدادات', cancel: 'إلغاء', continue_: 'متابعة',
	lan_ip: 'عنوان IP للراوتر', netmask: 'قناع الشبكة', gateway: 'البوابة (اختياري)', dns: 'خادم DNS (اختياري)',
	band_24: 'شبكة 2.4 جيجاهرتز', band_5: 'شبكة 5 جيجاهرتز', auto: 'تلقائي',
	sec_open: 'مفتوحة (بدون كلمة مرور)', sec_wpa2: 'WPA2-PSK', sec_wpa3: 'WPA2/WPA3 مختلط',
	wifi_password: 'كلمة مرور الواي فاي', password_hint: 'من 8 إلى 63 حرفاً', show_pw: 'إظهار كلمة المرور',
	wifi_security: 'حماية الواي فاي',
	review_lan: 'عنوان الراوتر', review_changed: 'تغيّر', review_same: 'دون تغيير',
	warn_ip_title: 'سيتغير عنوان الراوتر',
	warn_ip: 'سينقطع الاتصال لحظات. أعد الاتصال على %1 بعد التطبيق.',
	warn_open: 'الواي فاي مفتوح: يستطيع أي شخص قريب الانضمام إلى الشبكة.',
	warn_wifi: 'سيتم فصل أجهزة الواي فاي أثناء إعادة تشغيل الراديو.',
	confirm_title: 'تطبيق هذه الإعدادات؟',
	confirm_ip: 'سينقطع هذا الاتصال. افتح %1 بعد ذلك.',
	confirm_plain: 'ستُعاد تهيئة خدمات الشبكة وقد تُعاد الصفحة تلقائياً.',
	applying: 'جارٍ التطبيق…', applied: 'تم تطبيق الإعدادات',
	applied_ip: 'سيتم التحويل إلى %1 خلال %2 ثانية.', applied_plain: 'ستُحدَّث الصفحة خلال %2 ثانية.', go_now: 'افتح الآن',
	err_ip: 'أدخل عنوان IPv4 صحيحاً للراوتر (ليس عنوان شبكة أو بث أو loopback).',
	err_mask: 'اختر قناع شبكة صحيحاً.', err_gw: 'يجب أن تكون البوابة عنوان IPv4 ضمن نفس شبكة الراوتر.',
	err_dns: 'يجب أن يكون خادم DNS عنوان IPv4 صحيحاً.', err_ssid: 'يجب أن يكون اسم %1 من 1 إلى 32 حرفاً.',
	err_psk: 'يجب أن تكون كلمة مرور الواي فاي من 8 إلى 63 حرفاً قابلة للطباعة أو 64 رقماً سداسياً.',
	err_channel: 'اختر قناة صحيحة لـ %1.', err_width: 'اختر عرض قناة صحيحاً لـ %1.',
	err_apply: 'فشل التطبيق: %1', no_radio: 'لا يوجد راديو %1 على هذا الجهاز؛ تم تخطيه.'
}
};

return baseclass.extend({
	dict: D,

	lang: function() {
		var l = (document.documentElement.getAttribute('lang') || navigator.language || 'en').toLowerCase();
		return l.slice(0, 2);
	},

	isRTL: function() {
		return ['ar', 'he', 'fa', 'ur'].indexOf(this.lang()) >= 0;
	},

	t: function(key) {
		var d = D[this.lang()] || D.en;
		var s = (d[key] !== undefined) ? d[key] : (D.en[key] !== undefined ? D.en[key] : key);
		for (var i = 1; i < arguments.length; i++)
			s = s.split('%' + i).join(String(arguments[i]));
		return s;
	}
});
