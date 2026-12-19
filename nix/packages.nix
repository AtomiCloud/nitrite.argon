{ pkgs, pkgs-2411, pkgs-2605, atomi }:
let

  all = {
    atomipkgs = (
      with atomi;
      {
        inherit
          mirrord
          swagger_typescript_api
          sg
          pls;
      }
    );
    nix-2605 = {
      libavif = pkgs-2605.libavif;
      nodejs = pkgs-2605.nodejs_22;
      pnpm = pkgs-2605.pnpm;
    };
    nix-2411 = (
      with pkgs-2411;
      {
        helm = kubernetes-helm;
        inherit
          coreutils
          infisical
          yq-go
          gnused
          gnugrep
          bash
          jq
          findutils
          doppler

          git

          bun
          treefmt
          gitlint
          shellcheck
          skopeo

          # infra
          k3d
          kubectl
          kubeconform
          actionlint
          ;
      }
    );
  };
in
with all;
nix-2411 //
nix-2605 //
atomipkgs
