#!/bin/sh
# Fail closed: never start the app when a required firewall command fails.
set -eu
if [ "$(id -u)" != 0 ]; then
    echo 'Firewall initialization requires root at startup.' >&2
    exit 1
fi
if ! grep -Eq '^nameserver[[:space:]]+127\.0\.0\.11([[:space:]]|$)' /etc/resolv.conf; then
    echo 'Use the dedicated Docker bridge network (embedded DNS 127.0.0.11 required).' >&2
    exit 1
fi
# The container has its own network namespace. Do not use --network host.
# The default policies are applied first, before allowing necessary traffic.
ip6tables -w -P OUTPUT DROP
ip6tables -w -F OUTPUT
ip6tables -w -A OUTPUT -m conntrack --ctstate ESTABLISHED,RELATED --ctdir REPLY -j ACCEPT
iptables -w -P OUTPUT DROP
iptables -w -F OUTPUT
# Replies to incoming API connections, including Docker port publishing.
iptables -w -A OUTPUT -m conntrack --ctstate ESTABLISHED,RELATED --ctdir REPLY -j ACCEPT
# Docker's embedded DNS uses NAT to translate port 53. Match the original port.
for proto in udp tcp; do
    iptables -w -A OUTPUT -p "$proto" -d 127.0.0.11 -m conntrack --ctorigdst 127.0.0.11 --ctorigdstport 53 -j ACCEPT
done
# Permit only the two configured public upstream DNS resolvers if Docker forwards
# DNS queries inside this namespace. Do not allow private upstream DNS access.
for dns in 1.1.1.1 8.8.8.8; do
    for proto in udp tcp; do
        iptables -w -A OUTPUT -p "$proto" -d "$dns" --dport 53 -j ACCEPT
    done
done
# Refuse private, link-local, carrier-grade NAT, loopback, special-use and multicast addresses.
for net in 0.0.0.0/8 10.0.0.0/8 100.64.0.0/10 127.0.0.0/8 169.254.0.0/16 172.16.0.0/12 192.0.0.0/24 192.0.2.0/24 192.88.99.0/24 192.168.0.0/16 198.18.0.0/15 198.51.100.0/24 203.0.113.0/24 224.0.0.0/4 240.0.0.0/4; do
    iptables -w -A OUTPUT -d "$net" -j REJECT
done
# Only public IPv4 HTTP(S) connections are needed for current media sources.
iptables -w -A OUTPUT -p tcp -m multiport --dports 80,443 -j ACCEPT
iptables -w -A OUTPUT -j REJECT
export HOME=/home/appuser USER=appuser LOGNAME=appuser
printf '%s\n' 'VideoGrab outbound firewall configured. Dropping startup privileges.'
exec setpriv --reuid=appuser --regid=appuser --init-groups --inh-caps=-all --ambient-caps=-all --bounding-set=-all --no-new-privs "$@"
