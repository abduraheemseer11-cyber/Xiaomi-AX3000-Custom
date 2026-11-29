'use strict';
'require baseclass';
'require ui';
'require rpc';
'require uci';
'require almakhdhi.i18n as I';

/* AlMakhdhi SoftWare shell: fixed purple top bar + collapsible sidebar.
   Replaces the stock luci-theme-bootstrap menu module (same module name, so the
   stock header/footer templates load it unchanged) and builds the menu from the
   live LuCI menu tree, so every installed page stays reachable. */

var callBoard = rpc.declare({ object: 'system', method: 'board' });
var callCommit = rpc.declare({ object: 'uci', method: 'commit', params: [ 'config' ] });

var ICONS = {
	almakhdhi: 'M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
	status: 'M3 12h4l3-8 4 16 3-8h4',
	system: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM3 12h3m12 0h3M12 3v3m0 12v3M5.6 5.6l2.1 2.1m8.6 8.6l2.1 2.1m0-12.8l-2.1 2.1M7.7 16.3l-2.1 2.1',
	network: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
	services: 'M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4M10 16v4',
	vpn: 'M6 11V8a6 6 0 0 1 12 0v3M5 11h14v10H5z',
	logout: 'M9 4H5v16h4M16 8l4 4-4 4M20 12H9',
	'default': 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z'
};

function t() { return I.t.apply(I, arguments); }

function icon(name) {
	var d = ICONS[name] || ICONS['default'];
	var s = document.createElement('span');
	s.className = 'am-ico';
	s.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
	return s;
}

function store(key, val) { try { if (val === undefined) return window.localStorage.getItem(key); window.localStorage.setItem(key, val); } catch (e) { return null; } }

function curPath() {
	var p = (L.env && (L.env.dispatchpath || L.env.requestpath)) || [];
	if (p && p.length) return p.slice();
	var m = (L.env && L.env.pathinfo) ? String(L.env.pathinfo) : location.pathname.replace(/^.*\/cgi-bin\/luci\/?/, '');
	return m.split('/').filter(function(x) { return x.length; });
}

return baseclass.extend({
	__init__: function() {
		var html = document.documentElement;
		if (I.isRTL()) html.setAttribute('dir', 'rtl'); else html.setAttribute('dir', 'ltr');
		ui.menu.load().then(L.bind(this.render, this));
	},

	render: function(tree) {
		var path = curPath();
		var rootName = path[0] || 'admin';
		var root = (tree.children && tree.children[rootName]) ? tree.children[rootName] : tree;

		this.buildShell();
		this.renderSidebar(root, rootName, path);
		this.renderTabs(tree, path);

		document.body.classList.add('am-ready');
		if (store('am-collapsed') === '1' && window.innerWidth > 900) document.body.classList.add('am-collapsed');

		L.resolveDefault(callBoard(), {}).then(function(b) {
			var h = document.getElementById('am-host');
			if (h && b.hostname) h.textContent = b.hostname;
		});
	},

	buildShell: function() {
		var self = this, body = document.body;
		var logo = L.resource('../almakhdhi/logo-160.png');

		var burger = E('button', { 'class': 'am-burger', 'type': 'button', 'aria-label': t('menu'), 'aria-controls': 'am-sidebar',
			'click': function() { self.toggle(); } }, [
			E('span', {}), E('span', {}), E('span', {})
		]);

		var lang = E('button', { 'class': 'am-lang', 'type': 'button', 'title': t('language'), 'click': function() { self.switchLang(); } }, t('switch_lang'));

		var top = E('div', { 'id': 'am-topbar', 'role': 'banner' }, [
			burger,
			E('a', { 'class': 'am-brand', 'href': L.url('admin/almakhdhi/dashboard') }, [
				E('img', { 'class': 'am-logo', 'src': logo, 'alt': '' }),
				E('span', { 'class': 'am-brand-name' }, t('brand'))
			]),
			E('span', { 'class': 'am-spacer' }),
			E('span', { 'id': 'am-host', 'class': 'am-host' }),
			lang
		]);

		var side = E('nav', { 'id': 'am-sidebar', 'aria-label': t('menu') });
		var back = E('div', { 'id': 'am-backdrop', 'click': function() { body.classList.remove('am-open'); } });

		body.appendChild(top);
		body.appendChild(side);
		body.appendChild(back);

		/* mark the stock content wrapper so CSS can offset it for the sidebar */
		var mc = document.getElementById('maincontent');
		if (mc) {
			var w = mc;
			while (w.parentNode && w.parentNode !== body) w = w.parentNode;
			w.classList.add('am-content');
		}

		document.addEventListener('keydown', function(ev) { if (ev.key === 'Escape') body.classList.remove('am-open'); });
	},

	toggle: function() {
		var body = document.body;
		if (window.innerWidth > 900) {
			body.classList.toggle('am-collapsed');
			store('am-collapsed', body.classList.contains('am-collapsed') ? '1' : '0');
		} else {
			body.classList.toggle('am-open');
		}
	},

	switchLang: function() {
		var next = I.lang() === 'ar' ? 'en' : 'ar';
		return uci.load('luci').then(function() {
			uci.set('luci', 'main', 'lang', next);
			return uci.save();
		}).then(function() { return callCommit('luci'); })
		  .then(function() { window.location.reload(); })
		  .catch(function(e) { ui.addNotification(null, E('p', {}, String((e && e.message) || e)), 'danger'); });
	},

	renderSidebar: function(root, rootName, path) {
		var side = document.getElementById('am-sidebar');
		var ul = E('ul', { 'class': 'am-nav' });

		ui.menu.getChildren(root).forEach(function(cat) {
			var subs = ui.menu.getChildren(cat);
			var catActive = (path[1] === cat.name);
			var catUrl = L.url(rootName, cat.name);

			if (!subs.length) {
				ul.appendChild(E('li', { 'class': 'am-item' + (catActive ? ' am-active' : '') },
					E('a', { 'class': 'am-link', 'href': catUrl }, [ icon(cat.name), E('span', {}, _(cat.title)) ])));
				return;
			}

			var open = catActive;
			var li = E('li', { 'class': 'am-item am-group' + (open ? ' am-open am-active' : '') });
			var head = E('button', { 'class': 'am-link am-grouphead', 'type': 'button', 'aria-expanded': open ? 'true' : 'false',
				'click': function() {
					var o = li.classList.toggle('am-open');
					head.setAttribute('aria-expanded', o ? 'true' : 'false');
				} }, [ icon(cat.name), E('span', {}, _(cat.title)), E('span', { 'class': 'am-chev' }) ]);
			var sub = E('ul', { 'class': 'am-sub' }, subs.map(function(page) {
				var active = catActive && path[2] === page.name;
				return E('li', { 'class': active ? 'am-active' : '' },
					E('a', { 'href': L.url(rootName, cat.name, page.name) }, _(page.title)));
			}));
			li.appendChild(head);
			li.appendChild(sub);
			ul.appendChild(li);
		});

		side.appendChild(ul);
		var act = side.querySelector('.am-sub .am-active');
		if (act && act.scrollIntoView) act.scrollIntoView({ block: 'nearest' });
	},

	/* tabs for pages that have sub-pages (e.g. System > Administration) */
	renderTabs: function(tree, path) {
		if (path.length < 3) return;
		var node = tree, url = '';
		for (var i = 0; i < 3 && node; i++) {
			node = node.children ? node.children[path[i]] : null;
			url += (url ? '/' : '') + path[i];
		}
		if (!node) return;

		var container = document.getElementById('tabmenu');
		if (!container) {
			var mc = document.getElementById('maincontent');
			if (!mc) return;
			container = E('div', { 'id': 'tabmenu', 'style': 'display:none' });
			mc.insertBefore(container, mc.firstChild);
		}
		this.tabLevel(container, node, url, 3, path);
	},

	tabLevel: function(container, node, url, depth, path) {
		var self = this, children = ui.menu.getChildren(node), active = null;
		if (!children.length) return;
		var ul = E('ul', { 'class': 'tabs' });
		children.forEach(function(ch) {
			var isActive = (path[depth] === ch.name);
			ul.appendChild(E('li', { 'class': 'tabmenu-item-' + ch.name + (isActive ? ' active' : '') },
				E('a', { 'href': L.url(url, ch.name) }, _(ch.title))));
			if (isActive) active = ch;
		});
		container.appendChild(ul);
		container.style.display = '';
		if (active) this.tabLevel(container, active, url + '/' + active.name, depth + 1, path);
	}
});
