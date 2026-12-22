# P1：冷连接、测速、手机开销与规则重叠

> 历史基线记录：文中参数和建议对应审查当时的版本。当前 Smart、共享测速、DoH 和 CI 设置以仓库 README 为准。

基线：9f09a14，FlClash v0.9.7 所带 Windows Concord。使用 P0 公开来源快照、合成节点、临时目录和独立端口；未加载用户节点、未改系统代理、TUN、系统 DNS 或现用脚本。以下测量不要外推为 Android 真机结果。

## 1. DNS

同一 Windows 主机，5 次全新内核，单位 ms。沿用脚本的两条国内 DoH、引导 DNS、IPv4 和 prefer-h3 策略。只监听临时回环 DNS；使用 redir-host 作真实 A 查询对照，不模拟整套分流。

| 模式 | 首次 www.baidu.com | 同名重复 | 接着首次 www.bilibili.com |
|---|---:|---:|---:|
| Fake-IP 中位数 | 0.62 | 0.25 | 0.20 |
| 真实解析中位数 | 87.98 | 0.24 | 25.83 |

真实解析首次样本 102.43、84.41、87.98、81.67、93.54。Fake-IP 快只代表先交付合成 IP，真实解析开销可能移到后续连接；第二个域名不能视为同一域名的严格复用对照。

另用 curl 对同一百度 A 查询做 6 对 DoH GET，每对新进程、连续两次，校验 HTTP 200、DNS 成功和非空回答，第二次均无新连接。223.5.5.5 冷/复用 TTFB 中位数 95.4/24.8，首次范围 80–413；doh.pub 为 148.9/31.1，首次范围 129–285。此为客户端新连接，并非清空系统、递归 DNS 和服务端缓存。curl 与 Concord 的连接管理也不同。

Concord crates/dns/src/resolver.rs 有缓存及同查询合并，doh.rs 维护 HTTP 连接，HTTP/2 有单独保活设置。不要把 TCP keep-alive-idle 当成断线时间。暂不改 UDP、DoH、Fake-IP TTL 或保活。既往 IP 字面量经 TUN 的高延迟不能仅归因于目标域名解析。完整定位尚需同网络、同站点、同节点分别对照无 TUN、TUN 直连及代理，结合路由命中记录并区分 TCP、TLS 和 TTFB。本轮未开启真实代理、TUN。

## 2. 测速与切换

按 HK/JP/SG/TW/US 各 8/8/8/2/8 个构造 34 个 direct 假节点。按生成配置提取组参数，目标换为本机 204，间隔压缩至 2 秒，空闲观察 4.6 秒。两轮结果一致。

| 方案 | 桌面连接 / HEAD | 手机配置连接 / HEAD |
|---|---:|---:|
| 现状 | 102 / 204 | 102 / 102 |
| 仅五地区替换 Smart | 102 / 204 | 102 / 102 |
| 只留五地区（对照，不建议直接删除 Auto 和 Fallback） | 34 / 68 | 34 / 34 |

1.6 秒之后各组额外 HEAD 均为 0。crates/group/src/outbounds/build.rs 为静态组创建独立检查，check.rs 的首轮不受 lazy 限制，之后无触碰可跳过，单组内的轮次共享不等于跨组去重。urltest.rs 中 unified-delay 启用时同连接再发 HEAD。不能把 102 乘以每小时周期估算常态。真实节点可能失败、重试或不可复用。

切换对照：两个仅本地应答、不转发的测试端点；间隔 2 秒、容差 50 ms，关闭 lazy 和统一延迟以保持取样。首轮 A/B 设 15/190 ms，随后互换。url-test 和 smart 各观察 7 轮，均 A→B→B→B→B→B→B，均切换一次。仅采样组的默认选择，不代表 Smart 的站点记忆、实际下载或用户日常切换次数。

## 3. 手机

手机关闭统一延迟，减少了 HEAD，但本实验没有减少启动连接。Auto/Fallback 已为 900 秒，地区 600 秒，普通规则 48 小时、游戏下载 24 小时。建议保留 lazy 和当前间隔；优先研究避免不必要的整配置重载，或实验共享健康检查，不能以改分组候选或取消故障回退换取数字下降。不要根据 HEAD 次数推算省电比例。

未检测到已连接的 Android 调试设备。待按相同机型、亮度、信号、节点和应用负载做交替 A/B：记录两版各至少 3 轮屏灭空闲和固定浏览，比较每小时 UID 网络字节、唤醒、CPU 与电量变化；每版至少 5 次 Wi-Fi/移动网络往返，记录切换至首次有效响应的中位数、最慢值和失败次数。单次百分比不足以下结论。

## 4. 规则冲突

[候选明细](p1/overlaps.json) 为 94 对先后目标不同的规则，不是 94 个错误。按确切域名、后缀根、关键词、CIDR 网络地址和进程名找样本；不展开 5 条正则、5 条 ASN、GEOIP 或 MATCH，不模拟所有域名、进程与 IP 的组合。数字是示例命中数，不是请求频率。双端规则顺序相同。

- 正常优先级：prod.hjholdings.tv 先 JP 后 HuluUSA；images.steamusercontent.com 先 Steam 后直连；steamcontent.com 直连；googlevideo.com 先 YouTube 后 Google；Gemini 在 Google 之前。109.239.140.1 在样本中命中 Telegram，叠加可识别的 qbittorrent.exe 则先 DIRECT。32 种地区组合的回退由现有 regional-services 测试覆盖。
- 需复核：TikTok 上游包含 capcut.com、trae.ai、marscode.com 和 trae-api-sg.mchost.guru，不限于短视频。Disney 收录 shanghaidisneyresort.com 等乐园，上海站先 Streaming 后 cn。GitHub 的关键词令 hellogithub.com 等先于 cn。Microsoft 的共享 CDN 后缀使 appldnld.apple.com.edgesuite.net 先于 Apple；两组目前默认均 DIRECT，但手选不同出口时会有差异。
- 不建议整体提前 cn、Apple 或交换其与 Microsoft 的顺序。先选更精准且持续维护的来源，核验专用入口及共享域名后再改；不直接增加零散手写例外。上述只是规则选择结果，不能证明实际访问出现故障。

## 复现（仓库根目录 PowerShell）

    python scripts/measure_dns.py --core "C:/Program Files/FlClash/FlClashCore.exe"
    python scripts/measure_probes.py --core "C:/Program Files/FlClash/FlClashCore.exe"
    python scripts/check_overlaps.py --online

前两项仅运行独立测试进程，第一项会发送公开域名查询。第三项重新下载当前上游，结果可随名单变化；也可用 --snapshot 指定 P0 目录。切换和 curl 是本次额外对照，不属于上述三项自动测试。

## 后续本地修订（未发布）

- 新增 FlClash 可选 SHARE_REGION_PROBES。各地区通过 inline 节点池共用检查，Auto/Fallback 依次引用 HK、JP、SG、US、TW 的现有池，Manual 和其余地区仍用静态节点。共享方案使用地区的 600 秒周期，影响 Auto/Fallback 的周期，因此默认关闭。链式节点、跨地区重复匹配或存在不安全引用时保留静态方案。
- 重新以双端生成脚本运行 34 节点回环实验：原方案桌面 102 连接、204 HEAD，手机配置 102 连接、102 HEAD；共享方案桌面 34 连接、68 HEAD，手机配置 34 连接、34 HEAD。四种模式均通过 Concord 配置验证，不代表真实订阅长期运行、手动测速或 Android 耗电结果。
- 新版使用 MetaCubeX 的 tiktok.yaml，保留 Android 包名。Trae、CapCut、MarsCode 不再由旧的字节系宽泛名单指定走 TikTok。上海乐园由 disney@cn 提前直连；这不是只含 Disney+ 的全球名单，其他乐园仍可能匹配。GitHub 专用域名仍优先；补充名单移至 cn 后，HelloGitHub 和命中 cn 的旧头像 OSS 域名走直连。
- 以上修改后，按同一数据源复查 95 对不同目标的重叠，新增直连例外也算重叠。前文 94 对及所附 JSON 对应改动前的基线。Microsoft 的共享 CDN 与 Apple 的重叠仍存在：MetaCubeX apple 分类不覆盖已发现的两个 edgesuite.net 下载主机，直接将 AppleDomain 前移又会扩大 akadns.net 的接管范围，暂不改动。
