# FlClash 0.9.7 / Concord 兼容性审查

> 历史基线记录：文中参数和建议对应审查当时的版本。当前 Smart、共享测速、DoH 和 CI 设置以仓库 README 为准。

基线：clash-overrides 9f09a14，FlClash v0.9.7（d488ab6），其 concord 子模块为 75f4014f32e149732979cf167485820199263400。以下为该组合的检查记录，不是对未来上游的保证。未修改订阅、代理设置、分流或测速参数。

## 结论

没有发现阻止两版加载的问题。先保持双端现有策略。不要因新版接受某个键就判定它仍然有效，也不要为清理旧键而破坏旧内核兼容。

| 项目 | 行为、影响与建议 | 核对位置（相对 Concord 仓库） |
|---|---|---|
| JS 和 DNS | 新版在来源限制前执行 main，脚本应视输入为未清理订阅。双端实际执行输出的规则及来源 URL 与 Node 一致。本机最近保存的国内、直连、策略 DNS、fallback、增强模式和地址池与脚本一致。DNS 覆写可能替换列表，换订阅后应检查最终值。 | docs/usage.md，crates/dns/src/build.rs、matchers.rs |
| TCP 保活 | 内核未指定时为 300 秒空闲、75 秒间隔；本机最终配置显式为 15/30 秒，不能套用内核默认值。idle 表示开始探测，并非到期关闭连接。Android 不启用该 TCP 保活。 | docs/compatibility.md，FlClash lib/models/clash_config.dart |
| TCP 并发、统一延迟 | 本机两项均开。前者影响多地址建连，后者影响 URL 测速，不等于加速所有网页。 | crates/net/src/dial.rs、crates/group/src/urltest.rs |
| TUN | stack 被接受但不生效，切换 mips、system、mixed 不是这一内核的优化手段。DNS 接管解析时去掉协议前缀，按目的地址和端口匹配。保留两条 53 端口配置兼容旧内核。 | crates/config/src/keys.rs、crates/tun/src/dns.rs |
| 嗅探 | HTTP、TLS、QUIC 均有对应协议支持，桌面最终配置三项齐全；保留显式关闭及排除项。是否改善冷连接需实测。 | crates/config/src/sniffer.rs、crates/tunnel/src/sniff/ |
| GeoData | geodata-loader 和 geox-url.geoip 不生效；并非 GEOIP 规则失效。IP 地区查 mmdb，ASN 查 ASN.mmdb，域名查 GeoSite.dat。保留兼容项。 | crates/config/src/keys.rs、docs/usage.md |
| 进程 | always 在普通路由开始前查进程，strict 按需查。本机按应用流量统计开启，且保存的模式也是 always。统计开启会强制 always；如要对比 strict，需同时关统计和始终查进程。不要改成 off，否则进程直连失去依据。 | crates/tunnel/src/route.rs；FlClash lib/models/clash_config.dart 的 forTrafficStatistics、lib/views/config/general.dart |
| no-resolve | 限制该规则主动解析，不阻止已有 IP 命中，也不约束后续其他规则。保留 BT 在自定义之后、平台之前的顺序。 | crates/rules/src/compile.rs |
| 原订阅警告 | 单独注入 clash-for-android、profile.tracing 各产生一条警告，均不影响加载。后续只清理这两个字段，不能整段删除 profile。 | crates/config/src/keys.rs，双端 -t 对照 |

## 上游健康检查

本轮 38 个规则集按非重复项比较，与本机缓存一致。Apple 和 Global 拆分后的并集分别为 1592、35278 条，与完整表一致；U-NEXT、Radiko、NHK 启动快照与上游一致。GameDownload 对默认 Python 请求头曾返回 403，采用带客户端标识的请求头复查成功，不能据一次 403 判定名单下架。

最新、安装包和本机 GeoSite 的 12 个引用均有记录，包括仅在 DNS 使用的 gfw 及带 @cn 的子集。内置 openai / google-gemini 分别 29 / 50 条，本机和本轮上游为 30 / 58 条。GeoIP、ASN 检查了 MaxMind 元数据标记，未逐条核对 IP 归属。

## 复查

需要 Python、PyYAML、Node。仓库根目录下执行（PowerShell）：

    python scripts/build_flclash.py --check
    python scripts/check_flclash.py --online --core "C:/Program Files/FlClash/FlClashCore.exe" --geo "C:/Program Files/FlClash/data/flutter_assets/assets/data/GEOSITE.dat" --geo "$env:APPDATA/com.follow/clash/GEOSITE.dat"

不带 --core 跳过内核，不带 --geo 仅检查上游 GeoSite。--snapshot 可代替 --online，目录下放以 provider 名命名的原始响应（无扩展名）、Apple_Classical、Global_Classical、geosite.dat、geoip.metadb、asn.mmdb。在线检查只读取公共来源，不读取订阅或覆盖缓存。

scripts/rule_counts.json 是本轮上游唯一条目数基线，不是自动更新文件。无法访问、空表、异常格式、未知规则类型、缺失分类、新增或移除来源、相比基线减少至少 20%、拆分不一致、启动快照差异都会使检查非零退出。20% 是人工复核阈值，不代表低于阈值的变动一定安全。上游不同文件并非原子更新，拆分告警须复查并可用 scripts/check_rule_scope.py --commit 固定同一提交。审核后再人工更新基线。

Concord -t 和 -t --android 只运行合成订阅并检查生成配置，不启动代理，不等于真实联网、全部规则实际命中、Android 真机或功耗测试。未接入定时 CI。

源码：
https://github.com/concord-net/FlClash/tree/v0.9.7
https://github.com/concord-net/concord/tree/75f4014f32e149732979cf167485820199263400
