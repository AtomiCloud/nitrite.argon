{ pkgs, packages }:
with packages;
{
  system = [
    coreutils
    findutils
    gnugrep
    gnused
    yq-go
    jq
  ];

  dev = [
    libavif
    pls
    git
    swagger_typescript_api
    doppler
    skopeo
  ];

  infra = [
    k3d
    helm
    kubectl
    mirrord
    kubeconform
  ];

  main = [
    infisical
    bun
    nodejs
    pnpm
  ];

  lint = [
    # core
    treefmt
    gitlint
    shellcheck
    sg
    actionlint
  ];

  releaser = [
    sg
  ];
}
