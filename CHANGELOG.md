# 变更记录

## 0.1.1 回归验证

修复离线练习入口指向缺失教材文件的问题，增加本地练习页并保留联网教材链接。扩展浏览器回归脚本，核验考勤、离线归档、弹幕、练习和 CSV 内容。增加 500 行校验性能测试。

验证执行 `node --test enhancements.test.cjs`，13 项通过。执行 `node browser-check.cjs`，所列离线检查通过。实测输出及截图见 `05-实施成果/实测证据/`，详细结果见 `06-测试报告.md`。

## 0.1.0 离线优化版

### 改动文件与原因

| 文件 | 原因 |
|---|---|
| `05-实施成果/classflow.js` | 接入名单校验、统计展示与 CSV 导出，隔离线上上传 |
| `05-实施成果/classflow-enhancements.js` | 提取可重复验证的校验与统计计算 |
| `05-实施成果/classflow-cloud.js` | 提供离线互动模拟，避免访问生产数据 |
| `05-实施成果/generate-data.cjs` | 生成可复现的虚构名单与答卷 |
| `05-实施成果/enhancements.test.cjs` | 验证边界、异常、统计及角色模拟 |
| `05-实施成果/browser-check.cjs` | 验证名单和统计界面并保存截图 |
| `05-实施成果/index.html`、`serve.cjs`、`style.css`、`vendor/` | 提供本地演示入口及资源 |

### 验证命令与结果

在 `05-实施成果/` 内执行：

| 命令 | 实际结果 |
|---|---|
| `node --check classflow.js` | 通过，退出码 0 |
| `node --check classflow-cloud.js` | 通过，退出码 0 |
| `node --test enhancements.test.cjs` | 12 项通过，0 项失败 |
| `node browser-check.cjs` | Edge 验证名单预览、重复与非法校验、确认导入、教师统计页及导出按钮存在，退出码 0 |

截图保存在 `05-实施成果/实测证据/`。浏览器测试检查导出按钮存在，CSV 内容由单元测试核对。完整浏览器回归与课堂现场验证仍需在后续阶段完成。

### 课堂数据入仓

计划路径为 `data/classrooms/<room>/<session>/`，采用 JSON 或 CSV 保存脱敏名单、弹幕、题目、答卷及统计。字段见 D4。课堂结束后批量提交，冲突时核对 SHA 并人工处理。当前实现仅提供本地模拟归档，尚未实现自动 GitHub 入仓，不申报完整入仓加分。
