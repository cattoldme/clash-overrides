"""Report cross-target route overlaps on concrete samples; not a Concord emulator."""
import argparse
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
import tempfile
import ipaddress
import json
from pathlib import Path

from check_flclash import fetch, generate, parse, SCRIPTS
from geosite_health import fields


def geo_rows(data, wanted):
    for tag, group in fields(data):
        if tag != 1:
            continue
        name = next((v.decode().lower() for k, v in fields(group) if k == 1), "")
        if name not in {k.split("@")[0] for k in wanted}:
            continue
        for key, domain in fields(group):
            if key != 2:
                continue
            items = list(fields(domain))
            kind = next((v for k, v in items if k == 1), 0)
            value = next((v.decode() for k, v in items if k == 2), "")
            groups = {name}
            for k, attr in items:
                if k == 3:
                    groups.update(name + "@" + v.decode().lower() for t, v in fields(attr) if t == 1)
            for group_name in wanted & groups:
                yield group_name, ("DOMAIN-KEYWORD", "REGEX", "DOMAIN-SUFFIX", "DOMAIN")[kind], value


class Index:
    def __init__(self):
        self.exact = defaultdict(set)
        self.suffix = defaultdict(set)
        self.keywords = defaultdict(set)
        self.process = defaultdict(set)
        self.networks = []
        self.skipped = defaultdict(int)

    def add(self, kind, value, rank):
        value = value.lower()
        if kind in ("DOMAIN", "DOMAIN-SUFFIX") and "*" not in value:
            (self.exact if kind == "DOMAIN" else self.suffix)[value].add(rank)
        elif kind == "DOMAIN-KEYWORD":
            self.keywords[value].add(rank)
        elif kind == "PROCESS-NAME":
            self.process[value].add(rank)
        elif kind in ("IP-CIDR", "IP-CIDR6"):
            self.networks.append((ipaddress.ip_network(value, strict=False), rank))
        else:
            self.skipped[kind] += 1

    def matches(self, host, process=""):
        host = host.lower()
        hits = set(self.process.get(process.lower(), ()))
        try:
            ip = ipaddress.ip_address(host)
        except ValueError:
            hits.update(self.exact.get(host, ()))
            for keyword, ranks in self.keywords.items():
                if keyword in host:
                    hits.update(ranks)
            while True:
                hits.update(self.suffix.get(host, ()))
                if "." not in host:
                    break
                host = host.split(".", 1)[1]
        else:
            hits.update(rank for net, rank in self.networks if ip in net)
        return sorted(hits)

    def candidates(self):
        yield from self.exact.keys() | self.suffix.keys()
        for net, _ in self.networks:
            yield str(net.network_address)


def build(config, folder):
    index = Index()
    categories = {}
    for rank, rule in enumerate(config["rules"]):
        kind, value, *_ = rule.split(",")
        if kind == "RULE-SET":
            p = config["rule-providers"][value]
            rows = parse((folder / value).read_bytes(), p["format"], p["behavior"])
            for row in rows:
                if p["behavior"] == "domain":
                    index.add("DOMAIN-SUFFIX" if row.startswith("+.") else "DOMAIN",
                              row.removeprefix("+."), rank)
                else:
                    index.add(*row.split(",")[:2], rank)
        elif kind == "GEOSITE":
            categories[value] = rank
        else:
            index.add(kind, value, rank)
    for name, kind, value in geo_rows((folder / "geosite.dat").read_bytes(), set(categories)):
        index.add(kind, value, categories[name])
    return index


def report(config, index):
    rules = config["rules"]
    conflicts = defaultdict(list)
    for host in sorted(set(index.candidates())):
        hits = index.matches(host)
        if not hits:
            continue
        winner = rules[hits[0]].split(",")[2]
        for rank in hits[1:]:
            if rules[rank].split(",")[2] != winner:
                conflicts[hits[0], rank].append(host)
    for process, ranks in index.process.items():
        first = min(ranks)
        for later in ranks - {first}:
            if rules[first].split(",")[2] != rules[later].split(",")[2]:
                conflicts[first, later].append("process:" + process)
    return [{"first": rules[a], "later": rules[b], "count": len(values), "examples": values[:5]}
            for (a, b), values in sorted(conflicts.items())]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--snapshot", type=Path)
    mode.add_argument("--online", action="store_true")
    args = parser.parse_args()
    desktop, mobile = map(generate, SCRIPTS)
    if desktop["rules"] != mobile["rules"]:
        raise SystemExit("Review both profiles separately: routing differs")
    if args.online:
        urls = {k: v["url"] for k, v in desktop["rule-providers"].items()}
        urls["geosite.dat"] = desktop["geox-url"]["geosite"]
        with tempfile.TemporaryDirectory() as folder, ThreadPoolExecutor(6) as pool:
            for key, body in zip(urls, pool.map(fetch, urls.values())):
                (Path(folder) / key).write_bytes(body)
            idx = build(desktop, Path(folder))
    else:
        idx = build(desktop, args.snapshot)
    print(json.dumps({"excluded": dict(idx.skipped), "overlaps": report(desktop, idx)}, indent=2))
