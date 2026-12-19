# ClassFlow 课堂互动优化项目

基于 [ISAD 教师仓库](https://github.com/DSDH-ar/ISAD) 的课堂互动原型，完成名单校验、答题统计、可复现点名和脱敏归档。当前交付为可离线运行的演示版。

## 快速运行

需要 Node.js 22 或以上版本。

```sh
cd 05-实施成果
node serve.cjs
```

打开 http://127.0.0.1:4173 。教师演示课堂号与演示口令均为 DEMO。

## 验证

```sh
node --check classflow.js
node --check classflow-cloud.js
node --test enhancements.test.cjs learning-tools.test.cjs cloud-adapter.test.cjs
node browser-check.cjs
```

浏览器检查需要本机 Edge。环境配置与归档操作见 [实施说明](05-实施成果/README.md)。

## 交付目录

| 内容 | 文件 |
|---|---|
| 规划与可行性 | [D1](01-规划与可行性.md) |
| 需求分析 | [D2](02-需求分析.md) |
| 总体设计 | [D3](03-总体设计.md) |
| 详细设计 | [D4](04-详细设计.md) |
| 实施成果 | [D5](05-实施成果/README.md)、[变更记录](CHANGELOG.md) |
| 测试报告 | [D6](06-测试报告.md) |
| 部署交付 | [D7](07-部署交付.md) |
| AI 交互证明 | [D8](08-AI交互过程证明.md) |

虚构课堂归档位于 `data/classrooms/DEMO/demo-01/`。测试输出与截图位于 `05-实施成果/实测证据/`。

## 使用边界

演示使用本地 mock，不访问生产数据库。云端适配器已通过模拟 SDK 测试，真实服务授权与跨设备同步待测试环境验证。公开归档前须人工检查自由文本。现场演示、个人工时与正式课程 Issue 由本人据实完成。

原型版权与许可见 [LICENSE](05-实施成果/LICENSE)。
