'use strict';
'require view';
'require uci';
'require rpc';
'require fs';
'require dom';
'require ui';
'require almakhdhi.i18n as I';
'require almakhdhi.validate as V';

var callCommit = rpc.declare({ object: 'uci', method: 'commit', params: [ 'config' ] });

var NETMASKS = [ '255.255.255.0', '255.255.254.0', '255.255.252.0', '255.255.0.0', '255.0.0.0',
                 '255.255.255.128', '255.255.255.192', '255.255.255.224', '255.255.255.240',
                 '255.255.255.248', '255.255.255.252' ];

var DEFAULTS = {
	'2g': { ssid: 'AbduRaheem_2G', channel: '6', htmode: 'HE20' },
	'5g': { ssid: 'ABDURAHEEM_5G', channel: '36', htmode: 'HE40' }
};

var STEPS = [ 'step_welcome', 'step_lan', 'step_wifi', 'step_review' ];

function t() { return I.t.apply(I, arguments); }

function first(v) { return Array.isArray(v) ? v[0] : v; }

function widthOptions(band) {
	var o = [ [ 'HE20', '20 MHz' ], [ 'HE40', '40 MHz' ] ];
	if (band === '5g') o.push([ 'HE80', '80 MHz' ]);
	return o;
}

function select(options, value, onchange) {
	var found = options.some(function(o) { return String(o[0]) === String(value); });
	if (!found && value) options = options.concat([[ value, value ]]);
	return E('select', { 'class': 'cbi-input-select', 'change': function(ev) { onchange(ev.target.value); } },
		options.map(function(o) {
			return E('option', { 'value': o[0], 'selected': String(o[0]) === String(value) ? '' : null }, o[1]);
		}));
}

function field(label, control, hint) {
	return E('label', { 'class': 'am-field' }, [
		E('span', { 'class': 'am-field-label' }, label),
		control,
		hint ? E('span', { 'class': 'am-field-hint' }, hint) : ''
	]);
}

function textInput(value, onchange, attrs) {
	var a = Object.assign({ 'type': 'text', 'class': 'cbi-input-text', 'value': value || '',
		'input': function(ev) { onchange(ev.target.value.trim()); } }, attrs || {});
	return E('input', a);
}

function radioChannelList(band) {
	return V[band === '2g' ? 'CH_2G' : 'CH_5G'].map(function(c) { return [ c, c === 'auto' ? t('auto') : c ]; });
}

return view.extend({
	handleSaveApply: null,
	handleSave: null,
	handleReset: null,

	load: function() {
		return uci.load([ 'network', 'wireless' ]);
	},

	render: function() {
		var self = this, root = E('div', { 'class': 'am-wizard' });
		var S = this.readState();
		S.step = 0; S.errors = []; S.busy = false;
		this.S = S; this.root = root;
		this.draw();
		return E([ E('h2', { 'class': 'am-page-title' }, t('qs_title')), E('p', { 'class': 'am-lead' }, t('qs_sub')), root ]);
	},

	/* ---------- read current configuration (defaults come from the running device) ---------- */
	readState: function() {
		var S = { radios: {}, lan: {}, wifi: {}, sec: {} };

		var ip = first(uci.get('network', 'lan', 'ipaddr')) || '192.168.1.20';
		var mask = uci.get('network', 'lan', 'netmask') || '255.255.255.0';
		if (ip.indexOf('/') > 0) {
			var parts = ip.split('/'), bits = +parts[1], m = bits ? (0xffffffff << (32 - bits)) >>> 0 : 0;
			ip = parts[0];
			mask = [ m >>> 24, (m >>> 16) & 255, (m >>> 8) & 255, m & 255 ].join('.');
		}
		var dns = uci.get('network', 'lan', 'dns');
		S.lan = { ip: ip, mask: mask, gw: uci.get('network', 'lan', 'gateway') || '', dns: first(dns) || '' };
		S.origIP = ip;

		uci.sections('wireless', 'wifi-device').forEach(function(s) {
			var band = s.band || (s.hwmode === '11g' ? '2g' : (s.hwmode === '11a' ? '5g' : ''));
			if (band !== '2g' && band !== '5g') return;
			var radio = s['.name'];
			var ifc = uci.sections('wireless', 'wifi-iface').filter(function(i) { return i.device === radio && (!i.mode || i.mode === 'ap'); })[0];
			S.radios[band] = { name: radio, iface: ifc ? ifc['.name'] : null };
			S.wifi[band] = {
				ssid: (ifc && ifc.ssid) || DEFAULTS[band].ssid,
				channel: String(s.channel || DEFAULTS[band].channel),
				htmode: s.htmode || DEFAULTS[band].htmode
			};
		});

		var ref = S.radios['2g'] || S.radios['5g'];
		var refIfc = ref && ref.iface ? uci.get('wireless', ref.iface) : null;
		var enc = refIfc && refIfc.encryption ? refIfc.encryption : 'none';
		S.sec = {
			mode: enc === 'none' ? 'none' : (enc.indexOf('sae') === 0 ? 'sae-mixed' : 'psk2'),
			key: (refIfc && refIfc.key) || '',
			show: false
		};
		return S;
	},

	/* ---------- validation ---------- */
	validateStep: function(step) {
		var S = this.S, e = [], L_ = S.lan;
		if (step === 1) {
			if (!V.isNetmask(L_.mask)) e.push(t('err_mask'));
			else if (!V.isUsableHost(L_.ip, L_.mask)) e.push(t('err_ip'));
			if (L_.gw && !(V.isIPv4(L_.gw) && V.isNetmask(L_.mask) && V.sameSubnet(L_.ip, L_.gw, L_.mask) && L_.gw !== L_.ip)) e.push(t('err_gw'));
			if (L_.dns && !V.isIPv4(L_.dns)) e.push(t('err_dns'));
		}
		if (step === 2) {
			[ '2g', '5g' ].forEach(function(b) {
				if (!S.wifi[b]) return;
				var name = b === '2g' ? t('band_24') : t('band_5');
				if (!V.isSSID(S.wifi[b].ssid)) e.push(t('err_ssid', name));
				if (!V.isChannel(b, S.wifi[b].channel)) e.push(t('err_channel', name));
				if (!V.isHtmode(b, S.wifi[b].htmode)) e.push(t('err_width', name));
			});
			if (S.sec.mode !== 'none' && !V.isPSK(S.sec.key)) e.push(t('err_psk'));
		}
		return e;
	},

	next: function() {
		var S = this.S, errs = this.validateStep(S.step);
		if (errs.length) { S.errors = errs; return this.draw(); }
		S.errors = []; S.step++; this.draw(); window.scrollTo(0, 0);
	},

	back: function() { this.S.errors = []; this.S.step--; this.draw(); },

	/* ---------- drawing ---------- */
	draw: function() {
		var self = this, S = this.S;
		var stepper = E('ol', { 'class': 'am-stepper' }, STEPS.map(function(k, i) {
			return E('li', { 'class': i === S.step ? 'am-current' : (i < S.step ? 'am-done' : '') }, t(k));
		}));
		var body;
		switch (S.step) {
		case 0: body = this.drawWelcome(); break;
		case 1: body = this.drawLan(); break;
		case 2: body = this.drawWifi(); break;
		default: body = this.drawReview();
		}
		var errors = S.errors.length ? E('div', { 'class': 'am-error', 'role': 'alert' }, S.errors.map(function(m) { return E('p', {}, m); })) : '';
		dom.content(this.root, [ stepper, errors, body ]);
	},

	nav: function(opts) {
		var self = this;
		return E('div', { 'class': 'am-wnav' }, [
			this.S.step > 0 ? E('button', { 'class': 'cbi-button', 'click': function() { self.back(); } }, t('back')) : E('span'),
			opts && opts.apply
				? E('button', { 'class': 'cbi-button cbi-button-positive important', 'disabled': this.S.busy ? '' : null, 'click': function() { self.confirmApply(); } }, t('apply'))
				: E('button', { 'class': 'cbi-button cbi-button-action important', 'click': function() { self.next(); } }, t('next'))
		]);
	},

	drawWelcome: function() {
		var self = this;
		return E('section', { 'class': 'am-panel am-welcome' }, [
			E('img', { 'class': 'am-welcome-logo', 'src': L.resource('../almakhdhi/logo-original.png'), 'alt': 'Logo' }),
			E('h3', {}, t('welcome_title')),
			E('p', {}, t('welcome_text')),
			E('button', { 'class': 'cbi-button cbi-button-action important', 'click': function() { self.next(); } }, t('start'))
		]);
	},

	drawLan: function() {
		var S = this.S, lan = S.lan;
		return E('section', { 'class': 'am-panel' }, [
			E('h3', {}, t('step_lan')),
			E('div', { 'class': 'am-fields' }, [
				field(t('lan_ip'), textInput(lan.ip, function(v) { lan.ip = v; }, { 'inputmode': 'decimal', 'placeholder': '192.168.1.20', 'dir': 'ltr' })),
				field(t('netmask'), select(NETMASKS.map(function(m) { return [ m, m ]; }), lan.mask, function(v) { lan.mask = v; })),
				field(t('gateway'), textInput(lan.gw, function(v) { lan.gw = v; }, { 'inputmode': 'decimal', 'dir': 'ltr' })),
				field(t('dns'), textInput(lan.dns, function(v) { lan.dns = v; }, { 'inputmode': 'decimal', 'dir': 'ltr' }))
			]),
			this.nav()
		]);
	},

	bandBlock: function(band) {
		var S = this.S, w = S.wifi[band];
		if (!w) return E('p', { 'class': 'am-muted' }, t('no_radio', band === '2g' ? '2.4 GHz' : '5 GHz'));
		return E('fieldset', { 'class': 'am-band' }, [
			E('legend', {}, band === '2g' ? t('band_24') : t('band_5')),
			E('div', { 'class': 'am-fields' }, [
				field(t('ssid'), textInput(w.ssid, function(v) { w.ssid = v; }, { 'maxlength': 64 })),
				field(t('channel'), select(radioChannelList(band), w.channel, function(v) { w.channel = v; })),
				field(t('width'), select(widthOptions(band), w.htmode, function(v) { w.htmode = v; }))
			])
		]);
	},

	drawWifi: function() {
		var self = this, S = this.S, sec = S.sec;
		var pwBox = E('div', { 'class': 'am-fields', 'style': sec.mode === 'none' ? 'display:none' : '' }, [
			field(t('wifi_password'), E('input', { 'type': sec.show ? 'text' : 'password', 'class': 'cbi-input-text', 'id': 'am-psk', 'value': sec.key,
				'autocomplete': 'new-password', 'dir': 'ltr', 'input': function(ev) { sec.key = ev.target.value; } }), t('password_hint')),
			E('label', { 'class': 'am-check' }, [
				E('input', { 'type': 'checkbox', 'checked': sec.show ? '' : null, 'change': function(ev) {
					sec.show = ev.target.checked; document.getElementById('am-psk').type = sec.show ? 'text' : 'password'; } }),
				' ', t('show_pw')
			])
		]);
		return E('section', { 'class': 'am-panel' }, [
			E('h3', {}, t('step_wifi')),
			this.bandBlock('2g'), this.bandBlock('5g'),
			E('fieldset', { 'class': 'am-band' }, [
				E('legend', {}, t('wifi_security')),
				E('div', { 'class': 'am-fields' }, [
					field(t('wifi_security'), select([ [ 'none', t('sec_open') ], [ 'psk2', t('sec_wpa2') ], [ 'sae-mixed', t('sec_wpa3') ] ], sec.mode, function(v) {
						sec.mode = v; pwBox.style.display = (v === 'none') ? 'none' : '';
					}))
				]),
				pwBox
			]),
			this.nav()
		]);
	},

	drawReview: function() {
		var S = this.S, lan = S.lan, changed = (lan.ip !== S.origIP);
		var rows = [
			[ t('review_lan'), lan.ip + ' / ' + lan.mask + '  (' + (changed ? t('review_changed') : t('review_same')) + ')' ]
		];
		if (lan.gw) rows.push([ t('gateway'), lan.gw ]);
		if (lan.dns) rows.push([ t('dns'), lan.dns ]);
		[ '2g', '5g' ].forEach(function(b) {
			var w = S.wifi[b];
			if (!w) return;
			rows.push([ b === '2g' ? t('band_24') : t('band_5'),
				w.ssid + ' — ' + t('channel') + ' ' + (w.channel === 'auto' ? t('auto') : w.channel) + ', ' + w.htmode.replace('HE', '') + ' MHz' ]);
		});
		rows.push([ t('wifi_security'), S.sec.mode === 'none' ? t('sec_open') : (S.sec.mode === 'psk2' ? t('sec_wpa2') : t('sec_wpa3')) ]);

		var warns = [];
		if (changed) warns.push(E('div', { 'class': 'am-warn' }, [ E('strong', {}, t('warn_ip_title')), E('p', {}, t('warn_ip', this.newUrl())) ]));
		if (S.sec.mode === 'none' && (S.wifi['2g'] || S.wifi['5g'])) warns.push(E('div', { 'class': 'am-warn' }, t('warn_open')));
		if (S.wifi['2g'] || S.wifi['5g']) warns.push(E('div', { 'class': 'am-note' }, t('warn_wifi')));

		return E('section', { 'class': 'am-panel' }, [
			E('h3', {}, t('step_review')),
			E('dl', { 'class': 'am-kv' }, rows.reduce(function(a, r) { a.push(E('dt', {}, r[0]), E('dd', { 'dir': 'auto' }, r[1])); return a; }, [])),
			warns, this.nav({ apply: true })
		]);
	},

	newUrl: function() {
		return location.protocol + '//' + this.S.lan.ip + '/';
	},

	/* ---------- applying ---------- */
	confirmApply: function() {
		var self = this, S = this.S, changed = (S.lan.ip !== S.origIP);
		for (var s = 1; s <= 2; s++) {
			var errs = this.validateStep(s);
			if (errs.length) { S.errors = errs; S.step = s; return this.draw(); }
		}
		ui.showModal(t('confirm_title'), [
			E('p', {}, changed ? t('confirm_ip', this.newUrl()) : t('confirm_plain')),
			E('div', { 'class': 'right' }, [
				E('button', { 'class': 'cbi-button', 'click': ui.hideModal }, t('cancel')), ' ',
				E('button', { 'class': 'cbi-button cbi-button-positive important', 'click': function() { ui.hideModal(); self.doApply(); } }, t('continue_'))
			])
		]);
	},

	stage: function() {
		var S = this.S, lan = S.lan;
		uci.set('network', 'lan', 'ipaddr', lan.ip);
		uci.set('network', 'lan', 'netmask', lan.mask);
		if (lan.gw) uci.set('network', 'lan', 'gateway', lan.gw); else uci.unset('network', 'lan', 'gateway');
		if (lan.dns) uci.set('network', 'lan', 'dns', [ lan.dns ]); else uci.unset('network', 'lan', 'dns');

		[ '2g', '5g' ].forEach(function(b) {
			var r = S.radios[b], w = S.wifi[b];
			if (!r || !w) return;
			uci.set('wireless', r.name, 'channel', w.channel);
			uci.set('wireless', r.name, 'htmode', w.htmode);
			uci.set('wireless', r.name, 'disabled', '0');
			var sid = r.iface;
			if (!sid) {
				sid = uci.add('wireless', 'wifi-iface');
				uci.set('wireless', sid, 'device', r.name);
				uci.set('wireless', sid, 'mode', 'ap');
				uci.set('wireless', sid, 'network', 'lan');
			}
			uci.set('wireless', sid, 'ssid', w.ssid);
			uci.set('wireless', sid, 'disabled', '0');
			uci.set('wireless', sid, 'encryption', S.sec.mode);
			if (S.sec.mode === 'none') uci.unset('wireless', sid, 'key'); else uci.set('wireless', sid, 'key', S.sec.key);
		});
	},

	doApply: function() {
		var self = this, S = this.S, changed = (S.lan.ip !== S.origIP);
		S.busy = true;
		ui.showModal(t('applying'), E('p', { 'class': 'spinning' }, t('applying')));
		this.stage();
		return uci.save()
			.then(function() { return callCommit('network'); })
			.then(function() { return callCommit('wireless'); })
			.then(function() {
				var reload = fs.exec('/sbin/reload_config').catch(function() {});
				var wait = new Promise(function(res) { window.setTimeout(res, 3000); });
				return Promise.race([ reload, wait ]);
			})
			.then(function() { ui.hideModal(); self.drawDone(changed); })
			.catch(function(err) {
				S.busy = false; ui.hideModal();
				S.errors = [ t('err_apply', (err && err.message) || String(err)) ];
				self.draw();
			});
	},

	drawDone: function(ipChanged) {
		var self = this, left = 15;
		var target = ipChanged ? (this.newUrl().replace(/\/$/, '') + L.url('admin/almakhdhi/dashboard')) : window.location.href;
		var msg = E('p', {});
		var tick = function() {
			dom.content(msg, ipChanged ? t('applied_ip', this.newUrl(), left) : t('applied_plain', '', left));
		}.bind(this);
		tick();
		dom.content(this.root, E('section', { 'class': 'am-panel am-welcome' }, [
			E('img', { 'class': 'am-welcome-logo', 'src': L.resource('../almakhdhi/logo-160.png'), 'alt': '' }),
			E('h3', {}, t('applied')), msg,
			E('a', { 'class': 'cbi-button cbi-button-action important', 'href': target }, t('go_now'))
		]));
		var timer = window.setInterval(function() {
			left--; tick();
			if (left <= 0) { window.clearInterval(timer); window.location.href = target; }
		}, 1000);
	}
});
