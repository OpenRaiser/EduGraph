# EduGraph

- 验证命令：`npm run check`（依次执行 build、lint、test、eval self-check 与 student-agent verify；Node.js >= 20.11，零外部 npm 依赖）。
- 产物白名单：`web/` 受 `scripts/verify-public-site.mjs` 管控；`student-agent/data-manifest.json` 所列数据文件带 SHA-256 校验，禁止修改。
