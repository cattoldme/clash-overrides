// Only adjust generated groups. Leave the Mihomo/Verge transform independent.
function configureConcordGroups(config, profile) {
  for (const group of config["proxy-groups"]) {
    if (group.type !== "url-test" && group.type !== "fallback") continue;
    if (group.type === "url-test") {
      group.type = "smart";
      group.tolerance = profile.smartTolerance;
    }
    group.interval = profile.autoInterval;
    group.timeout = profile.probeTimeout;
    group["max-failed-times"] = 3;
  }
  return SHARE_REGION_PROBES ? shareRegionProbes(config) : config;
}

// Keep the original static list for Concord GLOBAL and post-script client patches.
function shareRegionProbes(config) {
  const groups = config["proxy-groups"];
  const auto = groups.find(g => g.name === GROUP.Auto);
  const fallback = groups.find(g => g.name === GROUP.Fallback);
  const regionNames = [GROUP.HK, GROUP.JP, GROUP.SG, GROUP.US, GROUP.TW];
  const regions = regionNames.map(name => groups.find(g => g.name === name)).filter(Boolean);
  if (!regions.length || !auto || !fallback) return config;
  const members = regions.flatMap(g => g.proxies);
  const pooled = new Set(members);
  if (pooled.size !== members.length || [auto, fallback].some(g =>
    g.proxies.length !== members.length || members.some((name, i) => name !== g.proxies[i]))) return config;

  const nodes = new Map(config.proxies.map(node => [node.name, node]));
  // Do not pool ambiguous dependencies or chained nodes.
  if (config.proxies.some(node => node["dialer-proxy"]) || (config.listeners || []).length ||
      (config.tunnels || []).length || Object.keys(config["sub-rules"] || {}).length ||
      (config.ntp && config.ntp["dialer-proxy"]) ||
      Object.values(config["rule-providers"]).some(p => pooled.has(p.proxy))) return config;
  function usesNode(value) {
    if (typeof value === "string") {
      const fragment = value.split("#")[1];
      if (!fragment) return false;
      try {
        return fragment.split("&").some(token => pooled.has(decodeURIComponent(token)));
      } catch (_) {
        return true;
      }
    }
    return value && typeof value === "object" && Object.values(value).some(usesNode);
  }
  if (usesNode(config.dns)) return config;

  const pools = {};
  const order = [];
  for (const region of regions) {
    const key = "FlClash-" + region.name;
    if (nodes.has(key)) return config;
    pools[key] = {
      type: "inline",
      payload: JSON.parse(JSON.stringify(region.proxies.map(name => nodes.get(name)))),
      "health-check": {
        enable: true, url: region.url, interval: region.interval, lazy: region.lazy,
        timeout: region.timeout, "expected-status": region["expected-status"],
      },
    };
    order.push(key);
  }
  config["proxy-providers"] = pools;
  // Only the groups subscribe to health checks. Do not remove top-level node targets.
  for (const g of regions.concat([auto, fallback])) {
    delete g.proxies;
    g.use = g === auto || g === fallback ? order.slice() : ["FlClash-" + g.name];
    g.interval = regions[0].interval;
  }
  return config;
}
