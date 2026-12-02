---
title: GitHub Copilot + Azure DevOps MCP workspace
summary: For Copilot custom instructions, prompt files and connecting the Azure DevOps MCP server in VS Code.
---
# GitHub Copilot + Azure DevOps MCP workspace

For Copilot custom instructions, prompt files and connecting the Azure DevOps MCP server in VS Code.

**Needs:** VS Code with the GitHub Copilot extension, and Node.js 20+ so the Azure DevOps MCP server can run through `npx`.

1. Copy these files into the root of a repository and open it in VS Code.
2. Paste snippets into the matching file:
   - Repo-wide rules go in `.github/copilot-instructions.md`.
   - Rules for one file type go in `.github/instructions/*.instructions.md`.
   - Reusable prompts go in `.github/prompts/*.prompt.md`. Run one by typing `/<name>` in Copilot Chat.
   - MCP servers go in `.vscode/mcp.json`.
3. Open Copilot Chat and switch to **Agent** mode. Click the tools icon to check that the `ado` server's tools are listed. It asks for your organization name on first start and signs you in through the browser.
4. Try it: "List my active work items in project X" or "/review-pipeline".
