'use strict';
'require view';
'require rpc';
'require poll';
'require fs';
'require dom';
'require almakhdhi.i18n as I';

var callBoard = rpc.declare({ object: 'system', method: 'board' });
var callInfo = rpc.declare({ object: 'system', method: 'info' });
var callDump = rpc.declare({ object: 'network.interface', method: 'dump', expect: { 'interface': [] } });
var callWifi = rpc.declare({ object: 'network.wireless', method: 'status' });

var HIST_MAX = 30;
var hist = { mem: [], load: [] };
var inet = { state: null };   /* null | 'testing' | 'ok' | 'fail' */

function t() { return I.t.apply(I, arguments); }

function fmtBytes(n) {
	if (n == null || isNaN(n)) return '—';
	var u = ['B', 'KB', 'MB', 'GB', 'TB'], i = 0;
	while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
	return n.toFixed(i > 1 ? 1 : 0) + ' ' + u[i];
}

function fmtDuration(s) {
	s = Math.floor(s || 0);
	var d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
	var out = [];
	if (d) out.push(d + ' ' + t('days'));
	if (d || h) out.push(h + ' ' + t('hours'));
	out.push(m + ' ' + t('minutes'));
	return out.join(' ');
}

function pct(a, b) { return b > 0 ? Math.max(0, Math.min(100, Math.round(a * 100 / b))) : 0; }

function bar(p) {
	var cls = p >= 90 ? 'am-bar am-bar-hot' : (p >= 75 ? 'am-bar am-bar-warn' : 'am-bar');
	return E('div', { 'class': cls }, E('div', { 'style': 'width:' + p + '%' }));
}

/* numeric data only goes into the SVG string, so innerHTML is safe here */
function spark(values) {
	var w = 240, h = 48, n = values.length;
	var wrap = document.createElement('div');
	wrap.className = 'am-spark';
	if (n < 2) { wrap.textContent = '…'; return wrap; }
	var max = Math.max.apply(null, values), min = Math.min.apply(null, values);
	if (max === min) { max += 1; min -= 1; }
	var pts = values.map(function(v, i) {
		return (i * w / (HIST_MAX - 1)).toFixed(1) + ',' + (h - 4 - ((v - min) / (max - min)) * (h - 8)).toFixed(1);
	}).join(' ');
	wrap.innerHTML = '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true">' +
		'<polyline fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" points="' + pts + '"/></svg>';
	return wrap;
}

function card(title, value, sub, extra) {
	return E('div', { 'class': 'am-card' }, [
		E('div', { 'class': 'am-card-title' }, title),
		E('div', { 'class': 'am-card-value' }, value),
		sub != null ? E('div', { 'class': 'am-card-sub' }, sub) : '',
		extra || ''
	]);
}

function kv(rows) {
	return E('dl', { 'class': 'am-kv' }, rows.reduce(function(a, r) {
		a.push(E('dt', {}, r[0]), E('dd', {}, r[1]));
		return a;
	}, []));
}

function readFile(path) {
	return L.resolveDefault(fs.read(path), '');
}

function sizeOf(v) {          /* ubus reports bytes; guard against KiB-reporting builds */
	v = +v || 0;
	return v;
}

function collect() {
	return Promise.all([
		L.resolveDefault(callBoard(), {}),
		L.resolveDefault(callInfo(), {}),
		L.resolveDefault(callDump(), []),
		L.resolveDefault(callWifi(), {}),
		readFile('/proc/cpuinfo'),
		readFile('/sys/class/thermal/thermal_zone0/temp')
	]).then(function(r) {
		return { board: r[0], info: r[1], ifaces: r[2], wifi: r[3], cpuinfo: r[4], temp: r[5] };
	});
}

function defaultRoute(ifaces) {
	for (var i = 0; i < ifaces.length; i++) {
		var ifc = ifaces[i], routes = ifc.route || [];
		if (!ifc.up) continue;
		for (var j = 0; j < routes.length; j++)
			if (routes[j].mask === 0 && (routes[j].target === '0.0.0.0' || routes[j].target === '::'))
				return { iface: ifc.interface, via: routes[j].nexthop };
	}
	return null;
}

function firstIPv4(ifaces, name) {
	for (var i = 0; i < ifaces.length; i++)
		if (ifaces[i].interface === name && ifaces[i]['ipv4-address'] && ifaces[i]['ipv4-address'].length)
			return ifaces[i]['ipv4-address'][0].address;
	return null;
}

function testInternet() {
	inet.state = 'testing';
	return fs.exec('/bin/ping', ['-c', '1', '-W', '3', '1.1.1.1']).then(function(res) {
		inet.state = (res && res.code === 0) ? 'ok' : 'fail';
	}).catch(function() { inet.state = 'fail'; });
}

function wifiRows(wifi) {
	var rows = [];
	Object.keys(wifi || {}).sort().forEach(function(radio) {
		var r = wifi[radio], c = r.config || {};
		(r.interfaces && r.interfaces.length ? r.interfaces : [{ config: {} }]).forEach(function(ifc, idx) {
			var ic = ifc.config || {};
			rows.push(E('tr', {}, [
				E('td', {}, radio + (c.band ? ' (' + (c.band === '2g' ? '2.4 GHz' : (c.band === '5g' ? '5 GHz' : c.band)) + ')' : '')),
				E('td', {}, ic.ssid || '—'),
				E('td', {}, String(c.channel || '—') + ' / ' + (c.htmode || '—')),
				E('td', {}, (!ic.encryption || ic.encryption === 'none') ? t('open_net') : ic.encryption),
				E('td', {}, E('span', { 'class': 'am-pill ' + (r.up ? 'am-ok' : 'am-off') }, r.up ? t('up') : t('down')))
			]));
		});
	});
	return rows;
}

function build(d) {
	var board = d.board, info = d.info, mem = info.memory || {};
	var total = sizeOf(mem.total);
	var avail = mem.available != null ? sizeOf(mem.available) : (sizeOf(mem.free) + sizeOf(mem.buffered) + sizeOf(mem.cached));
	var usedMem = Math.max(0, total - avail);
	var root = info.root || {};
	var rootTotal = sizeOf(root.total), rootFree = sizeOf(root.free != null ? root.free : root.avail);
	if (rootTotal > 0 && rootTotal < 1048576) { rootTotal *= 1024; rootFree *= 1024; }   /* KiB -> bytes */
	var rootUsed = Math.max(0, rootTotal - rootFree);
	var load1 = (info.load && info.load.length) ? info.load[0] / 65535 : null;

	if (total > 0) { hist.mem.push(usedMem * 100 / total); if (hist.mem.length > HIST_MAX) hist.mem.shift(); }
	if (load1 != null) { hist.load.push(load1); if (hist.load.length > HIST_MAX) hist.load.shift(); }

	var cores = (d.cpuinfo.match(/^processor\s*:/mg) || []).length;
	var cpuText = (board.system || t('na')) + (cores ? ' — ' + t('cores', cores) : '');
	var tempC = d.temp && !isNaN(parseInt(d.temp, 10)) ? (parseInt(d.temp, 10) / 1000) : null;

	var lanIP = firstIPv4(d.ifaces, 'lan') || (function() {
		for (var i = 0; i < d.ifaces.length; i++)
			if (d.ifaces[i]['ipv4-address'] && d.ifaces[i]['ipv4-address'].length) return d.ifaces[i]['ipv4-address'][0].address;
		return null;
	})();
	var otherIPs = d.ifaces.filter(function(i) { return i.interface !== 'loopback' && i.interface !== 'lan' && i['ipv4-address'] && i['ipv4-address'].length; })
		.map(function(i) { return i.interface + ': ' + i['ipv4-address'][0].address; }).join('  ');

	var dr = defaultRoute(d.ifaces);
	var inetLine = inet.state === 'testing' ? t('testing') : (inet.state === 'ok' ? t('reachable') : (inet.state === 'fail' ? t('unreachable') : null));
	var radios = Object.keys(d.wifi || {});
	var radiosUp = radios.filter(function(k) { return d.wifi[k].up; }).length;

	var cards = E('div', { 'class': 'am-grid' }, [
		card(t('uptime'), fmtDuration(info.uptime), info.localtime ? new Date(info.localtime * 1000).toLocaleString() : null),
		card(t('ipaddr'), lanIP || t('na'), otherIPs || null),
		card(t('internet'),
			E('span', { 'class': 'am-pill ' + (inet.state === 'ok' ? 'am-ok' : (inet.state === 'fail' ? 'am-off' : (dr ? 'am-ok' : 'am-off'))) },
				inetLine || (dr ? t('up') : t('down'))),
			dr ? t('default_route', dr.iface + (dr.via ? ' (' + dr.via + ')' : '')) : t('no_default_route'),
			E('button', { 'class': 'cbi-button am-small', 'click': function() {
				testInternet().then(function() { redraw(); }); redraw();
			} }, t('test_conn'))),
		card(t('wifi'),
			radios.length ? (radiosUp + ' / ' + radios.length + ' ' + t('up')) : t('na'),
			radios.length ? null : t('no_wifi')),
		card(t('memory'), pct(usedMem, total) + '%', fmtBytes(usedMem) + ' ' + t('used') + ' ' + t('of') + ' ' + fmtBytes(total), bar(pct(usedMem, total))),
		card(t('storage'), fmtBytes(rootFree) + ' ' + t('free'), fmtBytes(rootUsed) + ' ' + t('used') + ' ' + t('of') + ' ' + fmtBytes(rootTotal), bar(pct(rootUsed, rootTotal))),
		card(t('temperature'), tempC != null ? tempC.toFixed(1) + ' °C' : t('na'), tempC != null ? null : null),
		card(t('load'), (info.load || []).map(function(v) { return (v / 65535).toFixed(2); }).join('  ') || t('na'), cpuText)
	]);

	var device = E('section', { 'class': 'am-panel' }, [
		E('h3', {}, t('device')),
		kv([
			[t('hostname'), board.hostname || '—'],
			[t('model'), board.model || '—'],
			[t('firmware'), (board.release && board.release.description) || '—'],
			[t('kernel'), board.kernel || '—'],
			[t('cpu'), cpuText]
		])
	]);

	var charts = E('section', { 'class': 'am-panel am-charts' }, [
		E('div', {}, [E('h3', {}, t('ram_trend')), spark(hist.mem)]),
		E('div', {}, [E('h3', {}, t('load_trend')), spark(hist.load)])
	]);

	var wrows = wifiRows(d.wifi);
	var wtable = E('section', { 'class': 'am-panel' }, [
		E('h3', {}, t('wifi_status')),
		wrows.length ? E('div', { 'class': 'am-scroll' }, E('table', { 'class': 'am-table' }, [
			E('thead', {}, E('tr', {}, [t('radio'), t('ssid'), t('channel'), t('security'), t('state')].map(function(h) { return E('th', {}, h); }))),
			E('tbody', {}, wrows)
		])) : E('p', {}, t('no_wifi'))
	]);

	var irows = d.ifaces.filter(function(i) { return i.interface !== 'loopback'; }).map(function(i) {
		var addrs = (i['ipv4-address'] || []).map(function(a) { return a.address + '/' + a.mask; })
			.concat((i['ipv6-address'] || []).map(function(a) { return a.address + '/' + a.mask; }));
		return E('tr', {}, [
			E('td', {}, i.interface),
			E('td', {}, E('span', { 'class': 'am-pill ' + (i.up ? 'am-ok' : 'am-off') }, i.up ? t('up') : t('down'))),
			E('td', {}, i.l3_device || i.device || '—'),
			E('td', {}, addrs.join(', ') || '—'),
			E('td', {}, i.up ? fmtDuration(i.uptime) : '—')
		]);
	});
	var itable = E('section', { 'class': 'am-panel' }, [
		E('h3', {}, t('net_status')),
		E('div', { 'class': 'am-scroll' }, E('table', { 'class': 'am-table' }, [
			E('thead', {}, E('tr', {}, [t('iface'), t('state'), 'Device', t('address'), t('uptime')].map(function(h) { return E('th', {}, h); }))),
			E('tbody', {}, irows)
		]))
	]);

	return [cards, E('div', { 'class': 'am-two' }, [device, charts]), wtable, itable];
}

var rootNode = null, lastData = null;

function redraw() {
	if (rootNode && lastData) dom.content(rootNode, build(lastData));
}

return view.extend({
	handleSaveApply: null,
	handleSave: null,
	handleReset: null,

	load: function() {
		return collect();
	},

	render: function(data) {
		lastData = data;
		rootNode = E('div', { 'class': 'am-dashboard' });
		dom.content(rootNode, build(data));

		poll.add(function() {
			return collect().then(function(d) { lastData = d; redraw(); });
		}, 5);

		return E([
			E('h2', { 'class': 'am-page-title' }, t('dashboard')),
			rootNode
		]);
	}
});
