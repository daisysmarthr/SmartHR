#!/bin/bash
# Endpoint tests against php -S with dev-mode outbox. Usage: PHP_BIN=/path/to/php tests/php-endpoints.sh
set -u
cd "$(dirname "$0")/.."
PHP_BIN=${PHP_BIN:-php}
PORT=8890
BASE="http://localhost:$PORT"

node build.mjs >/dev/null
cp php/config.local.php dist/php/config.local.php
rm -rf dist/php/outbox
rm -f "${TMPDIR:-/tmp}"/smarthr-rl-* /tmp/smarthr-rl-* 2>/dev/null

$PHP_BIN -S localhost:$PORT -t dist >/dev/null 2>&1 &
PHP_PID=$!
trap "kill $PHP_PID 2>/dev/null" EXIT
sleep 1

PASS=0; FAIL=0
check() { # name expected actual
  if [ "$2" = "$3" ]; then PASS=$((PASS+1)); else FAIL=$((FAIL+1)); echo "FAIL: $1 (expected $2, got $3)"; fi
}

OLD_TS=$(( $(date +%s) * 1000 - 60000 ))

# 1. GET is rejected
check "GET rejected" "405" "$(curl -s -o /dev/null -w '%{http_code}' $BASE/php/contact.php)"

# 2. valid contact submission
CODE=$(curl -s -o /tmp/resp.json -w '%{http_code}' -X POST $BASE/php/contact.php \
  -F name="Test Person" -F email="test@example.com" -F company="Acme" -F industry="F&B" \
  -F companySize="11-50" -F challenge="recruitment" -F message="Hello there" \
  -F website="" -F consent="yes" -F startedAt="$OLD_TS")
check "contact valid: 200" "200" "$CODE"
check "contact valid: ok json" '{"ok":true}' "$(cat /tmp/resp.json)"
sleep 1
check "contact outbox written" "1" "$(ls dist/php/outbox/*.html 2>/dev/null | wc -l | tr -d ' ')"
grep -q "Test Person" dist/php/outbox/*.html && grep -q "Acme" dist/php/outbox/*.html
check "outbox contains fields" "0" "$?"

# 3. missing email -> 400 with field error
CODE=$(curl -s -o /tmp/resp.json -w '%{http_code}' -X POST $BASE/php/contact.php \
  -F name="X" -F company="Y" -F challenge="other" -F message="Z" -F website="" -F consent="yes" -F startedAt="$OLD_TS")
check "missing email: 400" "400" "$CODE"
grep -q '"email"' /tmp/resp.json; check "email error named" "0" "$?"

# 4. honeypot filled -> 200 ok but NO new outbox file
BEFORE=$(ls dist/php/outbox/*.html | wc -l | tr -d ' ')
CODE=$(curl -s -o /dev/null -w '%{http_code}' -X POST $BASE/php/contact.php \
  -F name="Bot" -F email="bot@example.com" -F company="B" -F challenge="other" -F message="spam" \
  -F website="http://spam" -F startedAt="$OLD_TS")
check "honeypot: 200" "200" "$CODE"
check "honeypot: no email sent" "$BEFORE" "$(ls dist/php/outbox/*.html | wc -l | tr -d ' ')"

# 5. too-fast submission rejected
CODE=$(curl -s -o /dev/null -w '%{http_code}' -X POST $BASE/php/contact.php \
  -F name="X" -F email="x@example.com" -F company="Y" -F challenge="other" -F message="Z" \
  -F website="" -F consent="yes" -F startedAt="$(( $(date +%s) * 1000 ))")
check "time-trap: 400" "400" "$CODE"

# 5b. missing consent -> 400
CODE=$(curl -s -o /tmp/resp.json -w '%{http_code}' -X POST $BASE/php/contact.php \
  -F name="X" -F email="x@example.com" -F company="Y" -F challenge="other" -F message="Z" \
  -F website="" -F startedAt="$OLD_TS")
check "missing consent: 400" "400" "$CODE"
grep -q '"consent"' /tmp/resp.json; check "consent error named" "0" "$?"

# 6. valid resume upload (PDF)
printf '%%PDF-1.4 fake pdf content' > /tmp/test-resume.pdf
CODE=$(curl -s -o /tmp/resp.json -w '%{http_code}' -X POST $BASE/php/resume.php \
  -F name="Jane Doe" -F email="jane@example.com" -F phone="+60123456789" -F role="HR Manager" \
  -F experience="6-10" -F message="" -F website="" -F consent="yes" -F startedAt="$OLD_TS" \
  -F resume=@/tmp/test-resume.pdf)
check "resume valid: 200" "200" "$CODE"
grep -q "attachment: resume-jane-doe.pdf" dist/php/outbox/*.html; check "attachment noted" "0" "$?"

# 7. oversized file -> 400
mkfile -n 6m /tmp/big.pdf 2>/dev/null || dd if=/dev/zero of=/tmp/big.pdf bs=1m count=6 2>/dev/null
CODE=$(curl -s -o /dev/null -w '%{http_code}' -X POST $BASE/php/resume.php \
  -F name="J" -F email="j@example.com" -F phone="1" -F role="R" -F experience="0-2" \
  -F website="" -F consent="yes" -F startedAt="$OLD_TS" -F resume=@/tmp/big.pdf)
check "oversize resume: 400" "400" "$CODE"

# 8. wrong MIME (.exe bytes renamed .pdf) -> 400
printf 'MZ\x90\x00\x03fake exe' > /tmp/fake.pdf
CODE=$(curl -s -o /dev/null -w '%{http_code}' -X POST $BASE/php/resume.php \
  -F name="J" -F email="j@example.com" -F phone="1" -F role="R" -F experience="0-2" \
  -F website="" -F consent="yes" -F startedAt="$OLD_TS" -F resume=@/tmp/fake.pdf)
check "wrong-mime resume: 400" "400" "$CODE"

rm -f dist/php/config.local.php; rm -rf dist/php/outbox
echo "---"
echo "PASS: $PASS  FAIL: $FAIL"
echo "NOTE (manual, post-deploy on Apache): GET /php/lib/mailer.php must return 403."
[ $FAIL -eq 0 ]
