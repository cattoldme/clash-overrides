"""Offline tests: no network, subscription, or client state required."""
from copy import deepcopy
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import check_flclash as health
import geosite_health as geo


def field(number, value):
    return bytes([number * 8 + 2, len(value)]) + value


class HealthTests(unittest.TestCase):
    def test_dual_sources_and_baseline(self):
        desktop, mobile = map(health.generate, health.SCRIPTS)
        self.assertEqual(health.sources(desktop), health.sources(mobile))
        baseline = json.loads((ROOT / "scripts/rule_counts.json").read_bytes())
        keys = set(health.sources(desktop)) - {"geoip.metadb", "asn.mmdb", "geosite.dat"}
        keys.update("geo:" + name for name in geo.required(desktop) | geo.required(mobile))
        self.assertEqual(keys, set(baseline))
        self.assertTrue(all(n > 0 for n in baseline.values()))

    def test_formats_and_duplicates(self):
        self.assertEqual(health.parse(b"payload: ['+.a.org','+.a.org']", "yaml", "domain"), {"+.a.org"})
        self.assertEqual(health.parse(b"# x\nIP-CIDR,10.0.0.0/8,no-resolve", "text", "classical"),
                         {"IP-CIDR,10.0.0.0/8,no-resolve"})

    def test_tiktok_scope(self):
        valid = {"+.tiktok.com", "+.tiktokcdn.com"}
        self.assertFalse(health.check_tiktok(valid))
        self.assertTrue(health.check_tiktok(valid | {"+.trae.ai"}))
        self.assertTrue(health.check_tiktok({"+.tiktok.com"}))

    def test_tiktok_suffixes_and_wildcards(self):
        valid = {"+.tiktok.com", "+.tiktokcdn.com"}
        for bad in ["+.guru", "*.mchost.guru", "*.trae.ai", "trae-api-sg.*.guru",
                    ".mchost.guru", "+.MCHOST.GURU", "*.*.guru"]:
            with self.subTest(bad=bad):
                self.assertTrue(health.check_tiktok(valid | {bad}))
        self.assertFalse(health.check_tiktok(valid | {"guru", "+.host.guru", "*.other.guru"}))
        self.assertFalse(health.domain_matches("*.guru", "trae-api-sg.mchost.guru"))
        self.assertFalse(health.domain_matches(".guru", "guru"))
        self.assertTrue(health.domain_matches("+.guru", "guru"))

    def test_kernel_membership_guards(self):
        for script in health.SCRIPTS:
            expected = health.generate(script)
            health.verify_membership(deepcopy(expected), expected, True)
            doc = deepcopy(expected)
            pools = doc["proxy-providers"]
            jp, hk = pools["FlClash-JP"], pools["FlClash-HK"]
            jp["payload"], hk["payload"] = hk["payload"], jp["payload"]
            with self.assertRaisesRegex(ValueError, "payload"):
                health.verify_membership(doc, expected, True)
            doc = deepcopy(expected)
            nodes = doc["proxy-providers"]["FlClash-JP"]["payload"]
            self.assertEqual(len(nodes), 2)
            nodes.reverse()
            with self.assertRaisesRegex(ValueError, "order"):
                health.verify_membership(doc, expected, True)
            for name in ("DE Test", "JP Test"):
                doc = deepcopy(expected)
                doc["proxies"] = [n for n in doc["proxies"] if n["name"] != name]
                with self.assertRaisesRegex(ValueError, "GLOBAL"):
                    health.verify_membership(doc, expected, True)
            for field, wrong in {"enable": False, "lazy": False, "url": "http://wrong.test",
                                 "interval": 1, "timeout": 1, "expected-status": "503"}.items():
                with self.subTest(script=script, field=field):
                    doc = deepcopy(expected)
                    for pool in doc["proxy-providers"].values():
                        pool["health-check"][field] = wrong
                    with self.assertRaisesRegex(ValueError, "health-check"):
                        health.verify_membership(doc, expected, True)

    def test_bad_upstream(self):
        for data, fmt, behavior in [
            (b"<html>error</html>", "text", "domain"), (b"payload: []", "yaml", "domain"),
            (b"payload: invalid", "yaml", "domain"), (b"DOMAIN,x", "text", "domain"),
            (b"IP-CIDR,invalid", "text", "classical"), (b"+.example", "text", "classical"),
        ]:
            with self.subTest(data=data), self.assertRaises(ValueError):
                health.parse(data, fmt, behavior)

    def test_missing_and_count_drops(self):
        for actual in [{}, {"x": 0}, {"x": 80}, {"x": 100, "y": 1}]:
            self.assertTrue(health.check_counts(actual, {"x": 100}))
        self.assertFalse(health.check_counts({"x": 81}, {"x": 100}))

    def test_geo_attribute_and_dns_only_category(self):
        names = geo.required({"rules": ["GEOSITE,a@cn,DIRECT"],
                              "dns": {"nameserver-policy": {"geosite:a,b": []}}})
        domain = bytes([8, 2]) + field(2, b"test.org")
        group = field(1, b"A") + field(2, domain + field(3, field(1, b"CN"))) + field(2, domain)
        self.assertEqual(geo.counts(field(1, group), names), {"a": 2, "a@cn": 1, "b": 0})

    def test_truncated_geo_and_invalid_database(self):
        for corrupt in (b"\x80", b"\x0a\x02x", b"\x07"):
            with self.assertRaises(ValueError):
                geo.counts(corrupt, {"a"})
        with self.assertRaises(ValueError):
            health.validate_mmdb(b"not a database")
