# 984: 存量 OpenSpec 项目迁移

| 项 | 值 |
|---|---|
| Phase | review |
| Profile | standard |
| 优先级 | P1 |
| 负责人 | wangxing |
| 目标日期 | 待填 |
| 涉及子系统 | CLI、规格工作区、Feature 接续与归档 |

## 一句话描述

支持存量项目从 OpenSpec 导入在途变更并接续开发，或整体切换到 my-ai-infra。

## 背景

已有 OpenSpec 项目沉淀了现行规格、在途变更和历史记录；迁移需保留规格来源、任务进度及归档可追溯性。

## 关键决策

首版提供 OpenSpec 到 MAI 布局的对齐迁移。评审整改覆盖增量产物保护、同名归档、附件和 Markdown 边界。真实项目样本已完成 CLI 验收。后续设计、实现与验收按 PRD 的 FR 和 AC 引用。

## 上下文索引

- [素材索引](context/_INDEX.md)
- [产品规格与验收标准（有效需求源，待评审）](spec/PRD.md)
- [技术方案与实施任务（待评审）](design/TECH_DESIGN.md) · [关键代码骨架](design/CODE_DESIGN.md)

需求负责人已确认 AC-03 保留已同步结果，并要求批量导入在途 change。20 项端到端验证场景（含 14 组前期 CLI 场景、Antigravity 宿主接续实测及本轮 5 项事务中断恢复与边界实测）和 383 项自动化测试均已通过；Codex 等其余宿主按需补验。[实施记录](review/IMPLEMENTATION.md) · [代码评审](review/code_review.md)
