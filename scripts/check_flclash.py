"""Check generated FlClash scripts and upstream lists without starting a proxy."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import ipaddress
import json
from pathlib import Path
import re
import subprocess
import tempfile
import time
import urllib.request

import yaml

from check_rule_scope import combined
import geosite_health

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ("flclash-single.js", "flclash-mobile.js")
SAMPLE = {"proxies": [{"type": "direct", "name": k + " Test"} for k in "HK JP SG TW US DE JP2".split()],
          "dns": {"enable": True}}
NODE = """
const vm = require('node:vm'), fs = require('node:fs');
const ctx = vm.createContext({});
let source = fs.readFileSync(process.argv[1], 'utf8');
if (process.argv[2] === 'static') source = source.replace('SHARE_REGION_PROBES = true', 'SHARE_REGION_PROBES = false');
vm.runInContext(source, ctx);
console.log(JSON.stringify(ctx.main(JSON.parse(fs.readFileSync(0, 'utf8')))));
"""


def generate(script, sample=None, shared=True):
    return json.loads(subprocess.check_output(
        ["node", "-e", NODE, str(ROOT / script), "shared" if shared else "static"],
        input=json.dumps(SAMPLE if sample is None else sample).encode(), timeout=15))


def sources(config):
    urls = {name: p["url"] for name, p in config["rule-providers"].items()}
    for name in ("Apple", "Global"):
        urls[name + "_Classical"] = urls[name][:-5] + "_Classical.yaml"
    urls["geosite.dat"] = config["geox-url"]["geosite"]
    for key in ("mmdb", "asn"):
        urls[("geoip.metadb" if key == "mmdb" else "asn.mmdb")] = config["geox-url"][key]
    return urls


def validate_mmdb(data):
    # MaxMind metadata starts within the last 128 KiB of the database.
    marker = bytes.fromhex("abcdef") + b"MaxMind.com"
    _, found, metadata = data[-131072:].rpartition(marker)
    if not found or b"database_type" not in metadata or b"node_count" not in metadata:
        raise ValueError("missing MaxMind DB metadata")


def fetch(url):
    request = urllib.request.Request(url, headers={"User-Agent": "FlClash/0.9.7 rule-health"})
    limit = 64 * 1024 * 1024
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request, timeout=25) as response:
                data = response.read(limit + 1)
            if len(data) > limit:
                raise ValueError("over 64 MiB")
            return data
        except OSError:
            if attempt == 2:
                raise
            time.sleep(1 + attempt)


def parse(data, fmt, behavior):
    if fmt == "yaml":
        obj = yaml.load(data, Loader=getattr(yaml, "CSafeLoader", yaml.SafeLoader))
        rows = obj.get("payload") if isinstance(obj, dict) else None
    elif fmt == "text":
        rows = [v for line in data.decode("utf-8-sig").splitlines()
                if (v := line.strip()) and not v.startswith(("#", "//"))]
    else:
        raise ValueError("unknown format")
    if not isinstance(rows, list) or not rows:
        raise ValueError("missing or empty payload")
    for row in rows:
        if not isinstance(row, str) or not row.strip():
            raise ValueError("invalid entry")
        if behavior == "domain":
            if not re.fullmatch(r"[\w.+*-]+", row) or not any(c.isalnum() for c in row):
                raise ValueError("invalid domain: " + row[:80])
        elif behavior == "classical":
            key, _, value = row.partition(",")
            target, _, option = value.partition(",")
            if not target.strip() or option not in ("", "no-resolve") or key not in {
                "DOMAIN", "DOMAIN-SUFFIX", "DOMAIN-KEYWORD", "IP-CIDR", "IP-CIDR6",
                "PROCESS-NAME", "IP-ASN"
            }:
                raise ValueError("unexpected classical rule: " + row[:80])
            if key in ("IP-CIDR", "IP-CIDR6"):
                ipaddress.ip_network(target, strict=False)
            if key == "IP-ASN" and not target.isdecimal():
                raise ValueError("invalid ASN")
        else:
            raise ValueError("unknown behavior")
    return set(rows)


def domain_matches(pattern, host):
    """Domain-set syntax: +. includes the apex; . requires a child; * is one label."""
    pattern = pattern.lower().rstrip(".")
    labels = host.lower().rstrip(".").split(".")
    suffix = pattern.startswith(("+.", "."))
    parts = pattern.removeprefix("+.").removeprefix(".").split(".")
    extra = len(labels) - len(parts)
    if extra < 0 or (not suffix and extra) or (pattern.startswith(".") and not extra):
        return False
    return all(p == "*" or p == label for p, label in zip(parts, labels[extra:]))


def check_tiktok(rows):
    # Probe domains are assertions only, never injected into the routing config.
    def covered(host):
        return any(domain_matches(pattern, host) for pattern in rows)

    issues = []
    for host in ("www.tiktok.com", "video.tiktokcdn.com"):
        if not covered(host):
            issues.append("TikTok missing: " + host)
    for host in ("capcut.com", "trae.ai", "marscode.com", "trae-api-sg.mchost.guru"):
        if covered(host) or covered("www." + host):
            issues.append("TikTok scope expanded: " + host)
    return issues


def check_counts(actual, baseline):
    issues = []
    for name in sorted(actual.keys() | baseline.keys()):
        n, old = actual.get(name, 0), baseline.get(name, 0)
        if not old or not n or n <= old * 0.8:
            issues.append(f"{name}: {old} -> {n}, review required")
    return issues


def verify_membership(doc, expected, shared):
    """Validate the actual recipe output, not just the provider names in group.use."""
    if doc.get("proxies") != SAMPLE["proxies"]:
        raise ValueError("top-level node list changed: GLOBAL or fixed exits at risk")
    pools = doc.get("proxy-providers", {})
    wanted = expected.get("proxy-providers", {})
    order = ["FlClash-" + k for k in ("HK", "JP", "SG", "US", "TW")] if shared else []
    if set(pools) != set(order) or set(wanted) != set(order):
        raise ValueError("unexpected provider names")
    if not shared:
        return
    groups = {g["name"]: g for g in doc["proxy-groups"]}
    for name in ("Auto", "Fallback", "HK", "JP", "SG", "US", "TW"):
        use = order if name in ("Auto", "Fallback") else ["FlClash-" + name]
        if groups[name].get("use") != use or groups[name].get("proxies"):
            raise ValueError(f"{name}: invalid or duplicated membership")
    for key in order:
        pool = pools[key]
        if pool.get("type") != "inline" or pool.get("payload") != wanted[key]["payload"]:
            raise ValueError(f"{key}: invalid inline payload or order")
        check = pool.get("health-check", {})
        for field in ("enable", "url", "interval", "timeout", "lazy", "expected-status"):
            if check.get(field) != wanted[key]["health-check"][field]:
                raise ValueError(f"{key}: health-check.{field} changed")


def kernel_check(exe, script, shared=False):
    with tempfile.TemporaryDirectory() as folder:
        home = Path(folder)
        (home / "subscription.yaml").write_text(json.dumps(SAMPLE), encoding="utf8")
        source = (ROOT / script).read_bytes()
        if not shared:
            source = source.replace(b"SHARE_REGION_PROBES = true", b"SHARE_REGION_PROBES = false")
        (home / "script.js").write_bytes(source)
        recipe = home / "recipe.yaml"
        # FlClash can add these AFTER JS. Both must resolve a node, not just a group.
        fixed_rule = "DOMAIN,example.test,JP Test"
        recipe.write_text(json.dumps({"compose": {
            "source": {"path": "subscription.yaml", "inbounds": False, "system": False},
            "script": "script.js",
            "patch": [
                {"op": "prepend", "path": "/rules", "value": [fixed_rule]},
                {"op": "replace", "path": "/mesh", "value": {
                    "tailscale": {"enable": True, "dialer-proxy": "JP Test"}}},
            ],
        }}), encoding="utf8")
        cmd = [str(exe), "-t", "-c", str(recipe), "--document"]
        if script == "flclash-mobile.js":
            cmd.append("--android")
        result = subprocess.run(cmd, capture_output=True, cwd=home, timeout=30)
        try:
            report = json.loads(result.stdout)
        except json.JSONDecodeError as error:
            raise ValueError(f"core exit {result.returncode}: {result.stderr.decode(errors='replace')[:300]}") from error
        if result.returncode or report.get("warnings"):
            raise ValueError(str(report.get("error") or report.get("warnings"))[:300])
        doc = report["document"]
        if isinstance(doc, str):
            doc = yaml.safe_load(doc)
        expected = generate(script, shared=shared)
        groups = {g["name"]: g for g in doc["proxy-groups"]}
        for name in ("Auto", "HK", "JP", "SG", "US", "TW", "Fallback"):
            wanted = next(g for g in expected["proxy-groups"] if g["name"] == name)
            for key in ("type", "proxies", "use", "interval", "timeout", "tolerance", "max-failed-times"):
                if key in wanted and groups[name].get(key) != wanted[key]:
                    raise ValueError(f"Concord changed {name}.{key}")
        if doc["dns"].get("prefer-h3", False) != expected["dns"]["prefer-h3"]:
            raise ValueError("Concord changed DoH preference")
        verify_membership(doc, expected, shared)
        if doc.get("mesh", {}).get("tailscale", {}).get("dialer-proxy") != "JP Test":
            raise ValueError("lost post-script Tailscale exit")
        if doc["rules"] != [fixed_rule, *expected["rules"]] or sources(doc) != sources(expected):
            raise ValueError("Concord and Node differ on routes or sources")
        print(script, "shared" if shared else "static", "Concord OK", len(expected["rules"]), "rules + fixed exits")


def check_upstream(config, urls, names, online, snapshot):
    issues, lists, sizes = [], {}, {}
    with ThreadPoolExecutor(6) as pool:
        tasks = {key: pool.submit(fetch, url) if online else
                 pool.submit((snapshot / key).read_bytes) for key, url in urls.items()}
        for key, future in tasks.items():
            try:
                data = future.result()
                if key in ("geoip.metadb", "asn.mmdb"):
                    validate_mmdb(data)
                    print(key, "metadata found")
                    continue
                if key == "geosite.dat":
                    geo = geosite_health.counts(data, names)
                    sizes.update({"geo:" + k: n for k, n in geo.items()})
                    continue
                item = config["rule-providers"].get(key, {"format": "yaml", "behavior": "classical"})
                rows = parse(data, item["format"], item["behavior"])
                lists[key] = rows
                sizes[key] = len(rows)
                if "payload" in item and set(item["payload"]) != rows:
                    issues.append(key + ": bootstrap differs from upstream")
            except Exception as error:
                issues.append(f"{key}: {str(error)[:180]}")
    for name in ("Apple", "Global"):
        if {name, name+"Domain", name+"_Classical"} <= lists.keys():
            if combined(lists[name+"Domain"], lists[name]) != lists[name+"_Classical"]:
                issues.append(name + ": split lists differ from full upstream")
    if "TikTok" in lists:
        issues.extend(check_tiktok(lists["TikTok"]))
    baseline = json.loads((ROOT / "scripts/rule_counts.json").read_bytes())
    issues.extend(check_counts(sizes, baseline))
    print("Checked", len(lists), "lists including two references;", len(names), "GeoSite categories")
    return issues


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--online", action="store_true")
    mode.add_argument("--core-only", action="store_true", help="skip public downloads")
    mode.add_argument("--snapshot", type=Path, help="files named by provider, plus *_Classical, geosite.dat, geoip.metadb and asn.mmdb")
    parser.add_argument("--core", type=Path, help="optional FlClashCore.exe or concord")
    parser.add_argument("--geo", action="append", type=Path, default=[], help="additional local GEOSITE.dat")
    args = parser.parse_args()
    if args.core_only and not args.core:
        parser.error("--core-only requires --core")
    configs = [generate(script) for script in SCRIPTS]
    config = configs[0]
    urls = sources(config)
    names = set().union(*(geosite_health.required(c) for c in configs))
    if sources(configs[1]) != urls or any(
        {k: p.get(k) for k in ("format", "behavior", "payload")} !=
        {k: configs[1]["rule-providers"][name].get(k) for k in ("format", "behavior", "payload")}
        for name, p in config["rule-providers"].items()
    ):
        raise SystemExit("desktop and mobile source contracts differ")
    issues = []
    if not args.core_only:
        issues.extend(check_upstream(config, urls, names, args.online, args.snapshot))
    for path in args.geo:
        local = geosite_health.counts(path.read_bytes(), names)
        missing = sorted(k for k, n in local.items() if not n)
        if missing:
            issues.append(f"{path.name} missing: {missing}")
        else:
            print(path.name, "all categories present")
    if args.core:
        for script in SCRIPTS:
            try:
                kernel_check(args.core.resolve(), script)
                kernel_check(args.core.resolve(), script, shared=True)
            except Exception as error:
                issues.append(f"{script}: {error}")
    if issues:
        raise SystemExit("\n".join(issues))
    print("OK")


if __name__ == "__main__":
    main()
