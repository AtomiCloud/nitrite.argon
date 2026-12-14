---
id: commit-conventions
title: Commit Conventions
---

Commit subjects are `type(scope): description`. `gitlint` enforces the type list on every commit (commit-msg hook).
This file mirrors the `types` in `atomi_release.yaml`; keep the two in sync.

Breaking changes use the keywords `BREAKING CHANGE`, `BREAKING CHANGES` or `BREAKING` in the body.
The `no-release` scope stops a release.

| Type       | Description                                                                                            | Release |
| ---------- | ------------------------------------------------------------------------------------------------------ | ------- |
| `dep`      | Update dependencies from upstream                                                                      | minor   |
| `build`    | Changes that affect the build system or external dependencies (example scopes: nix)                    | false   |
| `config`   | Changes to the configuration files (example scopes: nix, ci)                                           | false   |
| `ci`       | Changes to our CI configuration files and scripts (example scopes: github_workflow, github_action)     | false   |
| `docs`     | Documentation only changes                                                                             | false   |
| `feat`     | A new feature                                                                                          | minor   |
| `fix`      | A bug fix                                                                                              | patch   |
| `perf`     | A code change that improves performance                                                                | patch   |
| `refactor` | A code change that neither fixes a bug nor adds a feature                                              | minor   |
| `style`    | Changes that do not affect the meaning of the code (white-space, formatting, missing semi-colons, etc) | patch   |
| `test`     | Adding missing tests or correcting existing tests                                                      | minor   |
| `amend`    | Any amendment, uncategorized, or small mistakes (like typos)                                           | false   |
