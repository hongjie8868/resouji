# 热搜集

[打开网站](https://hongjie8868.github.io/resouji/) · [查看历史查询](https://hongjie8868.github.io/resouji/#history) · [查看更新记录](https://github.com/hongjie8868/resouji/actions/workflows/pages.yml)

汇总抖音、微博、B 站、知乎、快手和 X 的公开榜单。按平台、日期或关键词查询，查看上榜次数、排名和热度，导出 CSV 或 JSON。浏览器保存收藏，在本地匹配关键词，页面无广告和第三方统计脚本。

## 数据说明

- 每 15 分钟安排一次 GitHub Actions 采集任务。排队、缓存和平台可用性会影响实际更新间隔。每个榜单标注采集时间，失败时保留最近可用快照。
- 按北京时间滚动保留 90 天，每天选择最接近中午 12 点的可用快照。部分早期归档只有标题，排名和热度留空。各平台的存档覆盖情况可从右上角的说明按钮查看。
- 最高排名只比较已记录的有效名次。各平台热度口径不同，建议按平台查看。X 展示全球趋势，热度为可获取的发帖数。
- 数据参考 [NewsNow](https://github.com/newsnext/newsnow) 的公开榜单适配方式。历史和备用来源包括 [热搜归档](https://github.com/iiecho1/hot_searches_for_apps)、[Solarhell](https://github.com/solarhell/hot-search-crawler)、[Trends24](https://trends24.in/) 和 [FeedMCP](https://feedmcp.com/zh/tools/hot-search/) 公开快照。参见[第三方许可](public/credits.txt)。平台名称和图标归各自权利人所有。

## 本地预览

使用 Python 3.10 或更高版本，在项目目录中执行以下命令。

```sh
python3 publish.py --offline
python3 -m http.server 8329 --bind 127.0.0.1 --directory _site
```

打开 [本机预览](http://127.0.0.1:8329/)。省略 `--offline` 会请求公开数据源并合并已有存档。

## 部署

`.github/workflows/pages.yml` 负责定时更新和发布，只有 `_site` 中的网页与 JSON 数据进入站点。`snapshots` 保存每天的存档，`seed.json.gz` 提供初始历史数据。运行失败时可在 Actions 页选择 `Refresh public hot lists` 并手动运行。迁移仓库后，将工作流中的 `SITE_URL` 换成新站地址，再在 Pages 设置中选择 GitHub Actions。

