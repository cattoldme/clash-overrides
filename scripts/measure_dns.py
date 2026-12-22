"""Cold vs warm Concord DNS. No system DNS/proxy changes. Only public example lookups."""
import argparse
import ipaddress
import json
from pathlib import Path
import socket
import statistics
import struct
import subprocess
import tempfile
import time

from check_flclash import SCRIPTS, generate


def query(port, host):
    labels = b"".join(bytes([len(x)]) + x.encode("ascii") for x in host.split("."))
    packet = struct.pack("!6H", 17, 256, 1, 0, 0, 0) + labels + bytes.fromhex("0000010001")
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
        sock.settimeout(6)
        sock.connect(("127.0.0.1", port))
        start = time.perf_counter()
        sock.send(packet)
        reply = sock.recv(4096)
        ms = (time.perf_counter() - start) * 1000
    ident, flags, _, count, _, _ = struct.unpack_from("!6H", reply)
    if ident != 17 or flags & 15 or not count:
        raise RuntimeError(f"{host}: rcode={flags & 15}, answers={count}")
    return ms, reply


def sample(exe, fake, hosts):
    with tempfile.TemporaryDirectory() as folder:
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        mode = "fake-ip" if fake else "redir-host"
        conf = {"tun": {"enable": False}, "geo-auto-update": False, "rules": ["MATCH,DIRECT"],
                "dns": {"enable": True, "listen": f"127.0.0.1:{port}", "ipv6": False,
                        "prefer-h3": False, "enhanced-mode": mode, "fake-ip-range": "198.18.0.1/16",
                        "default-nameserver": ["223.5.5.5", "119.29.29.29"], "nameserver": hosts}}
        file = Path(folder) / "input.yaml"
        file.write_text(json.dumps(conf), encoding="utf8")
        p = subprocess.Popen([str(exe), "run", "-c", str(file), "-d", folder], cwd=folder,
                             stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            for _ in range(60):
                if p.poll() is not None:
                    raise RuntimeError("core exited")
                try:
                    with socket.create_connection(("127.0.0.1", port), timeout=.1):
                        break
                except OSError:
                    time.sleep(.05)
            else:
                raise TimeoutError("DNS listener not ready")
            timings = []
            for host in ["www.baidu.com", "www.baidu.com", "www.bilibili.com"]:
                ms, response = query(port, host)
                if fake and ipaddress.ip_address(response[-4:]) not in ipaddress.ip_network("198.18.0.0/16"):
                    raise RuntimeError("expected synthetic A response")
                timings.append(round(ms, 2))
            return timings
        finally:
            if p.poll() is None:
                p.terminate()
            p.wait(timeout=10)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--core", required=True, type=Path)
    args = parser.parse_args()
    for fake in (True, False):
        servers = generate(SCRIPTS[0])["dns"]["nameserver"]
        rows = [sample(args.core.resolve(), fake, servers) for _ in range(5)]
        print("fake-ip" if fake else "real DNS", rows, "median", list(map(statistics.median, zip(*rows))))
