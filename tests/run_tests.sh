#!/bin/sh
# Runs every test that does not need a router. Exit code != 0 on any failure.
cd "$(dirname "$0")/.." || exit 1
rc=0
echo "== JavaScript syntax (LuCI modules compiled as function bodies) =="
if command -v node >/dev/null 2>&1; then
	for f in $(find files theme -name '*.js'); do
		node -e "new Function(require('fs').readFileSync(process.argv[1],'utf8'))" "$f" && echo "ok  $f" || { echo "FAIL $f"; rc=1; }
	done
	echo "== Unit tests (validation + i18n) =="
	node tests/test_validate.js || rc=1
else
	echo "node not found - JS tests SKIPPED"; rc=1
fi
echo "== Static / behavioural tests =="
python3 -W ignore tests/test_static.py || rc=1
[ $rc -eq 0 ] && echo "ALL TESTS PASSED" || echo "TESTS FAILED"
exit $rc
