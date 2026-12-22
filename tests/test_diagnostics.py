"""Offline checks for the P1 diagnostic tools."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from check_overlaps import Index, report
from measure_probes import fixture, SCRIPTS


class Diagnostics(unittest.TestCase):
    def test_boundaries_and_target_order(self):
        index = Index()
        index.add("DOMAIN", "images.steamusercontent.com", 0)
        index.add("DOMAIN-SUFFIX", "steamusercontent.com", 1)
        index.add("DOMAIN-KEYWORD", "steam", 2)
        self.assertEqual(index.matches("IMAGES.steamusercontent.com"), [0, 1, 2])
        self.assertEqual(index.matches("notsteamusercontent.com"), [2])
        self.assertEqual(index.matches("a.images.steamusercontent.com"), [1, 2])
        config = {"rules": ["DOMAIN,x,Steam", "DOMAIN-SUFFIX,y,DIRECT", "DOMAIN-KEYWORD,z,Steam"]}
        results = report(config, index)
        self.assertEqual(len(results), 2)
        self.assertEqual(results[0]["examples"], ["images.steamusercontent.com"])

    def test_process_and_bare_ip(self):
        index = Index()
        index.add("PROCESS-NAME", "qbittorrent.exe", 0)
        index.add("IP-CIDR", "109.239.140.0/24", 1)
        index.add("IP-CIDR6", "2001:db8::/32", 2)
        self.assertEqual(index.matches("109.239.140.1", "qBittorrent.exe"), [0, 1])
        self.assertEqual(index.matches("109.239.140.1"), [1])
        self.assertEqual(index.matches("2001:db8::1"), [2])

    def test_probe_samples_are_local(self):
        url = "http://127.0.0.1:1/generate_204"
        for script in SCRIPTS:
            for label, count in [("static", 102), ("regions", 34), ("shared", 34)]:
                c = fixture(script, url, label)
                self.assertFalse(c["tun"]["enable"])
                self.assertFalse(c["dns"]["enable"])
                if label == "shared":
                    pools = list(c["proxy-providers"].values())
                    self.assertEqual(sum(len(p["payload"]) for p in pools), count)
                    self.assertTrue(all(p["health-check"]["url"] == url for p in pools))
                    self.assertEqual(len(c["proxies"]), 34)
                    self.assertCountEqual(c["proxies"], [n for p in pools for n in p["payload"]])
                    self.assertTrue(all("proxies" not in g for g in c["proxy-groups"]))
                    continue
                self.assertEqual(len(c["proxies"]), 34)
                self.assertTrue(all(n["type"] == "direct" for n in c["proxies"]))
                self.assertEqual(sum(len(g["proxies"]) for g in c["proxy-groups"]), count)
                self.assertTrue(all(g["url"] == url and g["lazy"] for g in c["proxy-groups"]))
