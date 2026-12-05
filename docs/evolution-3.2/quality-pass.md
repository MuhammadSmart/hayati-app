# 3.2 focused quality improvements (build 2026-12-05.12)

See CHANGELOG for the list. Decisions that need the owner:
1. The Videos tab is empty until clips are reviewed one by one (236 pending, prior approval kept in video.priorApproval).
2. New role items are editorial-unreviewed (AGENTS.md rule 8): they carry a visible label and cite their sources.
3. Duplicate audit: about 20 pairs flagged at the 0.22 threshold, about 4 were real misses (fixed with shared knowledge ids); the rest were distinct and got distinctFrom.
