# AI Conversation History (`prompts/`)

Per the Incubyte assessment AI Usage Policy, this directory stores the **complete, unedited, raw AI chat histories** for all AI tools used during the development of Eventora (with only local user paths/credentials redacted as permitted).

## Preserved Files
- `antigravity-session.jsonl` — Raw Google Antigravity session transcript (`.jsonl` format, local user home path redacted to `<USER_HOME>`).
- **ChatGPT**: Add your raw exported ChatGPT conversation file (`.json` / `.md` / `.txt`) or a `chatgpt-links.txt` containing the public share link(s) here before final submission.

## Refreshing Final Turn Before Submission
Because the final assistant message occurs after `antigravity-session.jsonl` was committed, run this PowerShell command after ending the session to update `prompts/antigravity-session.jsonl` with the final turn included:

```powershell
(Get-Content "$env:USERPROFILE\.gemini\antigravity\brain\b27140ad-368e-4c41-9ae0-722fea1fbf8d\.system_generated\logs\transcript.jsonl" -Raw) `
  -replace 'C:\\\\Users\\\\[^\\"]+', '<USER_HOME>' `
  -replace 'C:/Users/[^/"]+', '<USER_HOME>' `
  -replace 'C:\\Users\\[^\\"]+', '<USER_HOME>' |
  Set-Content -Encoding UTF8 prompts/antigravity-session.jsonl
```
