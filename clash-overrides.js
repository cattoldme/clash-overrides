// 国内常开代理：域名优先、明确直连、最后才解析未分类目标的中国 IP。
// 只填域名，不填协议、路径、端口。强制代理优先于同域名的强制直连。
const CUSTOM_DIRECT_DOMAINS = [];
const CUSTOM_PROXY_DOMAINS = [];
// DNS 分流由脚本维护；Merge 只提供启用/监听/Fake-IP 等基础设置。
const LOCAL_DNS = [
  "https://223.5.5.5/dns-query#DIRECT",
  "https://doh.pub/dns-query#DIRECT",
];
const REMOTE_DNS = ["https://1.1.1.1/dns-query", "https://8.8.8.8/dns-query"];
const AI_GEOSITES = ["openai", "google-gemini", "anthropic", "xai"];
const DIRECT_GEOSITES = ["microsoft@cn", "apple-cn", "category-games@cn"];
const LAN_DOMAINS = ["localhost", "lan", "local", "home.arpa", "internal", "localdomain"];
const BT_PROCESSES = [
  "qbittorrent", "qbittorrent.exe", "qbittorrent-nox", "Transmission", "Transmission.exe",
  "transmission-daemon", "transmission-qt", "transmission-qt.exe",
  "uTorrent", "uTorrent.exe", "BitComet", "BitComet.exe", "BitComet_x64.exe",
];
const TEST_URL = "https://cp.cloudflare.com/generate_204";
const DESKTOP_PROFILE = { autoInterval: 300, ruleInterval: 86400, gameInterval: 43200 };
const GROUP = {
  Proxies: "Proxies",
  AI: "AI",
  Streaming: "Streaming",
  TikTok: "TikTok",
  Spotify: "Spotify",
  YouTube: "YouTube",
  Telegram: "Telegram",
  Google: "Google",
  GitHub: "GitHub",
  Steam: "Steam",
  Bilibili: "Bilibili",
  Bahamut: "Bahamut",
  Microsoft: "Microsoft",
  Apple: "Apple",
  PayPal: "PayPal",
  Final: "Final",
  Auto: "Auto",
  Fallback: "Fallback",
  Manual: "Manual",
  HK: "HK",
  JP: "JP",
  SG: "SG",
  TW: "TW",
  US: "US",
};
const COUNTRIES = [
  ["HK", /香港|🇭🇰|(?:^|[^a-z])(?:hkg?|hong[\s-]*kong)(?=$|[^a-z])/i],
  ["JP", /日本|🇯🇵|(?:^|[^a-z])(?:jpn?|japan)(?=$|[^a-z])/i],
  ["SG", /新加坡|狮城|獅城|🇸🇬|(?:^|[^a-z])(?:sgp?|singapore)(?=$|[^a-z])/i],
  ["TW", /台湾|台灣|🇹🇼|(?:^|[^a-z])(?:twn?|taiwan)(?=$|[^a-z])/i],
  ["US", /美国|美國|🇺🇸|(?:^|[^a-z])(?:usa?|united[\s-]+states)(?=$|[^a-z])/i],
];
const BLACKMATRIX7_RULESETS = [
  "PrivateTracker",
  "Global",
  "Abema",
  "DMM",
  "HuluJP",
  "HuluUSA",
  "Peacock",
  "Pandora",
  "Niconico",
  "TVer",
  "ParamountPlus",
  "Spotify",
  "Telegram",
  "Google",
  "GitHub",
  "Microsoft",
  "Apple",
  "PayPal",
  "BiliBili",
  "Steam",
  "SteamCN",
];
// 只放明确由代理组接管的域名集；同时用于路由和境外 DNS，不能混入直连名单。
const PROXY_DOMAIN_RULESETS = [
  ["Netflix", "netflix"], ["AmazonPrimeVideo", "primevideo"], ["myTVSUPER", "mytvsuper"],
  ["TikTok", "tiktok"], ["Disney", "disney"], ["HBO", "hbo"], ["YouTube", "youtube"], ["GitHubDomain", "github"],
  ["UNext", "unext"], ["Radiko", "radiko"], ["NHK", "nhk"],
];
// FlClash v0.9.5 内置库缺这三类。首次下载前使用对应 MetaCubeX YAML 的完整快照；
// 内核成功载入缓存或远端名单后即替换，不把旧域名永久并入路由。
const JAPAN_BOOTSTRAP = {
  UNext: ["+.nxtv.jp", "+.unext-info.jp", "+.unext.jp", "+.unext.co.jp"],
  Radiko: ["+.radiko-cf.com", "+.radiko.jp", "+.smartstream.ne.jp"],
  NHK: ["+.nhk", "+.nhk.jp", "+.nhkworld.jp", "+.nhk.or.jp"],
};
const JAPAN_RULESETS = [
  "Abema",
  "DMM",
  "HuluJP",
  "Niconico",
  "TVer",
  ...Object.keys(JAPAN_BOOTSTRAP),
];

function buildRuleProviders(profile = DESKTOP_PROFILE) {
  const providers = {};
  for (const name of BLACKMATRIX7_RULESETS) {
    providers[name] = {
      type: "http",
      behavior: "classical",
      format: "yaml",
      url: `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/${name}/${name}.yaml`,
      path: `./ruleset/blackmatrix7/${name}.yaml`,
      interval: profile.ruleInterval,
      proxy: GROUP.Proxies,
    };
  }
  // 同上游完整名单的域名部分用域名树，其余 IP/关键词/进程仍保留 classical。
  for (const name of ["Apple", "Global"]) {
    providers[`${name}Domain`] = {
      type: "http", behavior: "domain", format: "yaml",
      url: `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/${name}/${name}_Domain.yaml`,
      path: `./ruleset/blackmatrix7/${name}_Domain.yaml`,
      interval: profile.ruleInterval, proxy: GROUP.Proxies,
    };
  }
  // 域名名单避免将共享 AWS 区域、Azure 存储或 CDN 整个后缀归入某个服务。
  for (const [name, category] of PROXY_DOMAIN_RULESETS) {
    providers[name] = {
      type: "http", behavior: "domain", format: "yaml",
      url: `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/${category}.yaml`,
      path: `./ruleset/metacubex/${category}.yaml`,
      interval: profile.ruleInterval, proxy: GROUP.Proxies,
    };
    if (JAPAN_BOOTSTRAP[name]) providers[name].payload = JAPAN_BOOTSTRAP[name].slice();
  }
  providers.Crunchyroll = {
    type: "http", behavior: "classical", format: "text",
    url: "https://raw.githubusercontent.com/liandu2024/clash/main/list/Crunchyroll.list",
    path: "./ruleset/liandu2024/Crunchyroll.list",
    interval: profile.ruleInterval, proxy: GROUP.Proxies,
  };
  providers.Mora = {
    type: "http", behavior: "classical", format: "yaml",
    url: "https://raw.githubusercontent.com/Hawaiine/mihomo-rules/main/ruleset/mora/mora.yaml",
    path: "./ruleset/hawaiine/mora.yaml",
    interval: profile.ruleInterval, proxy: GROUP.Proxies,
  };
  // Sukka maintains a dedicated game-content CDN list, including Steam depots.
  providers.GameDownload = {
    type: "http",
    behavior: "domain",
    format: "text",
    url: "https://ruleset.skk.moe/Clash/domainset/game-download.txt",
    path: "./ruleset/sukkaw/GameDownload.txt",
    interval: profile.gameInterval,
    proxy: GROUP.Proxies,
  };
  // This separate list contains Steam store and community hosts, not game depots.
  providers.SteamWeb = {
    type: "http",
    behavior: "classical",
    format: "yaml",
    url: "https://raw.githubusercontent.com/caserangle/clash-rule/main/steamstore.yaml",
    path: "./ruleset/caserangle/SteamWeb.yaml",
    interval: profile.ruleInterval,
    proxy: GROUP.Proxies,
  };
  return providers;
}

function isRealNode(name) {
  return typeof name === "string" && !!name.trim()
    && !/(?:traffic|expire|expiration|remaining|reset)\s*[:：]|剩[余餘]流量|(?:套餐|订阅|訂閱)?到期(?:时间|時間)?|有效期|距离下次重置|距離下次重置|流量重置|(?:官网|官網|官方网站|官方網站)\s*[:：]/i.test(name);
}

function classify(nodes, pattern) {
  return nodes.filter((name) => pattern.test(name));
}

function group(name, type, proxies, interval, tolerance, testUrl) {
  const data = { name, type, proxies,
    icon: `https://raw.githubusercontent.com/cattoldme/clash-overrides/main/icons/${name}.png?v=a1` };
  if (type === "url-test" || type === "fallback") {
    data.url = testUrl || TEST_URL;
    data.interval = interval == null ? 600 : interval;
    data.lazy = true;
    data["expected-status"] = "204";
    data.timeout = 5000;
    data["max-failed-times"] = 5;
    if (type === "url-test") data.tolerance = tolerance == null ? 50 : tolerance;
  }
  return data;
}

function existing(byCountry, names) {
  return names.filter((name) => Object.prototype.hasOwnProperty.call(byCountry, name));
}

function domainList(values) {
  return Array.from(new Set(values.map((value) => {
    if (typeof value !== "string") throw new Error("自定义域名必须是字符串");
    const domain = value.trim().toLowerCase();
    if (!/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(domain)
        || domain.length > 253 || domain.split(".").some((label) => label.length > 63)) {
      throw new Error("自定义域名不能包含协议、路径、端口或规则分隔符；国际化域名请用 punycode");
    }
    return domain;
  })));
}

// LAN routes always win. Never install a contradictory remote DNS policy.
function customProxyDomains() {
  const domains = domainList(CUSTOM_PROXY_DOMAINS);
  for (const domain of domains) {
    if (LAN_DOMAINS.some(suffix => domain === suffix || domain.endsWith("." + suffix))) {
      throw new Error(`内网域名 ${domain} 不能加入 CUSTOM_PROXY_DOMAINS，请移除该条目`);
    }
  }
  return domains;
}

function customRules() {
  const targets = Object.create(null);
  for (const domain of domainList(CUSTOM_DIRECT_DOMAINS)) targets[domain] = "DIRECT";
  for (const domain of customProxyDomains()) targets[domain] = GROUP.Proxies;
  // 与 DNS 后缀匹配一致：更具体的域名优先；相同域名代理优先。
  return Object.keys(targets).sort((a, b) => b.length - a.length || a.localeCompare(b))
    .map((domain) => `DOMAIN-SUFFIX,${domain},${targets[domain]}`);
}

function ruleSet(name, target) {
  // Classical 内可能混有 IP/ASN；防止它们提前触发 DNS，已有 IP 仍可匹配。
  return `RULE-SET,${name},${target},no-resolve`;
}

function buildRules(regionTargets) {
  const japanTarget = regionTargets.JP || GROUP.Proxies;
  const localIPs = [
    "127.0.0.0/8", "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16",
    "100.64.0.0/10", "169.254.0.0/16", "224.0.0.0/4", "255.255.255.255/32",
  ];
  const rules = localIPs.map((ip) => `IP-CIDR,${ip},DIRECT,no-resolve`).concat(
    ["::1/128", "fc00::/7", "fe80::/10", "ff00::/8"].map((ip) => `IP-CIDR6,${ip},DIRECT,no-resolve`),
    LAN_DOMAINS.map((domain) => `DOMAIN-SUFFIX,${domain},DIRECT`),
    ["GEOSITE,private,DIRECT"],
    customRules(),
    BT_PROCESSES.map((name) => `PROCESS-NAME,${name},DIRECT`),
    // HuluUSA 上游也含日版接口，先固定到日本，防止误送美国。
    [`DOMAIN-SUFFIX,prod.hjholdings.tv,${japanTarget}`],
    JAPAN_RULESETS.map((name) => ruleSet(name, japanTarget)),
    [`GEOSITE,dlsite,${japanTarget}`],
    // 地区限定服务缺少对应节点时统一回退到总代理。
    [ruleSet("Mora", japanTarget),
      ruleSet("HuluUSA", regionTargets.US || GROUP.Proxies),
      ruleSet("Peacock", regionTargets.US || GROUP.Proxies),
      ruleSet("Pandora", regionTargets.US || GROUP.Proxies),
      ruleSet("myTVSUPER", regionTargets.HK || GROUP.Proxies)]
  );
  return rules.concat([
    // Steam Web 中有 steamusercontent 的精确例外，应先于 SteamCN 的大后缀。
    ruleSet("SteamWeb", GROUP.Steam),
    `DOMAIN-KEYWORD,steamcloud,${GROUP.Steam}`,
    `DOMAIN,steamstore-a.akamaihd.net,${GROUP.Steam}`,
    `DOMAIN,steamcommunity-a.akamaihd.net,${GROUP.Steam}`,
    `DOMAIN-SUFFIX,steam-chat.com,${GROUP.Steam}`,
    ruleSet("SteamCN", "DIRECT"),
    ruleSet("GameDownload", "DIRECT"),
    // AI 仅使用四个平台的完整 MetaCubeX geosite 分类。
    ...AI_GEOSITES.map((name) => `GEOSITE,${name},${GROUP.AI}`),
    // 国内服务和游戏 CDN 不跟随整个平台切换出口。
    ...DIRECT_GEOSITES.map((name) => `GEOSITE,${name},DIRECT`),
    ruleSet("YouTube", GROUP.YouTube),
    ruleSet("AmazonPrimeVideo", GROUP.Streaming),
    ruleSet("Netflix", GROUP.Streaming),
    // Disney 企业名单也包含上海乐园，先匹配上游标注的国内子集。
    "GEOSITE,disney@cn,DIRECT",
    ruleSet("Disney", GROUP.Streaming),
    ruleSet("HBO", GROUP.Streaming),
    ruleSet("Crunchyroll", GROUP.Streaming),
    // NBC 等也使用此播放接口，保留总代理出口，避免跟随 Streaming 切换地区。
    `DOMAIN,link.theplatform.com,${GROUP.Proxies}`,
    ruleSet("ParamountPlus", GROUP.Streaming),
    ruleSet("TikTok", GROUP.TikTok),
    // 保留 blackmatrix7 TikTok 的 Android 包名匹配，不引入整份字节系域名表。
    `PROCESS-NAME,com.zhiliaoapp.musically,${GROUP.TikTok}`,
    ruleSet("Spotify", GROUP.Spotify),
    ruleSet("Telegram", GROUP.Telegram),
    ruleSet("Google", GROUP.Google),
    // GitHub Actions / Copilot 的专用 Azure 主机先于 Microsoft 泛域名。
    ruleSet("GitHubDomain", GROUP.GitHub),
    ruleSet("BiliBili", GROUP.Bilibili),
    // 仅匹配站点和专用 CDN，避免把 DigiCert、Google 下载和整个 HiNet 送到台湾。
    `GEOSITE,bahamut,${GROUP.Bahamut}`,
    ruleSet("Microsoft", GROUP.Microsoft),
    ruleSet("AppleDomain", GROUP.Apple),
    ruleSet("Apple", GROUP.Apple),
    ruleSet("PayPal", GROUP.PayPal),
    ruleSet("PrivateTracker", "DIRECT"),
    // 只把已知游戏下载域名直连，不把整个 Steam/aria2/FDM 进程强制直连。
    ruleSet("Steam", GROUP.Steam),
    "GEOSITE,cn,DIRECT",
    // 仅作补充：上游包含 github 关键词，不能先于国内分类截获 HelloGitHub 等站点。
    ruleSet("GitHub", GROUP.GitHub),
    ruleSet("GlobalDomain", GROUP.Proxies),
    ruleSet("Global", GROUP.Proxies),
    // 未分类域名此时才解析：先接住解析到内网的 NAS/自建域名，再判断中国 IP。
    // lan 是 Mihomo 内置判断，不依赖 GeoIP 数据库是否包含 private 分类。
    "GEOIP,lan,DIRECT",
    "IP-CIDR,100.64.0.0/10,DIRECT,no-resolve",
    "GEOIP,CN,DIRECT",
    `MATCH,${GROUP.Final}`,
  ]);
}

// 与内核域名树一致：从右向左比较，具体标签 > 单标签 * > 前导点通配。
function dnsPolicyRank(pattern, domain) {
  const parts = pattern.toLowerCase().split(".");
  const labels = domain.split(".");
  if (parts[0] === "+") {
    if (parts.length - 1 === labels.length) parts.shift();
    else parts[0] = "";
  }
  let rank = "";
  let index = labels.length - 1;
  for (let i = parts.length - 1; i >= 0; i--, index--) {
    if (index < 0) return null;
    if (i === 0 && parts[i] === "") return rank + "0";
    if (parts[i] === labels[index]) rank += "2";
    else if (parts[i] === "*") rank += "1";
    else return null;
  }
  return index < 0 ? rank + "3" : null;
}

function configureDns(config, preferH3 = false) {
  const dns = config.dns;
  if (!dns || typeof dns !== "object" || Array.isArray(dns) || dns.enable === false) return;
  const local = LOCAL_DNS.slice();
  const remote = REMOTE_DNS.map((url) => `${url}#${GROUP.Proxies}`);
  // 清除会引用已被重建的规则集的旧 selector；保留具体域名/公司内网 DNS 映射。
  let policy = {};
  const previous = dns["nameserver-policy"] || {};
  // 默认值先插入，已有的 .lan / *.lan / 精确域名仍按内核精度覆盖它们。
  for (const domain of LAN_DOMAINS) {
    const key = `+.${domain}`;
    if (!Object.prototype.hasOwnProperty.call(previous, key)) policy[key] = ["system"];
  }
  for (const key of Object.keys(previous)) {
    if (!/^(geosite|rule-set):/i.test(key)) policy[key] = previous[key];
  }
  // 自定义直连沿用已有的具体域名/父域 DNS，避免把内网域名送到公共 DNS。
  const direct = {};
  for (const domain of domainList(CUSTOM_DIRECT_DOMAINS)) {
    let servers = local;
    let matchedRank = "";
    for (const key of Object.keys(policy)) {
      for (const pattern of key.split(",")) {
        const rank = dnsPolicyRank(pattern, domain);
        if (rank !== null && rank >= matchedRank) {
          servers = policy[key];
          matchedRank = rank;
        }
      }
    }
    const key = `+.${domain}`;
    if (!Object.prototype.hasOwnProperty.call(policy, key)) direct[key] = servers;
  }
  // 只补未覆盖的节点；后插入的原策略保留根域/子域各自的 DNS。
  policy = Object.assign({}, direct, policy);
  for (const domain of customProxyDomains()) {
    const key = `+.${domain}`;
    delete policy[key];
    policy[key] = remote;
  }
  // Mihomo 按策略段首次命中；具体域名与自定义例外必须排在分类之前。
  policy["geosite:private"] = ["system"];
  // Steam 网页例外先于下载大后缀；游戏 CDN 先于 gfw 中的共享加速域名。
  policy["rule-set:SteamWeb"] = remote;
  policy["rule-set:SteamCN,GameDownload"] = local;
  for (const name of AI_GEOSITES) policy[`geosite:${name}`] = remote;
  policy["geosite:disney@cn"] = local;
  policy["geosite:cn"] = local;
  policy[`geosite:${DIRECT_GEOSITES.join(",")}`] = local;
  policy["geosite:gfw"] = remote;
  // 明确的境外服务不必先查国内再等 fallback；不扩大到包含共享后缀的 Global。
  policy[`rule-set:${PROXY_DOMAIN_RULESETS.map(([name]) => name).join(",")}`] = remote;
  Object.assign(dns, {
    "respect-rules": false,
    "prefer-h3": preferH3,
    "default-nameserver": ["223.5.5.5", "119.29.29.29"],
    "nameserver": local,
    "proxy-server-nameserver": local,
    "direct-nameserver": local,
    // 保留 LAN / 公司私有域名的 system 或指定内网 DNS，不能一律交给公共 DNS。
    "direct-nameserver-follow-policy": true,
    "nameserver-policy": policy,
    "fallback": remote,
    "fallback-lazy-query": true,
    "fallback-filter": {
      geoip: true, "geoip-code": "CN",
      ipcidr: ["240.0.0.0/4", "0.0.0.0/32", "127.0.0.0/8"],
    },
  });
  if ((dns["enhanced-mode"] || "").toLowerCase() === "fake-ip"
      && (dns["fake-ip-filter-mode"] || "blacklist").toLowerCase() === "blacklist") {
    const current = Array.isArray(dns["fake-ip-filter"]) ? dns["fake-ip-filter"] : [];
    dns["fake-ip-filter"] = Array.from(new Set(current.concat(
      LAN_DOMAINS.map((domain) => `+.${domain}`),
      ["+.weixin.qq.com", "+.wechat.com", "+.weixin.com", "+.wx.qq.com",
       "+.qpic.cn", "+.qlogo.cn", "+.gtimg.com", "+.ntp.org", "time.windows.com",
       "*.msftncsi.com", "*.msftconnecttest.com", "stun.*.*", "stun.*.*.*"]
    )));
  }
}

// 仅解析保留的子规则依赖；逻辑/正则规则的出口位于末尾，普通规则在第三项。
function retainedRuleDependencies(rule, needed, checkExit, hasTarget = true) {
  const parts = rule.split(",").map((part) => part.trim());
  const type = parts[0].toUpperCase();
  const complex = ["AND", "OR", "NOT", "SUB-RULE", "DOMAIN-REGEX", "PROCESS-NAME-REGEX", "PROCESS-PATH-REGEX"].indexOf(type) >= 0;
  if (hasTarget && type !== "SUB-RULE") {
    checkExit(type === "MATCH" ? parts[1] : complex ? parts[parts.length - 1] : parts[2]);
  }
  if (type === "RULE-SET") needed.add(parts[1]);
  if (["AND", "OR", "NOT", "SUB-RULE"].indexOf(type) < 0) return;
  const payload = parts.slice(1, hasTarget ? -1 : undefined).join(",").slice(1, -1);
  if (type === "SUB-RULE") {
    retainedRuleDependencies(payload, needed, checkExit, false);
    return;
  }
  let depth = 0;
  let start = 0;
  for (let i = 0; i <= payload.length; i++) {
    if (payload[i] === "(") depth++;
    if (payload[i] === ")") depth--;
    if (i === payload.length || (payload[i] === "," && depth === 0)) {
      retainedRuleDependencies(payload.slice(start, i).trim().slice(1, -1), needed, checkExit, false);
      start = i + 1;
    }
  }
}

function retainDnsDependencies(config, dns, groups, providers, extraNeeded = []) {
  // 内核在 DNS 关闭时也会解析这些引用，依赖检查不能随开关跳过。
  if (!dns || typeof dns !== "object" || Array.isArray(dns)) {
    dns = {};
  }
  const oldGroups = new Set((config["proxy-groups"] || []).map((entry) => entry.name));
  const targets = new Set(groups.map((entry) => entry.name).concat(config.proxies.map((entry) => entry.name)));
  function checkExit(name) {
    if (oldGroups.has(name) && !targets.has(name) && name !== "DIRECT" && name !== "REJECT") {
      throw new Error(`DNS/规则集下载出口 ${name} 引用将被删除的旧策略组，请先迁移该出口`);
    }
  }
  const needed = new Set(extraNeeded);
  const valid = new Set(Array.from(targets).concat(["DIRECT", "REJECT", "REJECT-DROP", "COMPATIBLE", "PASS", "PASS-RULE", "GLOBAL"]));
  function checkFixedExit(name) {
    if (name && !valid.has(name)) throw new Error(`保留配置的出口 ${name} 不存在，请先迁移该出口`);
  }
  for (const listener of config.listeners || []) checkFixedExit(listener.proxy);
  for (const tunnel of config.tunnels || []) {
    checkFixedExit(typeof tunnel === "string" ? (tunnel.split(",")[3] || "").trim() : tunnel.proxy);
  }
  if (config.ntp) checkFixedExit(config.ntp["dialer-proxy"]);
  for (const tun of [config.tun].concat((config.listeners || []).filter((entry) => entry.type === "tun"))) {
    for (const field of ["route-address-set", "route-exclude-address-set"]) {
      for (const name of (tun && tun[field]) || []) needed.add(name);
    }
  }
  for (const name of Object.keys(config["sub-rules"] || {})) {
    for (const rule of config["sub-rules"][name]) retainedRuleDependencies(rule, needed, checkFixedExit);
  }
  for (const field of ["nameserver-policy", "proxy-server-nameserver-policy"]) {
    const policy = dns[field] || {};
    for (const key of Object.keys(policy)) {
      if ((field === "proxy-server-nameserver-policy" || dns.enable === false) && /^rule-set:/i.test(key)) {
        for (const name of key.slice(9).split(",")) needed.add(name);
      }
      const servers = Array.isArray(policy[key]) ? policy[key] : [policy[key]];
      for (const server of servers) {
        if (typeof server !== "string") continue;
        const fragment = server.split("#")[1] || "";
        for (const part of fragment.split("&")) {
          if (part && part.indexOf("=") < 0) checkExit(decodeURIComponent(part));
        }
      }
    }
  }
  if ((dns["enhanced-mode"] || "").toLowerCase() === "fake-ip") {
    for (const rule of dns["fake-ip-filter"] || []) {
      if ((dns["fake-ip-filter-mode"] || "blacklist").toLowerCase() === "rule") {
        const parts = rule.split(",").map((part) => part.trim());
        if (parts[0].toUpperCase() === "RULE-SET") needed.add(parts[1]);
      } else if (/^rule-set:/i.test(rule)) {
        for (const name of rule.slice(9).split(",")) needed.add(name);
      }
    }
  }
  const previous = config["rule-providers"] || {};
  for (const name of needed) {
    if (Object.prototype.hasOwnProperty.call(providers, name)) {
      if (Object.prototype.hasOwnProperty.call(previous, name)
          && (Object.keys(previous[name]).length !== Object.keys(providers[name]).length
            || Object.keys(providers[name]).some((key) => JSON.stringify(previous[name][key]) !== JSON.stringify(providers[name][key])))) {
        throw new Error(`规则集 ${name} 与内置规则集重名，请先重命名自定义规则集`);
      }
      continue;
    }
    if (!Object.prototype.hasOwnProperty.call(previous, name)) {
      throw new Error(`配置引用缺失的规则集 ${name}，请先补齐该规则集`);
    }
    if (previous[name].proxy) checkExit(previous[name].proxy);
    providers[name] = previous[name];
  }
}

// 节点名称是引用标识；只改名称和出口引用，不改密码、服务器或规则内容。
function normalizeTaiwanFlags(config) {
  const names = new Map();
  const taiwanPattern = COUNTRIES.find(([code]) => code === "TW")[1];
  for (const node of config.proxies) {
    if (!node || !isRealNode(node.name) || !node.name.includes("🇹🇼")) continue;
    let name = node.name.replace(/🇹🇼/g, "🇨🇳");
    // 旗帜是唯一地区信息时保留 TW 标签，保证再次应用仍分入台湾。
    if (!taiwanPattern.test(name)) name = name.replace("🇨🇳", "🇨🇳 TW");
    names.set(node.name, name);
  }
  if (!names.size) return config;
  const copied = JSON.parse(JSON.stringify(config));
  const rename = name => names.get(name) || name;
  const token = value => names.has(value.trim()) ? value.replace(value.trim(), names.get(value.trim())) : value;
  for (const node of copied.proxies) {
    if (!node) continue;
    node.name = rename(node.name);
    if (node["dialer-proxy"]) node["dialer-proxy"] = rename(node["dialer-proxy"]);
  }
  for (const group of copied["proxy-groups"] || []) {
    if (Array.isArray(group.proxies)) group.proxies = group.proxies.map(rename);
  }
  for (const entry of (copied.listeners || []).concat(Object.values(copied["rule-providers"] || {}))) {
    if (entry.proxy) entry.proxy = rename(entry.proxy);
  }
  const tailscale = copied.mesh && copied.mesh.tailscale;
  if (tailscale && tailscale["dialer-proxy"]) tailscale["dialer-proxy"] = rename(tailscale["dialer-proxy"]);
  if (copied.ntp && copied.ntp["dialer-proxy"]) copied.ntp["dialer-proxy"] = rename(copied.ntp["dialer-proxy"]);
  if (copied.tunnels) copied.tunnels = copied.tunnels.map(tunnel => {
    if (typeof tunnel !== "string") {
      if (tunnel.proxy) tunnel.proxy = rename(tunnel.proxy);
      return tunnel;
    }
    const parts = tunnel.split(",");
    if (parts[3]) parts[3] = token(parts[3]);
    return parts.join(",");
  });
  for (const key of Object.keys(copied["sub-rules"] || {})) {
    copied["sub-rules"][key] = copied["sub-rules"][key].map(rule => {
      const parts = rule.split(","), type = parts[0].trim().toUpperCase();
      if (type === "SUB-RULE") return rule;
      const complex = ["AND", "OR", "NOT", "DOMAIN-REGEX", "PROCESS-NAME-REGEX", "PROCESS-PATH-REGEX"].includes(type);
      const index = type === "MATCH" ? 1 : complex ? parts.length - 1 : 2;
      if (parts[index]) parts[index] = token(parts[index]);
      return parts.join(",");
    });
  }
  function fragment(part) {
    if (names.has(part)) return names.get(part);
    let decoded;
    try { decoded = decodeURIComponent(part); } catch (_) { return part; }
    return names.has(decoded) ? encodeURIComponent(names.get(decoded)) : part;
  }
  function servers(value) {
    if (Array.isArray(value)) return value.map(servers);
    if (typeof value !== "string" || !value.includes("#")) return value;
    const index = value.indexOf("#");
    return value.slice(0, index + 1) + value.slice(index + 1).split("&")
      .map(fragment).join("&");
  }
  const dns = copied.dns && typeof copied.dns === "object" && !Array.isArray(copied.dns) ? copied.dns : {};
  for (const key of ["nameserver", "fallback", "default-nameserver", "proxy-server-nameserver", "direct-nameserver"]) {
    if (key in dns) dns[key] = servers(dns[key]);
  }
  for (const key of ["nameserver-policy", "proxy-server-nameserver-policy"]) {
    for (const domain of Object.keys(dns[key] || {})) dns[key][domain] = servers(dns[key][domain]);
  }
  return copied;
}

function transform(config, profile = DESKTOP_PROFILE) {
  // 空输入、provider-only 和混合订阅不重建，避免丢掉 provider 中的节点。
  if (!config || typeof config !== "object" || !Array.isArray(config.proxies)) return config;
  if (config["proxy-providers"] && Object.keys(config["proxy-providers"]).length) return config;
  const renamed = normalizeTaiwanFlags(config);
  if (renamed !== config) {
    const result = transform(renamed, profile);
    return Object.assign(config, result);
  }
  const allNames = new Set();
  const reserved = new Set(Object.keys(GROUP).map((key) => GROUP[key]).concat(["DIRECT", "REJECT"]));
  for (const proxy of config.proxies) {
    if (!proxy || typeof proxy.name !== "string" || !proxy.name.trim()) {
      throw new Error("订阅含无效节点名称，请先修复订阅");
    }
    if (allNames.has(proxy.name)) throw new Error("订阅含重名节点，请先修复订阅");
    if (reserved.has(proxy.name)) throw new Error("节点名称与内置策略组冲突，请先重命名节点");
    allNames.add(proxy.name);
  }
  for (const proxy of config.proxies) {
    const parent = proxy["dialer-proxy"];
    if (parent && parent !== "DIRECT" && !allNames.has(parent)) {
      throw new Error("链式节点 dialer-proxy 依赖原订阅策略组，不能安全重建；请保留原配置");
    }
  }
  const nodes = config.proxies.map((proxy) => proxy.name).filter(isRealNode);
  if (!nodes.length) return config;
  // 在修改配置前校验手工规则，避免错误文本生成半成品配置。
  domainList(CUSTOM_DIRECT_DOMAINS);
  customProxyDomains();

  const byCountryNodes = {};
  const byCountryGroups = {};
  const countryGroups = [];
  for (const [code, pattern] of COUNTRIES) {
    const matched = classify(nodes, pattern);
    if (matched.length) {
      byCountryNodes[code] = matched;
      byCountryGroups[code] = GROUP[code];
      countryGroups.push(group(GROUP[code], "url-test", matched));
    }
  }

  const commonRegions = existing(byCountryNodes, ["HK", "JP", "SG", "US", "TW"]);
  // 五个地区已有独立组，手选仅列出其余节点。
  const groupedNodes = new Set();
  for (const code of commonRegions) {
    for (const name of byCountryNodes[code]) groupedNodes.add(name);
  }
  const manualNodes = nodes.filter((name) => !groupedNodes.has(name));
  const autoNodes = groupedNodes.size ? Array.from(groupedNodes) : nodes.slice();

  const countryChoices = ["HK", "JP", "SG", "US", "TW"].filter((code) => Object.prototype.hasOwnProperty.call(byCountryGroups, code)).map((code) => byCountryGroups[code]);
  // 应用选择顺序统一为总代理、已有地区、手选；默认跟随总代理。
  const serviceChoices = [GROUP.Proxies].concat(countryChoices, [GROUP.Manual]);
  const proxyChoices = [GROUP.Auto, GROUP.Fallback].concat(countryChoices, [GROUP.Manual, "DIRECT"]);
  const groups = [
    group(GROUP.Proxies, "select", proxyChoices),
    group(GROUP.AI, "select", serviceChoices.slice()),
    group(GROUP.TikTok, "select", serviceChoices.slice()),
    group(GROUP.Spotify, "select", serviceChoices.slice()),
    group(GROUP.Streaming, "select", serviceChoices.slice()),
    group(GROUP.YouTube, "select", serviceChoices.slice()),
    group(GROUP.Telegram, "select", serviceChoices.slice()),
    group(GROUP.Google, "select", serviceChoices.slice()),
    group(GROUP.GitHub, "select", serviceChoices.slice()),
    group(GROUP.Steam, "select", serviceChoices.slice()),
    group(GROUP.Bilibili, "select", ["DIRECT"].concat(existing(byCountryGroups, ["TW", "HK", "SG"]).map((code) => byCountryGroups[code]), [GROUP.Proxies, GROUP.Manual])),
    group(GROUP.Bahamut, "select", existing(byCountryGroups, ["TW", "HK"]).map((code) => byCountryGroups[code]).concat([GROUP.Proxies, GROUP.Manual])),
    group(GROUP.Microsoft, "select", ["DIRECT", GROUP.Proxies].concat(existing(byCountryGroups, ["HK", "JP", "SG", "US"]).map((code) => byCountryGroups[code]))),
    group(GROUP.Apple, "select", ["DIRECT", GROUP.Proxies].concat(existing(byCountryGroups, ["HK", "JP", "SG", "US"]).map((code) => byCountryGroups[code]))),
    group(GROUP.PayPal, "select", ["DIRECT", GROUP.Proxies].concat(existing(byCountryGroups, ["HK", "US", "SG"]).map((code) => byCountryGroups[code]))),
    group(GROUP.Final, "select", [GROUP.Proxies, "DIRECT", GROUP.Manual]),
    group(GROUP.Auto, "url-test", autoNodes, profile.autoInterval, 80),
    group(GROUP.Fallback, "fallback", autoNodes, profile.autoInterval),
    group(GROUP.Manual, "select", manualNodes.length ? manualNodes : ["REJECT"]),
  ].concat(countryGroups);

  const providers = buildRuleProviders(profile);
  const dnsConfig = { dns: config.dns && typeof config.dns === "object" && !Array.isArray(config.dns)
    ? Object.assign({}, config.dns) : config.dns };
  configureDns(dnsConfig, profile.preferH3);
  // 先检查保留字段的依赖，错误输入不能留下已修改一半的配置。
  const snifferDependencies = [];
  for (const field of ["force-domain", "skip-domain", "skip-src-address", "skip-dst-address"]) {
    for (const value of (config.sniffer && config.sniffer[field]) || []) {
      if (/^rule-set:/i.test(value)) snifferDependencies.push(...value.slice(9).split(","));
    }
  }
  retainDnsDependencies(config, dnsConfig.dns, groups, providers, snifferDependencies);
  config["proxy-groups"] = groups;
  config["rule-providers"] = providers;
  config.rules = buildRules(byCountryGroups);
  if (config.dns) config.dns = dnsConfig.dns;
  return config;
}

function main(config) {
  return transform(config);
}
