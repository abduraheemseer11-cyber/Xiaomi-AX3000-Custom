#!/usr/bin/env python3
"""Static + behavioural checks that need no router. Run: python3 tests/test_static.py"""
import hashlib, json, os, re, shutil, stat, subprocess, sys, tempfile, unittest

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
FILES = os.path.join(ROOT, 'files')
def rd(*p): return open(os.path.join(ROOT, *p), encoding='utf-8').read()
def walk(base, exts):
    for d, _, fs in os.walk(base):
        for f in fs:
            if f.endswith(exts): yield os.path.join(d, f)

class Structure(unittest.TestCase):
    def test_required_files(self):
        for p in ['.github/workflows/build.yml', 'README.md', 'packages.txt', 'packages-optional.txt', 'build.env',
                  'theme/skin.css', 'theme/menu-bootstrap.js', 'scripts/prepare-theme.sh', 'scripts/resolve-packages.sh',
                  'branding/logo-original.png', 'files/www/luci-static/almakhdhi/logo-original.png',
                  'files/www/luci-static/resources/view/almakhdhi/dashboard.js',
                  'files/www/luci-static/resources/view/almakhdhi/quicksetup.js']:
            self.assertTrue(os.path.exists(os.path.join(ROOT, p)), p)

    def test_logo_is_the_original_file(self):
        h = lambda p: hashlib.sha256(open(os.path.join(ROOT, p), 'rb').read()).hexdigest()
        self.assertEqual(h('branding/logo-original.png'), h('files/www/luci-static/almakhdhi/logo-original.png'))
        from_header = open(os.path.join(ROOT, 'branding/logo-original.png'), 'rb').read(8)
        self.assertEqual(from_header, b'\x89PNG\r\n\x1a\n')

    def test_json_valid(self):
        for p in walk(FILES, ('.json',)): json.load(open(p))

    def test_menu_views_exist_and_acl_referenced(self):
        menu = json.load(open(os.path.join(FILES, 'usr/share/luci/menu.d/luci-app-almakhdhi.json')))
        for k, v in menu.items():
            if v['action']['type'] == 'view':
                self.assertTrue(os.path.exists(os.path.join(FILES, 'www/luci-static/resources/view', v['action']['path'] + '.js')), k)
            for acl in v.get('depends', {}).get('acl', []):
                self.assertIn(acl, json.load(open(os.path.join(FILES, 'usr/share/rpcd/acl.d/luci-app-almakhdhi.json'))))

    def test_acl_covers_ubus_calls_and_files(self):
        acl = json.load(open(os.path.join(FILES, 'usr/share/rpcd/acl.d/luci-app-almakhdhi.json')))['luci-app-almakhdhi']
        allowed = {}
        for sect in ('read', 'write'):
            for obj, meths in acl[sect].get('ubus', {}).items(): allowed.setdefault(obj, set()).update(meths)
        srcs = [os.path.join(FILES, 'www/luci-static/resources/view/almakhdhi', f) for f in ('dashboard.js', 'quicksetup.js')]
        srcs.append(os.path.join(ROOT, 'theme/menu-bootstrap.js'))
        for p in srcs:
            for m in re.finditer(r"rpc\.declare\(\{\s*object:\s*'([^']+)',\s*method:\s*'([^']+)'", open(p).read()):
                self.assertIn(m.group(2), allowed.get(m.group(1), set()), '%s %s.%s' % (os.path.basename(p), m.group(1), m.group(2)))
        text = ''.join(open(p).read() for p in srcs)
        files_acl = {}
        for sect, mode in (('read', 'read'), ('write', 'exec')):
            files_acl.update({k: v for k, v in acl[sect].get('file', {}).items()})
        for m in re.finditer(r"fs\.(?:read|exec)\('([^']+)'", text) :
            path = m.group(1); import fnmatch
            self.assertTrue(any(fnmatch.fnmatch(path, g) for g in files_acl), 'file ACL missing for ' + path)
        for m in re.finditer(r"readFile\('([^']+)'\)", text):
            import fnmatch
            self.assertTrue(any(fnmatch.fnmatch(m.group(1), g) for g in files_acl), 'file ACL missing for ' + m.group(1))
        for cfg in ('network', 'wireless', 'luci'):
            self.assertIn(cfg, acl['write']['uci'])

    def test_shell_scripts_syntax(self):
        scripts = [os.path.join(ROOT, 'scripts', f) for f in os.listdir(os.path.join(ROOT, 'scripts'))]
        scripts += [os.path.join(FILES, 'etc/uci-defaults', f) for f in os.listdir(os.path.join(FILES, 'etc/uci-defaults'))]
        for s in scripts:
            r = subprocess.run(['sh', '-n', s], capture_output=True, text=True)
            self.assertEqual(r.returncode, 0, s + r.stderr)
        for f in os.listdir(os.path.join(FILES, 'etc/uci-defaults')):
            self.assertTrue(os.stat(os.path.join(FILES, 'etc/uci-defaults', f)).st_mode & stat.S_IXUSR, f + ' must be executable')

    def test_css_balanced_and_rtl_safe(self):
        css = rd('theme/skin.css')
        self.assertEqual(css.count('{'), css.count('}'))
        self.assertEqual(css.count('/*'), css.count('*/'))
        self.assertIn('prefers-color-scheme: dark', css)
        self.assertIn('max-width: 900px', css)
        self.assertRegex(css, r'html:lang\(ar\)')
        self.assertNotRegex(css, r'(margin|padding)-(left|right)\s*:', 'use logical properties for RTL')

    def test_no_browser_storage_abuse_or_node(self):
        for p in list(walk(FILES, ('.js',))) + [os.path.join(ROOT, 'theme/menu-bootstrap.js')]:
            self.assertNotIn('require(', open(p).read().replace("'require ", ''), p)

class Packages(unittest.TestCase):
    def names(self, f):
        return [l.split('#')[0].strip() for l in rd(f).splitlines() if l.split('#')[0].strip()]
    def test_required(self):
        req = self.names('packages.txt')
        for p in ('luci', 'luci-ssl', 'luci-i18n-base-ar', 'luci-theme-bootstrap'): self.assertIn(p, req)
    def test_nothing_heavy(self):
        allp = self.names('packages.txt') + self.names('packages-optional.txt')
        for bad in ('node', 'nodejs', 'npm', 'python3', 'luci-app-openvpn'):
            self.assertFalse([p for p in allp if p.startswith(bad)], bad)
        self.assertLess(len(allp), 15)

class Workflow(unittest.TestCase):
    def test_workflow(self):
        import yaml
        wf = yaml.safe_load(rd('.github/workflows/build.yml'))
        self.assertIn('build', wf['jobs']); self.assertIn('test', wf['jobs'])
        trig = wf.get(True) or wf.get('on')
        self.assertIn('workflow_dispatch', trig)
        text = rd('.github/workflows/build.yml')
        for needle in ('sha256sum -c', 'scripts/prepare-theme.sh', 'scripts/resolve-packages.sh', 'FILES=', 'DISABLED_SERVICES', 'upload-artifact', 'make -C "$IB_DIR" image'):
            self.assertIn(needle, text)

class Defaults(unittest.TestCase):
    """Run the real uci-defaults scripts against a fake uci with a stock-like fixture."""
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        bindir = os.path.join(self.tmp, 'bin'); os.mkdir(bindir)
        shutil.copy(os.path.join(ROOT, 'tests/fake_uci.py'), os.path.join(bindir, 'uci'))
        os.chmod(os.path.join(bindir, 'uci'), 0o755)
        open(os.path.join(bindir, 'wifi'), 'w').write('#!/bin/sh\nexit 0\n'); os.chmod(os.path.join(bindir, 'wifi'), 0o755)
        self.db = os.path.join(self.tmp, 'db.json')
        S = lambda t, **o: dict({'.type': t}, **o)
        db = {
          'system': {'cfg01': S('system', hostname='OpenWrt')},
          'network': {'lan': S('interface', proto='static', ipaddr='192.168.1.1', netmask='255.255.255.0')},
          'dhcp': {'lan': S('dhcp', interface='lan', start='100')},
          'firewall': {'z_lan': S('zone', name='lan', input='ACCEPT'), 'z_wan': S('zone', name='wan', input='REJECT')},
          'uhttpd': {'main': S('uhttpd', listen_http=['0.0.0.0:80', '[::]:80', '0.0.0.0:8080'], listen_https=['0.0.0.0:443', '0.0.0.0:8443'], redirect_https='1')},
          'wireless': {
            'radio0': S('wifi-device', band='2g', channel='1', htmode='HE20', disabled='1'),
            'default_radio0': S('wifi-iface', device='radio0', mode='ap', network='lan', ssid='OpenWrt', encryption='psk2', key='oldoldold'),
            'radio1': S('wifi-device', band='5g', channel='149', htmode='HE80'),
          },
          '_order': {'system': ['cfg01'], 'network': ['lan'], 'dhcp': ['lan'], 'firewall': ['z_lan', 'z_wan'], 'uhttpd': ['main'],
                     'wireless': ['radio0', 'default_radio0', 'radio1']},
        }
        json.dump(db, open(self.db, 'w'))
        self.env = dict(os.environ, PATH=bindir + os.pathsep + os.environ['PATH'], FAKE_UCI_DB=self.db)
    def tearDown(self): shutil.rmtree(self.tmp)
    def run_script(self, name):
        s = os.path.join(FILES, 'etc/uci-defaults', name)
        # redirect the retry-counter file into the temp dir
        src = open(s).read().replace('/etc/.almakhdhi_wifi_tries', os.path.join(self.tmp, 'tries')).replace('[ -s /etc/config/wireless ] ||', 'true ||')
        p = os.path.join(self.tmp, name); open(p, 'w').write(src)
        return subprocess.run(['sh', p], env=self.env, capture_output=True, text=True)
    def load(self): return json.load(open(self.db))

    def test_system_defaults(self):
        self.assertEqual(self.run_script('90-almakhdhi-system').returncode, 0)
        d = self.load()
        self.assertEqual(d['system']['cfg01']['hostname'], 'AbduRaheem')
        self.assertEqual(d['network']['lan']['ipaddr'], '192.168.1.20')
        self.assertEqual(d['network']['lan']['netmask'], '255.255.255.0')
        l = d['dhcp']['lan']
        self.assertEqual((l['ignore'], l['dhcpv4'], l['dhcpv6'], l['ra'], l['ndp']), ('1', 'disabled', 'disabled', 'disabled', 'disabled'))

    def test_wireless_defaults(self):
        r = self.run_script('91-almakhdhi-wireless'); self.assertEqual(r.returncode, 0, r.stderr)
        w = self.load()['wireless']
        self.assertEqual((w['radio0']['channel'], w['radio0']['htmode'], w['radio0']['txpower'], w['radio0']['disabled']), ('6', 'HE20', '40', '0'))
        self.assertEqual((w['radio1']['channel'], w['radio1']['htmode'], w['radio1']['txpower']), ('36', 'HE40', '40'))
        i0 = w['default_radio0']
        self.assertEqual((i0['ssid'], i0['encryption']), ('AbduRaheem_2G', 'none')); self.assertNotIn('key', i0)
        new = [v for k, v in w.items() if v['.type'] == 'wifi-iface' and v.get('device') == 'radio1']
        self.assertEqual(len(new), 1, 'iface for 5G is created when missing')
        self.assertEqual((new[0]['ssid'], new[0]['encryption'], new[0]['network'], new[0]['mode']), ('ABDURAHEEM_5G', 'none', 'lan', 'ap'))

    def test_wireless_retries_when_no_radio(self):
        d = self.load(); d['wireless'] = {}; d['_order']['wireless'] = []; json.dump(d, open(self.db, 'w'))
        self.assertEqual(self.run_script('91-almakhdhi-wireless').returncode, 1, 'must keep script for retry')

    def test_ports_only_80_443(self):
        self.assertEqual(self.run_script('92-almakhdhi-ports').returncode, 0)
        d = self.load()
        self.assertEqual(sorted(d['uhttpd']['main']['listen_http']), ['0.0.0.0:80', '[::]:80'])
        self.assertEqual(sorted(d['uhttpd']['main']['listen_https']), ['0.0.0.0:443', '[::]:443'])
        self.assertEqual(d['firewall']['z_lan']['input'], 'REJECT'); self.assertEqual(d['firewall']['z_wan']['input'], 'REJECT')
        rules = [v for v in d['firewall'].values() if v['.type'] == 'rule']
        self.assertEqual(sorted(r.get('dest_port', r['proto']) for r in rules), ['443', '80', 'icmp'])
        for r in rules: self.assertEqual((r['src'], r['target']), ('lan', 'ACCEPT'))

    def test_only_expected_ports_in_repo(self):
        text = ''.join(rd('files/etc/uci-defaults/' + f) for f in os.listdir(os.path.join(FILES, 'etc/uci-defaults')))
        ports = set(re.findall(r'(?:0\.0\.0\.0|\[::\]):(\d+)', text)) | set(re.findall(r"dest_port'?\s*=?\s*'?(\d+)", text))
        self.assertLessEqual(ports, {'80', '443'})
        self.assertIn('DISABLED_SERVICES=dropbear', rd('build.env'))

if __name__ == '__main__':
    unittest.main(verbosity=2)
