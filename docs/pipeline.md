# How the pipeline works

## From voice to app

```mermaid
flowchart TB
    you(["🎙️ You dictate a request"]):::human
    launcher["📱 Launcher PWA"]:::app
    issue["📝 Issue<br/>label: voice-to-app<br/>assignee: Copilot"]:::gh

    pr["🤖 Copilot cloud agent<br/>opens a draft PR on a copilot/* branch,<br/>pushes commits, records 'agent finished'"]:::agent

    subgraph validate ["⚙️ validate.yml · pull_request_target"]
        wait{"agent-done<br/>finished?"}:::ci
        checks{"validate<br/>rules · build · smoke test"}:::ci
        merge["automerge<br/>draft → ready → squash merge"]:::ci
        retry["retry<br/>comment @copilot<br/>(max 2 times)"]:::warn
        wait -- yes --> checks
        checks -- pass --> merge
        checks -- fail --> retry
    end

    review["👤 Human review"]:::human

    subgraph deploy ["🚀 deploy.yml"]
        build["build"]:::ci --> pages["deploy to Pages"]:::ci --> tag["tag"]:::ci
    end

    live(["🌍 Installed app"]):::app

    you --> launcher --> issue --> pr
    pr -. "opened / synchronize" .-> wait
    retry -. "needs AGENT_PAT" .-> again["🤖 Agent pushes a fix,<br/>checks start again"]:::agent
    merge -- "only apps/name/ changed<br/>workflow_dispatch" --> build
    merge -- "other files changed" --> review
    review -- "manual merge = push to main" --> build
    pages --> live
    tag --> tags[("🏷️ app/name/vN")]:::data

    classDef human fill:#fde68a,stroke:#b45309,color:#111
    classDef app fill:#bbf7d0,stroke:#15803d,color:#111
    classDef gh fill:#e5e7eb,stroke:#4b5563,color:#111
    classDef agent fill:#ddd6fe,stroke:#6d28d9,color:#111
    classDef ci fill:#bfdbfe,stroke:#1d4ed8,color:#111
    classDef warn fill:#fecaca,stroke:#b91c1c,color:#111
    classDef data fill:#fbcfe8,stroke:#be185d,color:#111
```

## Rollback and tags

```mermaid
flowchart LR
    deploy["deploy.yml<br/>tag job"] -- "app changed since its last tag" --> tags[("app/name/v1, v2, …")]
    launcher["📱 Launcher or Actions tab"] -- "workflow_dispatch<br/>app + tag" --> rollback["rollback.yml"]
    tags -- "old files" --> rollback
    rollback -- "commit to main,<br/>then workflow_dispatch" --> deploy
```

## What starts what

| Event | Workflow | Notes |
|---|---|---|
| PR to `main` opened, updated, reopened, ready | `validate.yml` | Jobs run only for `copilot/*` branches of this repository |
| Push to `main` (`apps/`, `launcher/`, `scripts/`, `package.json`, `deploy.yml`) | `deploy.yml` | A merge by a person is such a push |
| Dispatch from `automerge` or `rollback` | `deploy.yml` | A push made with `GITHUB_TOKEN` starts nothing, so they dispatch |
| Dispatch from Launcher or by hand | `rollback.yml` | |
| Push or PR that changes the tooling | `ci.yml` | Tests of the pipeline code |

## Switches

| Name | Kind | Effect |
|---|---|---|
| `AUTOMERGE=off` | Repository variable | Checks run, you merge |
| `MAX_RETRIES` | Repository variable | Fix attempts, default 2 |
| `AGENT_PAT` | Repository secret | Lets `@copilot` react to retry comments |
| Actions policy | Repository setting | Allows `pull_request_target` for `validate.yml` only |

## Why `pull_request_target`

| Trigger | Where the workflow file comes from | Result |
|---|---|---|
| `pull_request_target` (used) | `main` | The agent cannot change its checks. Public repositories need the Actions policy. |
| `pull_request` | The pull request | The agent could change its own checks. |
| `workflow_run` | `main` | No policy needed, but not tested with the agent's built-in workflow. |
| `schedule` | `main` | Simple, but slow and often late. |

Anyone can open a pull request from a fork of a public repository. The job conditions skip it.
Set the pull request access to **Collaborators only** to block it completely.
