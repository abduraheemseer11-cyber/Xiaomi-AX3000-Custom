'use strict';
'require baseclass';

/* Pure validation helpers (no DOM, no LuCI calls) so they can be unit-tested in Node. */

var CH_2G = ['auto', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13'];
var CH_5G = ['auto', '36', '40', '44', '48', '52', '56', '60', '64', '100', '104', '108', '112',
             '116', '120', '124', '128', '132', '136', '140', '144', '149', '153', '157', '161', '165'];

return baseclass.extend({
	CH_2G: CH_2G,
	CH_5G: CH_5G,

	isIPv4: function(s) {
		if (typeof s !== 'string') return false;
		var p = s.split('.');
		if (p.length !== 4) return false;
		for (var i = 0; i < 4; i++) {
			if (!/^\d{1,3}$/.test(p[i])) return false;
			var n = parseInt(p[i], 10);
			if (n > 255 || String(n) !== p[i]) return false;
		}
		return true;
	},

	toInt: function(s) {
		var p = s.split('.');
		return (((+p[0]) * 16777216) + ((+p[1]) * 65536) + ((+p[2]) * 256) + (+p[3]));
	},

	isNetmask: function(s) {
		if (!this.isIPv4(s)) return false;
		var n = this.toInt(s);
		if (n === 0 || n === 4294967295) return false;
		var inv = 4294967295 - n;               /* host bits */
		return ((inv + 1) & inv) === 0 && this.prefixLen(s) <= 30;
	},

	prefixLen: function(s) {
		var n = this.toInt(s), c = 0;
		while (n > 0) { c += (n % 2); n = Math.floor(n / 2); }
		return c;
	},

	/* unicast host address that is not network/broadcast/loopback/multicast */
	isUsableHost: function(ip, mask) {
		if (!this.isIPv4(ip) || !this.isNetmask(mask)) return false;
		var a = this.toInt(ip), m = this.toInt(mask);
		var first = +ip.split('.')[0];
		if (first === 0 || first === 127 || first >= 224) return false;
		var net = a - (a % (4294967296 - m)) ;       /* a & m without 32-bit sign issues */
		var inv = 4294967295 - m;
		var host = a - net;
		return host !== 0 && host !== inv;
	},

	sameSubnet: function(a, b, mask) {
		if (!this.isIPv4(a) || !this.isIPv4(b) || !this.isNetmask(mask)) return false;
		var blk = 4294967296 - this.toInt(mask);
		return Math.floor(this.toInt(a) / blk) === Math.floor(this.toInt(b) / blk);
	},

	isSSID: function(s) {
		if (typeof s !== 'string' || s.length < 1) return false;
		var bytes = unescape(encodeURIComponent(s)).length;
		return bytes >= 1 && bytes <= 32;
	},

	isPSK: function(s) {
		if (typeof s !== 'string') return false;
		if (/^[0-9a-fA-F]{64}$/.test(s)) return true;
		return s.length >= 8 && s.length <= 63 && /^[\x20-\x7e]+$/.test(s);
	},

	isChannel: function(band, ch) {
		var list = (band === '2g') ? CH_2G : (band === '5g' ? CH_5G : []);
		return list.indexOf(String(ch)) >= 0;
	},

	isHtmode: function(band, ht) {
		var ok = (band === '2g') ? ['HE20', 'HE40'] : ['HE20', 'HE40', 'HE80'];
		return ok.indexOf(ht) >= 0;
	}
});
