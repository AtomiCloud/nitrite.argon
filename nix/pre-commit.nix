{ packages, formatter, pre-commit-lib }:
pre-commit-lib.run {
  src = ./.;

  # hooks
  hooks = {
    # formatter
    treefmt = {
      enable = true;
      excludes = [
        "infra/.*chart.*/templates/.*(yaml|yml)"
        "infra/.*chart.*/.*(MD|md)"
        ".*(Changelog|README).+(MD|md)"
      ];
    };

    # linters From https://github.com/cachix/pre-commit-hooks.nix
    shellcheck = {
      enable = false;
    };

    a-eslint = {
      enable = true;
      name = "ESLint";
      description = "Next.js + TypeScript lint";
      entry = "${packages.pnpm}/bin/pnpm exec eslint .";
      language = "system";
      pass_filenames = false;
    };

    a-infisical = {
      enable = true;
      name = "Secrets Scanning";
      description = "Scan for possible secrets";
      entry = "${packages.infisical}/bin/infisical scan . -v";
      language = "system";
      pass_filenames = false;
    };

    a-infisical-staged = {
      enable = true;
      name = "Secrets Scanning (Staged files)";
      description = "Scan for possible secrets in staged files";
      entry = "${packages.infisical}/bin/infisical scan git-changes --staged -v";
      language = "system";
      pass_filenames = false;
    };

    a-gitlint = {
      enable = true;
      name = "Gitlint";
      description = "Lints git commit message";
      entry = "${packages.bash}/bin/bash -c '${packages.gitlint}/bin/gitlint --staged --msg-filename \"$(${packages.git}/bin/git rev-parse --git-path COMMIT_EDITMSG)\"'";
      language = "system";
      pass_filenames = false;
      stages = [ "commit-msg" ];
    };

    a-enforce-gitlint = {
      enable = true;
      name = "Enforce gitlint";
      description = "Enforce atomi_releaser conforms to gitlint";
      entry = "${packages.sg}/bin/sg gitlint";
      files = "(atomi_release\\.yaml|\\.gitlint)";
      language = "system";
      pass_filenames = false;
    };

    a-shellcheck = {
      enable = true;
      name = "Shell Check";
      entry = "${packages.shellcheck}/bin/shellcheck";
      files = ".*sh$";
      language = "system";
      pass_filenames = true;
    };

    a-enforce-exec = {
      enable = true;
      name = "Enforce Shell Script executable";
      entry = "${packages.coreutils}/bin/chmod +x";
      files = ".*sh$";
      language = "system";
      pass_filenames = true;
    };

    a-typecheck = {
      enable = true;
      name = "TypeScript";
      description = "tsc --noEmit";
      entry = "${packages.pnpm}/bin/pnpm exec tsc --noEmit";
      language = "system";
      pass_filenames = false;
    };

    # Unit tests include the i18n catalog-sync check (en/zh/ms share one key set).
    a-unit-tests = {
      enable = true;
      name = "Unit tests";
      description = "vitest run";
      entry = "${packages.pnpm}/bin/pnpm exec vitest run";
      language = "system";
      pass_filenames = false;
    };
  };

  settings = {
    treefmt = {
      package = formatter;
    };
  };
}
