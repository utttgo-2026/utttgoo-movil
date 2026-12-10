# UTTT-GO Repository Migration — 2026-12-10

## Purpose

Establish the audited UTTT-GO Mobile VC11 tree as the candidate canonical
repository for `utttgo-2026/uttgoo-movil`, while preserving the official
repository's prior history.

## Provenance

- Source repository: `https://github.com/JakZamora/utt-go-movil-entrega`
- Source commit: `b988757e8e5cf7dff17d5c208e71af22ad177483`
- Official repository: `https://github.com/utttgo-2026/uttgoo-movil`
- Official pre-migration commit: `c623acf60b5b7d80eff11d4204513eb695d23999`
- Common Git ancestor: none
- Strategy: controlled tracked-file snapshot import; no unrelated-history merge
- Migration branch: `migration/mobile-1.2.3-vc11`
- Preserved branch: `legacy/pre-migration-main-20261210`
- Preserved tag: `pre-migration-mobile-20261210`

The previous official repository state was not deleted or rewritten. It
remains available through the preserved branch and annotated tag.

## Release

- Version: `1.2.3`
- VersionCode: `11` for the already validated release artifact
- Package: `mx.edu.utt.uttgo`
- Google Play: Closed Testing Alpha, under review according to the release
  evidence supplied before this migration

No new AAB, keystore, Play upload, or Firebase configuration was created or
changed by this import.

## Safety constraints

- No force push
- No merge with `--allow-unrelated-histories`
- No rebase or history rewrite
- Source repository was not modified
- The migration branch starts at the official pre-migration commit
- The imported tree is limited to files tracked by source `main`

## Pending reconciliation

- Verify or reconcile EAS project identity without changing it implicitly.
- Review destination-only FCM/account-management behavior against VC11.
- Decide separately whether to adopt destination Dependency Review,
  production EAS workflow, and immutable GitHub Action pins.
- Run CI and human review before any merge to official `main`.
