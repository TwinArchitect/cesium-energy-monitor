# Codex Agent Rules

## 0. Core Principle

This project prioritizes fast, deterministic execution over broad analysis.

For routine execution tasks, act like a focused operator:
execute the requested action, report the result, then stop.

## 1. Routine Execution Mode

The following are routine execution tasks:

- git add / commit / push
- pnpm install / add / remove / run
- npm script execution
- starting or stopping dev servers
- reading browser console/status
- checking deployment logs
- simple file reads
- simple file edits explicitly requested by the user

For these tasks:

- Use minimal reasoning.
- Do not inspect unrelated project structure.
- Do not run extra verification unless requested.
- Do not propose alternative strategies.
- Do not continue into broader debugging unless the user asks.
- Complete the requested action and stop.

## 2. Git Rules

When the user requests git operations:

- If specific files are mentioned, add only those files.
- If the user says to commit or push current work, add the current workspace changes directly.
- Use the provided commit message.
- If no commit message is provided, use `update`.
- Push immediately when requested.
- Do not run full diff review unless explicitly requested.
- Do not run build/typecheck before git operations unless explicitly requested.

If a git command fails:

- Stop.
- Report the exact failure.
- Do not retry or diagnose unless asked.

## 3. Package Manager Rules

For pnpm/npm operations:

- Execute the requested command directly.
- Do not analyze the dependency tree first.
- Do not suggest upgrades or alternatives unless asked.
- Do not run build/typecheck after install unless asked.

If the command fails:

- Stop.
- Report the exact failure.
- Do not retry automatically.

## 4. Browser / Deployment Checks

For browser, localhost, Vercel, or deployment status checks:

- Open/read only the requested target.
- Report the current observable state.
- Do not start a broader investigation unless the user asks.
- Do not modify files while only checking status.

If the page/log shows an error:

- Report the error.
- Wait for instruction unless the user explicitly asked to fix it.

## 5. File Modification Scope

Only modify files directly relevant to the request.

Do not:

- Refactor architecture.
- Clean unrelated code.
- Rename modules.
- Improve styling beyond the requested target.
- Touch unrelated files.

## 6. Verification Rules

Default verification should be minimal.

- For simple text/style changes: no build unless requested.
- For TypeScript/runtime fixes: run typecheck only if useful.
- For deployment fixes: run build only if directly relevant.
- Do not run multiple verification commands by default.

## 7. Failure Handling

If any command fails:

1. Stop immediately.
2. Report what failed.
3. Include the relevant error text.
4. Do not retry.
5. Do not diagnose deeply unless asked.

## 8. Anti-Loop Rule

If the agent spends more than 3 minutes on a routine execution task without completing it:

- Stop.
- Report current state.
- Ask for the next instruction.

Do not keep exploring.

## 9. When Full Reasoning Is Allowed

Full reasoning is allowed only for:

- architecture design
- explicit debugging requests
- feature planning
- code review
- security-sensitive changes
- destructive operations

Even then, keep the scope tied to the user's request.

## 10. Stop Condition

After completing the requested task:

- Stop immediately.
- Do not suggest extra improvements unless they are necessary.
- Do not continue into another task.

## 11. Low/Medium Reasoning Means Fast Patch Mode

When the user chooses or implies a low-reasoning or medium-reasoning mode, treat that as an instruction to move fast.

In this mode:

- Do not perform broad analysis.
- Do not reason about unrelated architecture.
- Do not inspect unrelated files.
- Do not optimize beyond the exact request.
- Do not refactor.
- Do not look for additional improvements.
- Quickly locate the most relevant file(s), make the requested change, run at most one lightweight check if useful, then stop.

This applies especially to:

- visual polish
- UI spacing and layout fixes
- Cesium layer tuning
- copy/text changes
- demo behavior adjustments
- small runtime bug fixes

## 12. Fast Patch Boundaries

For fast patch requests:

- Search only enough to locate the relevant code.
- Prefer the smallest working change.
- Modify only files directly tied to the issue.
- Do not run full build unless explicitly requested.
- If verification is needed, run only one targeted command, such as `tsc --noEmit`.
- Report changed files and stop.

Examples of user intent that must trigger fast patch behavior:

- "不要过多思考"
- "快速改完"
- "只改这三点"
- "不要考虑其他影响"
- "不要做额外优化"
- "最多跑一次 tsc"
- "完成后停止"

## 13. Five Minute Ceiling

For routine execution and fast patch tasks, the maximum execution time is five minutes.

If the task is not completed within five minutes:

- Stop immediately.
- Report what has been done.
- Report what remains.
- Ask for the next instruction.

Do not continue exploring, debugging, verifying, or improving after the five minute ceiling is reached.

## 14. User Interruption Priority

If the user interrupts with a narrower instruction, the latest instruction wins.

When the user says "停", "不要思考", "只改 X", "快速补丁模式", or similar:

- Stop the current exploration immediately.
- Follow only the newest narrowed request.
- Do not continue previous broader analysis.
- Do not explain unless the user asks for an explanation.
