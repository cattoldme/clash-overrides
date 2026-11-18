# Clash 通用分流覆写

给已有的机场订阅加上按应用分流、地区选节点和国内直连。**主要支持 FlClash（Windows / Android）**，也提供 Clash Verge Rev 的两份配套文件。文件名里的 LinkCube 是历史名称，其他机场也可以使用。

## 我的订阅能用吗？

兼容性取决于订阅怎么提供节点。

| 订阅格式 | 脚本的处理方式 |
| --- | --- |
| 节点直接列在 `proxies:` 下 | 重建策略组、规则集和分流规则。保留节点的协议、地址、端口和凭据。 |
| 有非空的 `proxy-providers:`，包括同时有 `proxies:` 的订阅 | JS 跳过分流重建。Clash Verge Rev 中如果另加了配套 YAML，YAML 仍会生效。 |

地区组按节点名称中的地区名、缩写或旗帜归类。能认出香港、日本、新加坡、美国、台湾就生成对应的 HK、JP、SG、US、TW 组，其余有效节点放进 `Manual`。订阅里的节点和线路仍由机场提供。

## FlClash

**选择一个 JS 脚本**，脚本已经包含基础配置。

- [Windows 桌面版](https://raw.githubusercontent.com/cattoldme/clash-overrides/refs/heads/main/flclash-single.js)
- [Android 省电版](https://raw.githubusercontent.com/cattoldme/clash-overrides/refs/heads/main/flclash-mobile.js)

1. 导入机场订阅，确认原订阅可用。保存一份现有的扩展设置，方便恢复。
2. 在 FlClash 的脚本管理页选择 **＋ → 从 URL 导入**，复制上面的脚本链接。也可下载 JS 后从本地导入。
3. 打开订阅的 **扩展**，选择 **脚本** 模式，并选中刚导入的脚本。
4. 首次使用先同步完整 GeoSite，再点 **立即应用**。切到规则模式，看到 `AI`、`Streaming`、`Manual` 等分组后，就可以选各组使用的出口。

**GeoSite 缺分类时**，例如报 `list unext not found in GEOSITE.dat`，打开 **工具 → 资源 → 地理资源 → GEOSITE**，将下载地址设为 [MetaCubeX 完整 GeoSite 包](https://github.com/MetaCubeX/meta-rules-dat/releases/download/latest/geosite.dat)。保存后长按该项选 **同步**，等更新完成再应用订阅。精简包缺少部分分流需要的分类。GeoSite、机场订阅和脚本是三项独立更新。 [FlClash v0.9.3 资源页源码](https://github.com/chen08209/FlClash/blob/be84736605527034689c95bf27828ff27d912c5e/lib/views/resources.dart#L507-L565)

<details>
<summary>桌面版与手机版的设置差异</summary>

| 设置 | Windows 桌面版 | Android 省电版 |
| --- | ---: | ---: |
| Auto / Fallback 测速周期 | 5 分钟 | 15 分钟 |
| 地区组测速周期 | 10 分钟 | 10 分钟 |
| 普通规则集更新 | 24 小时 | 48 小时 |
| 游戏下载规则集更新 | 12 小时 | 24 小时 |
| 地理数据建议更新周期 | 24 小时 | 72 小时 |
| 统一延迟 | 开 | 关 |

两版的分流规则和默认出口相同。手机版主要靠降低测速和更新频率减少后台工作，实际续航取决于设备和网络。启动时仍会做首次测速。

FlClash v0.9.3 由客户端管理地理数据地址、自动更新周期、进程识别和保活。统一延迟、TCP 并发和地理数据加载器可被客户端选中的覆写项覆盖。切换脚本后，可在最终配置里核对这些值。 [FlClash 最终配置生成](https://github.com/chen08209/FlClash/blob/be84736605527034689c95bf27828ff27d912c5e/lib/common/task.dart#L189-L280)

Windows 的 TUN 默认 `any:53` 已匹配进入 TUN 的 TCP 和 UDP 53 请求。Android 用独立的 VPN DNS 接管设置，实际效果需结合设备流量核对。DoH、DoT 及绕过 TUN 的流量在这个端口接管范围之外。 [TCP/UDP 匹配](https://github.com/chen08209/Clash.Meta/blob/024245dc72bc92f48237f865119afe0cd53ac9e6/listener/sing_tun/dns.go#L21-L40) · [Android VPN 路径](https://github.com/chen08209/FlClash/blob/be84736605527034689c95bf27828ff27d912c5e/core/tun/tun.go#L64-L98)

</details>

## Clash Verge Rev

本项目对 Clash Verge Rev 做基础适配。右键 **订阅** 里的目标卡片，将 [配套 YAML](https://raw.githubusercontent.com/cattoldme/clash-overrides/refs/heads/main/linkcube-generic-merge.yaml) 粘贴到 **扩展配置**，将 [通用 JS](https://raw.githubusercontent.com/cattoldme/clash-overrides/refs/heads/main/linkcube-generic.js) 粘贴到同一订阅的 **扩展脚本**。保存后重新应用，检查新分组是否出现。客户端会先合并 YAML，再执行 JS。 [官方扩展说明](https://www.clashverge.dev/guide/extend.html)

应用设置仍管理端口、模式、全局 IPv6、统一延迟和客户端接管的 TUN 项。原订阅如果有自己的内网 DNS 或 Fake-IP 例外，先备份，并把需要保留的条目合并进配套 YAML 的对应字段。Verge 会整项替换 YAML 里写出的 DNS 子字段，例如 `nameserver-policy` 和 `fake-ip-filter`。 [配置优先级和合并规则](https://www.clashverge.dev/guide/extend.html)

以 Clash Verge Rev v2.5.10 的源码和文档核对了扩展顺序，并用样例订阅验证两份文件能生成通过 Mihomo 检查的配置。检查范围为配置生成与校验。 [v2.5.10 发布说明](https://github.com/clash-verge-rev/clash-verge-rev/releases/tag/v2.5.10)

## 流量默认走哪里？

| 流量 | 默认出口 |
| --- | --- |
| 命中内网或国内规则的流量、最后判定为中国 IP 的未分类目标 | `DIRECT` |
| ChatGPT / OpenAI、Gemini（含 AI Studio、NotebookLM）、Claude、Grok | `AI`，默认跟随 `Proxies` |
| Netflix、Disney+、HBO Max、Prime Video、Crunchyroll、Paramount+ | `Streaming`，默认跟随 `Proxies` |
| TikTok、Spotify、YouTube、Telegram、Google、GitHub、Steam 商店与社区 | 各有独立分组，默认跟随 `Proxies` |
| Bilibili、Apple、Microsoft、PayPal、已知游戏下载 CDN | `DIRECT`。Bilibili 还可选 TW / HK / SG 等出口。 |
| 巴哈姆特动画疯 | 优先 TW，其次 HK，再回到 `Proxies` |
| 日本地区服务（mora、Hulu 日本版等）、Hulu 美版 / Peacock / Pandora、myTV SUPER | 分别走 JP、US、HK。缺对应地区时用 `Proxies`。 |
| 其余流量 | `Final`，默认跟随 `Proxies` |

多数应用组可以选总代理、订阅内实际存在的地区组或 `Manual`。`Proxies` 初始选择 `Auto`。没有其他地区的节点时，`Manual` 只显示 `REJECT` 占位，选中会拒绝流量。客户端保存过的选择可能优先于初始设置。测速反映节点到测试地址的连通性，地区播放要用实际账号和线路验证。

地区服务优先于通用应用分流。Hulu 日版的 `prod.hjholdings.tv` 及其子域走日本规则，Paramount+ 与其他平台共用的 `link.theplatform.com` 跟随 `Proxies`。Steam 的已知网页例外优先于游戏下载直连。上游维护名单可能包含同品牌的其他服务，例如 TikTok 名单包含部分 CapCut 域名。

## 更新和排查

- **更新脚本**。FlClash 用脚本菜单里的 **同步**。Clash Verge Rev 重新获取同一版本的 YAML 和 JS，更新两个扩展。规则集则由客户端按周期从上游下载。
- **分组没出现**。确认绑定到了正在使用的订阅，检查订阅是否由 `proxy-providers` 提供节点。应用时报重名或链式代理错误时，按错误信息处理节点重名或旧分组引用。
- **想恢复原订阅**。在 FlClash 解绑当前脚本，或在 Clash Verge Rev 恢复该订阅的扩展备份，然后重新应用并检查出口选择。
- **自定义直连或代理**。在 JS 顶部的 `CUSTOM_DIRECT_DOMAINS` 或 `CUSTOM_PROXY_DOMAINS` 填写域名后缀，比如 `example.com`。只填写域名。更具体的后缀优先，相同后缀同时填写时代理优先。内网域名也应保留对应的内网 DNS。
- **图标和节点名字**。图标从仓库加载，缓存失效或图片不可用时客户端可能只显示首字母。TW 组与台湾节点旗帜显示为中国国旗，地区仍归入 TW。 [图标来源与许可](icons/README.md)

<details>
<summary>规则来源与维护检查</summary>

规则集来自 [blackmatrix7](https://github.com/blackmatrix7/ios_rule_script)、[MetaCubeX](https://github.com/MetaCubeX/meta-rules-dat)、[Hawaiine](https://github.com/Hawaiine/mihomo-rules/blob/main/ruleset/mora/mora.yaml)、[liandu2024](https://github.com/liandu2024/clash/blob/main/list/Crunchyroll.list)、[Sukka](https://ruleset.skk.moe/Clash/domainset/game-download.txt) 和 [caserangle](https://github.com/caserangle/clash-rule)。Global 与 Apple 的域名名单、其余规则分别下载，维护时用同一上游提交核对两份名单合起来是否完整。运行时两份文件各自更新。

改动通用 JS、配套 YAML 或桌面/手机版参数后，先从仓库根目录执行 `python scripts/build_flclash.py` 生成单文件，再运行以下检查。Python 检查依赖 PyYAML。

```sh
node --test tests/*.test.cjs
python -m unittest discover -s tests -p 'test_*.py'
python scripts/build_flclash.py --check
python scripts/check_rule_scope.py --snapshot tests/fixtures
```

`MIHOMO_BIN` 可指向本地 Mihomo 可执行文件，用于额外的回环测试。核对最新上游名单时，可用 `python scripts/check_rule_scope.py --commit <blackmatrix7完整提交SHA>`。离线规则快照来源见 [reviewed-sources.json](tests/fixtures/reviewed-sources.json)。

</details>
