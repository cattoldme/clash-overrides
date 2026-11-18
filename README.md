# Clash 通用分流覆写

给已有的机场订阅加上按应用分流、地区选节点和国内直连。**主要支持 FlClash（Windows / Android）**。另提供 Clash Verge Rev 配套文件，尚未做客户端实测。

## 我的订阅能用吗？

兼容性取决于订阅怎么提供节点。

| 订阅格式 | 脚本的处理方式 |
| --- | --- |
| 节点直接列在 `proxies:` 下 | 重建策略组、规则集和分流规则。保留节点的协议、地址、端口和凭据。 |
| 有非空的 `proxy-providers:`，包括同时有 `proxies:` 的订阅 | JS 跳过分流重建。Clash Verge Rev 中如果另加了配套 YAML，YAML 仍会生效。 |

地区组按节点名称中的地区名、缩写或旗帜归类。能认出香港、日本、新加坡、美国、台湾就生成对应的 HK、JP、SG、US、TW 组，其余有效节点放进 `Manual`。订阅里的节点和线路仍由机场提供。

## FlClash

**选择一个 JS 脚本**，脚本已经包含基础配置。

- **Windows 桌面版**\
  `https://raw.githubusercontent.com/cattoldme/clash-overrides/refs/heads/main/flclash-single.js`
- **Android 省电版**\
  `https://raw.githubusercontent.com/cattoldme/clash-overrides/refs/heads/main/flclash-mobile.js`

1. 导入机场订阅，确认原订阅可用。保存一份现有的扩展设置，方便恢复。
2. 在 FlClash 的脚本管理页选择 **＋ → 从 URL 导入**，复制上面的脚本链接。也可下载 JS 后从本地导入。
3. 打开订阅的 **扩展**，选择 **脚本** 模式，并选中刚导入的脚本。
4. 首次使用先同步完整 GeoSite，再点 **立即应用**。切到规则模式，看到 `AI`、`Streaming`、`Manual` 等分组后，就可以选各组使用的出口。

**GeoSite 缺分类时**，例如报 `list unext not found in GEOSITE.dat`，打开 **工具 → 资源 → 地理资源 → GEOSITE**，将下载地址改为下面的 MetaCubeX 完整 GeoSite 包。

`https://github.com/MetaCubeX/meta-rules-dat/releases/download/latest/geosite.dat`

保存后长按该项选 **同步**，等更新完成再应用订阅。精简包缺少部分分流需要的分类。GeoSite、机场订阅和脚本是三项独立更新。

FlClash v0.9.3 资源页源码 `https://github.com/chen08209/FlClash/blob/be84736605527034689c95bf27828ff27d912c5e/lib/views/resources.dart#L507-L565`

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

FlClash v0.9.3 由客户端管理地理数据地址、自动更新周期、进程识别和保活。统一延迟、TCP 并发和地理数据加载器可被客户端选中的覆写项覆盖。切换脚本后，可在最终配置里核对这些值。

FlClash 最终配置生成源码 `https://github.com/chen08209/FlClash/blob/be84736605527034689c95bf27828ff27d912c5e/lib/common/task.dart#L189-L280`

Windows 的 TUN 默认 `any:53` 已匹配进入 TUN 的 TCP 和 UDP 53 请求。Android 用独立的 VPN DNS 接管设置，实际效果需结合设备流量核对。DoH、DoT 及绕过 TUN 的流量在这个端口接管范围之外。

- TCP/UDP 匹配源码 `https://github.com/chen08209/Clash.Meta/blob/024245dc72bc92f48237f865119afe0cd53ac9e6/listener/sing_tun/dns.go#L21-L40`
- Android VPN 路径源码 `https://github.com/chen08209/FlClash/blob/be84736605527034689c95bf27828ff27d912c5e/core/tun/tun.go#L64-L98`

</details>

## Clash Verge Rev（未做客户端实测）

**尚未在 Clash Verge Rev 客户端中验证导入、应用配置或实际联网。** 目前只对照 v2.5.10 的源码核对了扩展顺序，并用 Mihomo 校验了样例配置。

v2.5.10 发布说明 `https://github.com/clash-verge-rev/clash-verge-rev/releases/tag/v2.5.10`

试用时先下载下面两个文件。右键 **订阅** 里的目标卡片，把 YAML 的内容粘贴到 **扩展配置**，把 JS 的内容粘贴到同一订阅的 **扩展脚本**。保存后重新应用，检查新分组是否出现。客户端会先合并 YAML，再执行 JS。

- **配套 YAML**\
  `https://raw.githubusercontent.com/cattoldme/clash-overrides/refs/heads/main/clash-overrides-merge.yaml`
- **通用 JS**\
  `https://raw.githubusercontent.com/cattoldme/clash-overrides/refs/heads/main/clash-overrides.js`

应用设置仍管理端口、模式、全局 IPv6、统一延迟和客户端接管的 TUN 项。原订阅如果有自己的内网 DNS 或 Fake-IP 例外，先备份，并把需要保留的条目合并进配套 YAML 的对应字段。Verge 会整项替换 YAML 里写出的 DNS 子字段，例如 `nameserver-policy` 和 `fake-ip-filter`。

官方扩展说明（含配置优先级和合并规则） `https://www.clashverge.dev/guide/extend.html`

## 流量默认走哪里？

桌面版和手机版使用同一套分流。规则模式下，按下面的表格从上往下检查，先命中的可用规则优先。`DIRECT` 表示直连，`AI → Proxies` 表示进入 `AI` 分组，初始跟随总代理。域名是上游名单里的例子，完整名单会随上游更新。上游规则的下载地址可在下方展开复制。

### 内网和自定义规则

| 流量 | 匹配内容 | 出口 | 规则来源 |
| --- | --- | --- | --- |
| 已知的本地、内网和特殊 IP | IPv4：`127.0.0.0/8`、`10.0.0.0/8`、`172.16.0.0/12`、`192.168.0.0/16`、`100.64.0.0/10`、`169.254.0.0/16`、`224.0.0.0/4`、`255.255.255.255/32`。<br>IPv6：`::1/128`、`fc00::/7`、`fe80::/10`、`ff00::/8`。 | `DIRECT` | 本项目的固定 IP 范围 |
| 常见内网域名 | `localhost`、`lan`、`local`、`home.arpa`、`internal`、`localdomain` 及其子域名 | `DIRECT` | 本项目的 `LAN_DOMAINS` |
| 其他本地域名 | GeoSite 的本地域名分类，例如 `router.asus.com` | `DIRECT` | MetaCubeX GeoSite · `private` |
| 用户自定义域名 | 脚本顶部填写的域名及其子域名。更具体的后缀优先，相同后缀同时填写时代理优先。 | `DIRECT` 或 `Proxies` | 本项目的 `CUSTOM_DIRECT_DOMAINS`、`CUSTOM_PROXY_DOMAINS`，初始为空 |

### 地区限定服务

这些规则直接指向地区分组。订阅没有对应地区的节点时，自动改走 `Proxies`。日本有 10 项服务，Hulu 日版接口另有一条优先匹配的例外。

| 地区与服务 | 匹配内容 | 出口 | 规则来源 |
| --- | --- | --- | --- |
| 日本 · Hulu 日版接口例外 | `prod.hjholdings.tv` 及其子域名。美版名单也收录了这个后缀，因此在美版前先分到日本。 | `JP` | 本项目的优先规则，依据 blackmatrix7 · `HuluUSA` 的重叠条目 |
| 日本 · ABEMA | `abema.tv`、`abema.io`、`abematv.akamaized.net`。上游也收录 `ameblo.jp` 和 `winticket.jp`。 | `JP` | blackmatrix7 · `Abema` |
| 日本 · DMM | `dmm.com`、`dmm.co.jp`、`dmmapis.com`，以及名单中的固定 IP | `JP` | blackmatrix7 · `DMM` |
| 日本 · Hulu 日版 | `hulu.jp`、`happyon.jp`、`hjholdings.jp` | `JP` | blackmatrix7 · `HuluJP` |
| 日本 · Niconico（ニコニコ） | `nicovideo.jp`、`nicoseiga.jp`、`nicomanga.jp` | `JP` | blackmatrix7 · `Niconico` |
| 日本 · TVer | `tver.jp`、`tver.co.jp`、`dogatch.jp` | `JP` | blackmatrix7 · `TVer` |
| 日本 · U-NEXT | `unext.jp`、`unext.co.jp`、`nxtv.jp` | `JP` | MetaCubeX GeoSite · `unext` |
| 日本 · radiko | `radiko.jp`、`radiko-cf.com`、`smartstream.ne.jp` | `JP` | MetaCubeX GeoSite · `radiko` |
| 日本 · NHK | `nhk.jp`、`nhk.or.jp`、`nhkworld.jp` | `JP` | MetaCubeX GeoSite · `nhk` |
| 日本 · DLsite | `dlsite.com`、`dlsite.jp`、`ci-en.net`、`chobit.cc` | `JP` | MetaCubeX GeoSite · `dlsite` |
| 日本 · mora 音乐商店 | `mora.jp` 及其子域名 | `JP` | Hawaiine · `mora.yaml` |
| 美国 · Hulu 美版 | `hulu.com`、`huluim.com`、`hulu.playback.edge.bamgrid.com`，以及名单里的 Android 进程名 `com.hulu.plus` | `US` | blackmatrix7 · `HuluUSA` |
| 美国 · Peacock | `peacocktv.com` 及其子域名 | `US` | blackmatrix7 · `Peacock` |
| 美国 · Pandora | `pandora.com`、`p-cdn.us` | `US` | blackmatrix7 · `Pandora` |
| 香港 · myTV SUPER | `mytvsuper.com` 及其子域名 | `HK` | MetaCubeX 规则集 · `mytvsuper` |

### 应用、流媒体和游戏下载

| 流量 | 匹配内容 | 初始出口 | 规则来源 |
| --- | --- | --- | --- |
| Steam 商店和社区网页 | `store.steampowered.com`、`steamcommunity.com`、`images.steamusercontent.com` 等。另匹配含 `steamcloud` 的域名、完整域名 `steamstore-a.akamaihd.net` 和 `steamcommunity-a.akamaihd.net`，以及 `steam-chat.com` 和其子域名。这些网页规则先于下载直连。 | `Steam → Proxies` | caserangle · `steamstore.yaml`，加上本项目的四条网页补充规则 |
| Steam 中国及已知下载地址 | `steamchina.com`、`dl.steam.clngaa.com`、`steamcontent.com` 等。前一行的网页例外优先。 | `DIRECT` | blackmatrix7 · `SteamCN` |
| 游戏下载 CDN | Steam、Epic、暴雪等下载域名，例如 `steampipe.akamaized.net`、`download.epicgames.com`、`cdn.blizzard.com` | `DIRECT` | Sukka · `game-download.txt` |
| ChatGPT / OpenAI | `chatgpt.com`、`openai.com`、`oaistatic.com` | `AI → Proxies` | MetaCubeX GeoSite · `openai` |
| Gemini、AI Studio 和 NotebookLM | `gemini.google.com`、`aistudio.google.com`、`notebooklm.google.com` | `AI → Proxies` | MetaCubeX GeoSite · `google-gemini` |
| Claude / Anthropic | `claude.ai`、`claude.com`、`anthropic.com` | `AI → Proxies` | MetaCubeX GeoSite · `anthropic` |
| Grok / xAI | `grok.com`、`x.ai` | `AI → Proxies` | MetaCubeX GeoSite · `xai` |
| Microsoft 国内服务 | 微软分类里带国内标记的条目，例如 `windowsupdate.com` | `DIRECT` | MetaCubeX GeoSite · `microsoft@cn` |
| Apple 国内服务 | `apps.apple.com`、`appldnld.apple.com`、`cdn-cn1.apple-mapkit.com` 等国内可用条目 | `DIRECT` | MetaCubeX GeoSite · `apple-cn` |
| 国内游戏服务 | `leagueoflegends.cn`、`nintendoswitch.cn`、`xboxlive.cn` 等标记为国内的游戏条目 | `DIRECT` | MetaCubeX GeoSite · `category-games@cn` |
| YouTube | `youtube.com`、`youtu.be`、`googlevideo.com`、`ytimg.com` | `YouTube → Proxies` | MetaCubeX 规则集 · `youtube` |
| Prime Video | `primevideo.com`、`amazonvideo.com`、`aiv-cdn.net` | `Streaming → Proxies` | MetaCubeX 规则集 · `primevideo` |
| Netflix | `netflix.com`、`nflxvideo.net`、`nflximg.net` | `Streaming → Proxies` | MetaCubeX 规则集 · `netflix` |
| Disney+ | `disneyplus.com`、`disney-plus.net`、`bamgrid.com` | `Streaming → Proxies` | MetaCubeX 规则集 · `disney` |
| HBO Max | `hbomax.com`、`max.com`、`hbo.com` | `Streaming → Proxies` | MetaCubeX 规则集 · `hbo` |
| Crunchyroll | `crunchyroll.com`、`crunchyrollcdn.com`、`crunchyrollsvc.com` | `Streaming → Proxies` | liandu2024 · `Crunchyroll.list` |
| 共用播放接口 | NBC 等平台也使用的完整域名 `link.theplatform.com`，优先于下一行的 Paramount+ 名单 | `Proxies` | 本项目的优先规则，依据 blackmatrix7 · `ParamountPlus` 的共用条目 |
| Paramount+ | `paramountplus.com`、`pplusstatic.com`、`cbsaavideo.com`。共用接口走上一行。 | `Streaming → Proxies` | blackmatrix7 · `ParamountPlus` |
| TikTok | `tiktok.com`、`tiktokcdn.com`，上游还收录部分 CapCut 域名，如 `capcut.com` | `TikTok → Proxies` | blackmatrix7 · `TikTok` |
| Spotify | `spotify.com`、`spotifycdn.com`、`scdn.co` | `Spotify → Proxies` | blackmatrix7 · `Spotify` |
| Telegram | `telegram.org`、`t.me`、`telegra.ph`，以及上游收录的 IP 网段 | `Telegram → Proxies` | blackmatrix7 · `Telegram` |
| Google | `google.com`、`gmail.com`、`googleapis.com`、`gstatic.com` 等。Gemini 和 YouTube 已在前面单独匹配。 | `Google → Proxies` | blackmatrix7 · `Google` |
| GitHub | `github.com`、`githubusercontent.com`、`githubassets.com` | `GitHub → Proxies` | blackmatrix7 · `GitHub` |
| Bilibili | `bilibili.com`、`bilibili.tv`、`bilivideo.com`、`b23.tv` | `Bilibili → DIRECT` | blackmatrix7 · `BiliBili` |
| 巴哈姆特 | `gamer.com.tw`、`bahamut.com.tw`、`bahamut.akamaized.net` | `Bahamut → TW`，缺 `TW` 用 `HK`，两个都缺时用 `Proxies` | blackmatrix7 · `Bahamut` |
| Microsoft 通用名单 | `microsoft.com`、`office.com`、`onedrive.com`、`xbox.com` 等剩余条目 | `Microsoft → DIRECT` | blackmatrix7 · `Microsoft` |
| Apple 通用名单 | `apple.com`、`icloud.com`、`mzstatic.com` 等剩余条目。先匹配域名名单，再匹配关键词、IP、进程等其余条目。 | `Apple → DIRECT` | blackmatrix7 · `Apple_Domain.yaml`、`Apple.yaml` |
| PayPal | `paypal.com`、`paypalobjects.com` | `PayPal → DIRECT` | blackmatrix7 · `PayPal` |
| PT / BT Tracker | 私有和公开 Tracker 名单中的地址，例如 `torrentleech.org`、`m-team.cc` | `DIRECT` | blackmatrix7 · `PrivateTracker` |
| Steam 通用名单 | `steampowered.com`、`steamcommunity.com`、`steamstatic.com` 等剩余条目。商店与下载的专门规则已经在前面匹配。 | `Steam → Proxies` | blackmatrix7 · `Steam` |

### 通用名单和最后的兜底

前面的固定 IP 范围和规则集带有 `no-resolve`。判断其中的 IP 条目时，内核只用已有的目标 IP。对于一直未分类的域名，走到内网和中国 IP 兜底时才会为这些规则主动解析。

| 流量 | 匹配内容 | 初始出口 | 规则来源 |
| --- | --- | --- | --- |
| 国内域名 | `qq.com`、`taobao.com`、`jd.com` 等国内域名 | `DIRECT` | MetaCubeX GeoSite · `cn`，上游采用 blackmatrix7 的 `ChinaMax_Domain` |
| BT 客户端 | 按内核识别到的进程名匹配。<br>qBittorrent：`qbittorrent`、`qbittorrent.exe`、`qbittorrent-nox`。<br>Transmission：`Transmission`、`Transmission.exe`、`transmission-daemon`、`transmission-qt`、`transmission-qt.exe`。<br>µTorrent 和 BitComet：`uTorrent`、`uTorrent.exe`、`BitComet`、`BitComet.exe`、`BitComet_x64.exe`。 | `DIRECT` | 本项目的 `BT_PROCESSES` |
| Global 通用代理名单 | 先匹配域名名单，如 `wikipedia.org`、`reddit.com`，再匹配关键词、IP、进程等其余条目 | `Proxies` | blackmatrix7 · `Global_Domain.yaml`、`Global.yaml` |
| 剩余目标解析到内网 IP | 前面的规则都未命中时，内核可解析目标域名。先检查回环、私网等内置范围，再补查 `100.64.0.0/10`。 | `DIRECT` | Mihomo 内置 `GEOIP,lan`，加上本项目的共享地址段规则 |
| 剩余目标属于中国 IP | 用目标 IP 查库，匹配 `GEOIP,CN` | `DIRECT` | 当前客户端加载的 GeoIP 库，本项目默认指定 MetaCubeX 的 `geoip.metadb` / `geoip.dat` |
| 其余流量 | 前面均未匹配时，由 `MATCH` 兜底 | `Final → Proxies` | 本项目定义的 `Final` 分组 |

### 默认选项和手动切换

| 分组 | 可选出口，按界面顺序 |
| --- | --- |
| `Proxies` 总代理 | `Auto`（初始选择）、`Fallback`、已有的 `HK / JP / SG / US / TW`、`Manual`、`DIRECT` |
| `AI`、`TikTok`、`Spotify`、`Streaming`、`YouTube`、`Telegram`、`Google`、`GitHub`、`Steam` | `Proxies`（初始选择）、已有的 `HK / JP / SG / US / TW`、`Manual` |
| `Bilibili` | `DIRECT`（初始选择）、已有的 `TW / HK / SG`、`Proxies`、`Manual` |
| `Bahamut` | 已有的 `TW / HK`、`Proxies`、`Manual`，以可用的第一项为初始选择 |
| `Microsoft`、`Apple` | `DIRECT`（初始选择）、`Proxies`、已有的 `HK / JP / SG / US` |
| `PayPal` | `DIRECT`（初始选择）、`Proxies`、已有的 `HK / US / SG` |
| `Final` | `Proxies`（初始选择）、`DIRECT`、`Manual` |

`Auto` 按测速结果选节点，`Fallback` 按顺序选择第一个可用节点。`Manual` 只列出五个地区组以外的节点，列表为空时用 `REJECT` 占位。客户端之前保存的选择可能优先于初始设置。测速反映节点到测试地址的连通性，地区播放要用实际账号和线路验证。


<details>
<summary>规则来源与完整地址</summary>

感谢维护这些名单的作者和社区。脚本使用原始规则集，GeoSite 分类则由客户端实际加载的 `geosite.dat` 匹配。表中的 GeoSite YAML 便于查看该分类下的常见域名。

MetaCubeX 的仓库记录了汇编所用的社区项目，包括 v2fly 的域名名单和 Loyalsoldier 的 GeoIP 数据。

- MetaCubeX 下载与致谢 `https://github.com/MetaCubeX/meta-rules-dat#致谢`
- v2fly 域名名单 `https://github.com/v2fly/domain-list-community`
- Loyalsoldier GeoIP 数据 `https://github.com/Loyalsoldier/geoip`
- blackmatrix7 国内域名名单 `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/ChinaMax/ChinaMax_Domain.yaml`
- Mihomo 路由规则说明 `https://wiki.metacubex.one/config/rules/`

| 维护者 | 规则或数据库 | 原始地址 |
| --- | --- | --- |
| blackmatrix7 | `PrivateTracker.yaml` | `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/PrivateTracker/PrivateTracker.yaml` |
| blackmatrix7 | `Global.yaml` | `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/Global/Global.yaml` |
| blackmatrix7 | `Abema.yaml` | `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/Abema/Abema.yaml` |
| blackmatrix7 | `DMM.yaml` | `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/DMM/DMM.yaml` |
| blackmatrix7 | `HuluJP.yaml` | `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/HuluJP/HuluJP.yaml` |
| blackmatrix7 | `HuluUSA.yaml` | `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/HuluUSA/HuluUSA.yaml` |
| blackmatrix7 | `Peacock.yaml` | `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/Peacock/Peacock.yaml` |
| blackmatrix7 | `Pandora.yaml` | `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/Pandora/Pandora.yaml` |
| blackmatrix7 | `Niconico.yaml` | `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/Niconico/Niconico.yaml` |
| blackmatrix7 | `TVer.yaml` | `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/TVer/TVer.yaml` |
| blackmatrix7 | `ParamountPlus.yaml` | `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/ParamountPlus/ParamountPlus.yaml` |
| blackmatrix7 | `TikTok.yaml` | `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/TikTok/TikTok.yaml` |
| blackmatrix7 | `Spotify.yaml` | `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/Spotify/Spotify.yaml` |
| blackmatrix7 | `Telegram.yaml` | `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/Telegram/Telegram.yaml` |
| blackmatrix7 | `Google.yaml` | `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/Google/Google.yaml` |
| blackmatrix7 | `GitHub.yaml` | `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/GitHub/GitHub.yaml` |
| blackmatrix7 | `Microsoft.yaml` | `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/Microsoft/Microsoft.yaml` |
| blackmatrix7 | `Apple.yaml` | `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/Apple/Apple.yaml` |
| blackmatrix7 | `PayPal.yaml` | `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/PayPal/PayPal.yaml` |
| blackmatrix7 | `BiliBili.yaml` | `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/BiliBili/BiliBili.yaml` |
| blackmatrix7 | `Bahamut.yaml` | `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/Bahamut/Bahamut.yaml` |
| blackmatrix7 | `Steam.yaml` | `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/Steam/Steam.yaml` |
| blackmatrix7 | `SteamCN.yaml` | `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/SteamCN/SteamCN.yaml` |
| blackmatrix7 | `Apple_Domain.yaml` | `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/Apple/Apple_Domain.yaml` |
| blackmatrix7 | `Global_Domain.yaml` | `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/Global/Global_Domain.yaml` |
| MetaCubeX | `netflix.yaml` | `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/netflix.yaml` |
| MetaCubeX | `primevideo.yaml` | `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/primevideo.yaml` |
| MetaCubeX | `mytvsuper.yaml` | `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/mytvsuper.yaml` |
| MetaCubeX | `disney.yaml` | `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/disney.yaml` |
| MetaCubeX | `hbo.yaml` | `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/hbo.yaml` |
| MetaCubeX | `youtube.yaml` | `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/youtube.yaml` |
| liandu2024 | `Crunchyroll.list` | `https://raw.githubusercontent.com/liandu2024/clash/main/list/Crunchyroll.list` |
| Hawaiine | `mora.yaml` | `https://raw.githubusercontent.com/Hawaiine/mihomo-rules/main/ruleset/mora/mora.yaml` |
| Sukka | `game-download.txt` | `https://ruleset.skk.moe/Clash/domainset/game-download.txt` |
| caserangle | `steamstore.yaml` | `https://raw.githubusercontent.com/caserangle/clash-rule/main/steamstore.yaml` |
| MetaCubeX GeoSite | `private` | `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/private.yaml` |
| MetaCubeX GeoSite | `unext` | `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/unext.yaml` |
| MetaCubeX GeoSite | `radiko` | `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/radiko.yaml` |
| MetaCubeX GeoSite | `nhk` | `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/nhk.yaml` |
| MetaCubeX GeoSite | `dlsite` | `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/dlsite.yaml` |
| MetaCubeX GeoSite | `openai` | `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/openai.yaml` |
| MetaCubeX GeoSite | `google-gemini` | `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/google-gemini.yaml` |
| MetaCubeX GeoSite | `anthropic` | `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/anthropic.yaml` |
| MetaCubeX GeoSite | `xai` | `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/xai.yaml` |
| MetaCubeX GeoSite | `microsoft@cn` | `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/microsoft%40cn.yaml` |
| MetaCubeX GeoSite | `apple-cn` | `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/apple-cn.yaml` |
| MetaCubeX GeoSite | `category-games@cn` | `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/category-games%40cn.yaml` |
| MetaCubeX GeoSite | `cn` | `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/cn.yaml` |
| MetaCubeX GeoSite | `geosite.dat` | `https://github.com/MetaCubeX/meta-rules-dat/releases/download/latest/geosite.dat` |
| MetaCubeX GeoIP | `geoip.metadb` | `https://github.com/MetaCubeX/meta-rules-dat/releases/download/latest/geoip.metadb` |
| MetaCubeX GeoIP | `geoip.dat` | `https://github.com/MetaCubeX/meta-rules-dat/releases/download/latest/geoip.dat` |
| Mihomo 内核 | `GEOIP,lan` | `https://raw.githubusercontent.com/MetaCubeX/mihomo/Meta/rules/common/geoip.go` |

</details>

## 更新和排查

- **更新脚本**。FlClash 用脚本菜单里的 **同步**。Clash Verge Rev 重新获取同一版本的 YAML 和 JS，更新两个扩展。规则集则由客户端按周期从上游下载。
- **分组没出现**。确认绑定到了正在使用的订阅，检查订阅是否由 `proxy-providers` 提供节点。应用时报重名或链式代理错误时，按错误信息处理节点重名或旧分组引用。
- **想恢复原订阅**。在 FlClash 解绑当前脚本，或在 Clash Verge Rev 恢复该订阅的扩展备份，然后重新应用并检查出口选择。
- **自定义直连或代理**。在 JS 顶部的 `CUSTOM_DIRECT_DOMAINS` 或 `CUSTOM_PROXY_DOMAINS` 填写域名后缀，比如 `example.com`。只填写域名。更具体的后缀优先，相同后缀同时填写时代理优先。内网域名也应保留对应的内网 DNS。
- **图标和节点名字**。图标从仓库加载，缓存失效或图片不可用时客户端可能只显示首字母。TW 组与台湾节点旗帜显示为中国国旗，地区仍归入 TW。图标来源与许可见 `icons/README.md`。

<details>
<summary>维护检查</summary>

Global 与 Apple 的域名名单、其余规则分别下载，维护时用同一上游提交核对两份名单合起来是否完整。运行时两份文件各自更新。

改动通用 JS、配套 YAML 或桌面/手机版参数后，先从仓库根目录执行 `python scripts/build_flclash.py` 生成单文件，再运行以下检查。Python 检查依赖 PyYAML。

```sh
node --test tests/*.test.cjs
python -m unittest discover -s tests -p 'test_*.py'
python scripts/build_flclash.py --check
python scripts/check_rule_scope.py --snapshot tests/fixtures
```

`MIHOMO_BIN` 可指向本地 Mihomo 可执行文件，用于额外的回环测试。核对最新上游名单时，可用 `python scripts/check_rule_scope.py --commit <blackmatrix7完整提交SHA>`。离线规则快照来源见 `tests/fixtures/reviewed-sources.json`。

</details>
