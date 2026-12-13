# AI Conversation History (`prompts/`)

Per the Incubyte assessment AI Usage Policy, this directory stores the **complete, unedited, raw AI chat histories** for all AI tools used during the development of Eventora (with only local user paths/credentials redacted as permitted).

## Preserved Files
- `antigravity-session.jsonl` — Raw Google Antigravity session transcript (`.jsonl` format, unedited conversation content with local Windows home paths anonymized to `<USER_HOME>`).
- `chatgpt-conversation.md` — Public share link to the complete ChatGPT conversation used for requirements analysis, architecture planning, milestone breakdown, and review.

## Anonymization & Privacy Process
Only local Windows user directory paths (`C:\Users\<username>`) were replaced with `<USER_HOME>` while validating every JSONL line (`JSON.parse`) to ensure 100% structural validity and zero truncated or summarized conversation content.

## Refreshing Final Turn Before Submission
Run this PowerShell command after ending the final Antigravity session to refresh `prompts/antigravity-session.jsonl` before your final commit:

```powershell
(Get-Content "$env:USERPROFILE\.gemini\antigravity\brain\b27140ad-368e-4c41-9ae0-722fea1fbf8d\.system_generated\logs\transcript_full.jsonl" -Raw) `
  -replace 'C:(?:\\|\/)+Users(?:\\|\/)+[^\\"/]+', '<USER_HOME>' |
  Set-Content -Encoding UTF8 prompts/antigravity-session.jsonl
```
