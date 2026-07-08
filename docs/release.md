# Release Workflow

Release this repository as ExtendAI Lab, not as a preserved OMOS derivative.

Every release should confirm that the public surface still matches the current
fork-and-prune direction.

## Required Checks

1. Inspect the diff and confirm the user-facing surface is ExtendAI-owned.
2. Confirm README and `docs/` do not reintroduce upstream OMOS product docs as
   the active documentation set.
3. Confirm the release notes explicitly state that this codebase is forked from
   upstream `oh-my-opencode-slim` and has been pruned heavily.
4. Run the project checks that are available in the current environment.
5. Verify that published package metadata points to ExtendAI Lab.

## Documentation Gate

Before any release, review at least:

- `README.md`
- `docs/README.md`
- `docs/installation.md`
- `docs/configuration.md`
- `docs/skills.md`

If those files drift back toward OMOS product positioning, fix them before
shipping.
