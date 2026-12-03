# Project skills — upstream revisions

Skills installed under `.opencode/skills/` from official upstream repositories.
Files are unmodified copies of the listed revision unless the Adaptation column says otherwise.

| Skill | Upstream | Revision | Source path | Adaptation |
| --- | --- | --- | --- | --- |
| `ponytail` | `DietrichGebert/ponytail` | `ebd8654c2c627f721eb8f9c0d1bd4090a29f9e10` | `skills/ponytail/` | Unmodified |
| `systematic-debugging` | `obra/superpowers` | `22f0b463e7a5e579904dd6211a520321035526f7` | `skills/systematic-debugging/` | Unmodified |
| `verification-before-completion` | `obra/superpowers` | `22f0b463e7a5e579904dd6211a520321035526f7` | `skills/verification-before-completion/` | Unmodified |
| `memory-management` | `composio-community/opencode-skills` | `d5fa0d7ff2c1a1c3bafd6e317e96b2f413648403` | `skills/memory-management/` | Adapted for project rules: canonical documentation is read first, no new storage or automation is added, and private data is explicitly excluded. |

`impeccable` is the pre-existing project copy (4.9.1) and is not tracked here.

Only the two selected Superpowers skills are installed; the plugin, agents,
reviewers, hooks and remaining skills are intentionally absent.

Known upstream reference: `systematic-debugging/SKILL.md` suggests
`superpowers:test-driven-development`, which is not installed by design. The
skill still works; ignore that suggestion or load a local testing workflow.
