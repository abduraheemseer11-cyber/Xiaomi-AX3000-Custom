'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const dir = path.join(__dirname, '..', 'files/www/luci-static/resources/almakhdhi');
const shim = { extend: (o) => o };
const load = (f, ...extra) => new Function('baseclass', 'document', 'navigator', fs.readFileSync(path.join(dir, f), 'utf8'))(shim, ...extra);
const V = load('validate.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const no = (c, m) => { assert.ok(!c, m); n++; };

ok(V.isIPv4('192.168.1.20')); no(V.isIPv4('192.168.1')); no(V.isIPv4('256.1.1.1')); no(V.isIPv4('01.2.3.4')); no(V.isIPv4('a.b.c.d')); no(V.isIPv4(''));
ok(V.isNetmask('255.255.255.0')); ok(V.isNetmask('255.255.255.252')); ok(V.isNetmask('255.0.0.0'));
no(V.isNetmask('255.0.255.0')); no(V.isNetmask('0.0.0.255')); no(V.isNetmask('255.255.255.255')); no(V.isNetmask('0.0.0.0')); no(V.isNetmask('255.255.255.254'));
ok(V.isUsableHost('192.168.1.20', '255.255.255.0'));
no(V.isUsableHost('192.168.1.0', '255.255.255.0'), 'network addr'); no(V.isUsableHost('192.168.1.255', '255.255.255.0'), 'broadcast');
no(V.isUsableHost('127.0.0.1', '255.0.0.0')); no(V.isUsableHost('224.0.0.1', '255.255.255.0')); no(V.isUsableHost('0.0.0.1', '255.0.0.0'));
ok(V.isUsableHost('10.0.4.255', '255.255.254.0'), '/23 middle address'); no(V.isUsableHost('10.0.5.255', '255.255.254.0'), '/23 broadcast');
ok(V.sameSubnet('192.168.1.20', '192.168.1.1', '255.255.255.0')); no(V.sameSubnet('192.168.1.20', '192.168.2.1', '255.255.255.0'));
ok(V.sameSubnet('10.0.4.1', '10.0.5.9', '255.255.254.0'));
ok(V.isSSID('AbduRaheem_2G')); ok(V.isSSID('ABDURAHEEM_5G')); no(V.isSSID('')); no(V.isSSID('x'.repeat(33))); ok(V.isSSID('x'.repeat(32)));
no(V.isSSID('ع'.repeat(17)), 'arabic is 2 bytes/char => 34 bytes'); ok(V.isSSID('ع'.repeat(16)));
ok(V.isPSK('12345678')); no(V.isPSK('1234567')); no(V.isPSK('x'.repeat(64) + 'z')); ok(V.isPSK('a'.repeat(64))); no(V.isPSK('pässword1'));
ok(V.isChannel('2g', '6')); ok(V.isChannel('2g', 'auto')); no(V.isChannel('2g', '14')); ok(V.isChannel('5g', '36')); no(V.isChannel('5g', '6')); no(V.isChannel('6g', '1'));
ok(V.isHtmode('2g', 'HE20')); no(V.isHtmode('2g', 'HE80')); ok(V.isHtmode('5g', 'HE40')); ok(V.isHtmode('5g', 'HE80'));

/* i18n: both languages must have the same keys; %N placeholders must match */
const doc = { documentElement: { getAttribute: () => 'ar' } };
const I = load('i18n.js', doc, { language: 'en' });
const en = Object.keys(I.dict.en).sort(), ar = Object.keys(I.dict.ar).sort();
assert.deepStrictEqual(en, ar, 'i18n key mismatch'); n++;
en.forEach(k => {
	const ph = s => (s.match(/%\d/g) || []).sort().join();
	assert.strictEqual(ph(I.dict.en[k]), ph(I.dict.ar[k]), 'placeholder mismatch: ' + k); n++;
});
ok(I.isRTL() === true); ok(I.t('start') === 'بدء الإعداد'); ok(I.t('warn_ip', '1.2.3.4').includes('1.2.3.4')); ok(I.t('no_such_key') === 'no_such_key');
doc.documentElement.getAttribute = () => 'en'; ok(I.isRTL() === false); ok(I.t('start') === 'Start setup');
console.log('validate/i18n tests passed: ' + n + ' assertions');
