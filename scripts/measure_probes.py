"""Measure Concord startup probes with loopback-only synthetic nodes and no proxy listener."""
import argparse
from collections import Counter
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import subprocess
import tempfile
import threading
import time

from check_flclash import generate, SCRIPTS


class Server(ThreadingHTTPServer):
    request_queue_size = 256

    def __init__(self):
        self.lock = threading.Lock()
        self.hits = Counter()
        super().__init__(("127.0.0.1", 0), Handler)


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def do_HEAD(self):
        with self.server.lock:
            self.server.hits[self.client_address] += 1
        self.send_response_only(204)
        self.end_headers()


def fixture(script, url, variant):
    regions = {"HK": 8, "JP": 8, "SG": 8, "TW": 2, "US": 8}
    members = {k: [k + str(i) for i in range(n)] for k, n in regions.items()}
    nodes = sum(members.values(), [])
    source = generate(script, {"proxies": [{"type": "direct", "name": n} for n in nodes]},
                      shared=variant == "shared")
    providers = source.get("proxy-providers", {})
    if variant == "shared" and len(providers) != 5:
        raise ValueError("expected five probe pools")
    for pool in providers.values():
        pool["health-check"].update(url=url, interval=2)
    groups = []
    for g in source["proxy-groups"]:
        name = g["name"]
        if name not in (*regions, "Auto", "Fallback"):
            continue
        if variant == "regions" and name not in regions:
            continue
        g.pop("icon", None)
        g.update(url=url, interval=2)
        groups.append(g)
    return {"unified-delay": source["unified-delay"], "mode": "rule",
            "proxies": source["proxies"], "proxy-providers": providers,
            "proxy-groups": groups, "rules": ["MATCH,DIRECT"],
            "tun": {"enable": False}, "dns": {"enable": False}, "geo-auto-update": False}


def measure(exe, script, variant):
    with Server() as server, tempfile.TemporaryDirectory() as folder:
        home = Path(folder)
        conf = fixture(script, f"http://127.0.0.1:{server.server_port}/generate_204", variant)
        source = home / "sample.yaml"
        source.write_text(json.dumps(conf), encoding="utf8")
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with (home / "log").open("wb") as log:
                p = subprocess.Popen([str(exe), "run", "-c", str(source), "-d", folder],
                                     stdout=log, stderr=log, cwd=home)
                try:
                    time.sleep(1.6)
                    with server.lock:
                        first = sum(server.hits.values())
                    time.sleep(3)
                    if p.poll() is not None:
                        raise RuntimeError((home / "log").read_text(errors="replace")[-600:])
                finally:
                    if p.poll() is None:
                        p.terminate()
                    p.wait(timeout=10)
        finally:
            server.shutdown()
            thread.join()
        print(script, variant, "connections", len(server.hits), "HEAD", sum(server.hits.values()),
              "after 1.6s", sum(server.hits.values()) - first)
        if not server.hits:
            raise ValueError("No loopback probes observed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--core", type=Path, required=True)
    args = parser.parse_args()
    for script in SCRIPTS:
        for variant in ("static", "shared"):
            measure(args.core.resolve(), script, variant)
