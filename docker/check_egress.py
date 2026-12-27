"""Run in the guarded container as appuser; no application credentials needed."""

import socket
import sys
import urllib.request
from pathlib import Path

failures = []


def check(label, condition):
    print(f"[{'PASS' if condition else 'FAIL'}] {label}")
    if not condition:
        failures.append(label)


# Check the actual app process, not docker exec's separate process.
status = dict(line.split(':', 1) for line in Path('/proc/1/status').read_text().splitlines() if ':' in line)
check('App PID 1 is non-root', status['Uid'].split()[0] != '0')
check(
    'App has no effective or bounding capabilities',
    int(status['CapEff'], 16) == 0 and int(status['CapBnd'], 16) == 0,
)
check('App cannot gain privileges', status['NoNewPrivs'].strip() == '1')

# A real listening socket makes a failed loopback connection meaningful.
with socket.socket() as listener:
    listener.bind(('127.0.0.1', 0))
    listener.listen(1)
    try:
        with socket.create_connection(listener.getsockname(), timeout=3):
            blocked = False
    except OSError:
        blocked = True
    check('New loopback connections blocked despite listening socket', blocked)

try:
    socket.getaddrinfo('example.com', 443, socket.AF_INET, socket.SOCK_STREAM)
    check('Public DNS resolution', True)
except OSError:
    check('Public DNS resolution', False)

try:
    # Test a minimal public HTTPS request, without proxy environment variables.
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open('https://example.com/', timeout=12) as response:
        check('Public HTTPS request', response.status == 200)
except Exception as exc:
    print(f'  {type(exc).__name__}: {exc}')
    check('Public HTTPS request', False)

print('Guard checks passed.' if not failures else 'Guard checks failed; keep public access disabled.')
sys.exit(bool(failures))
