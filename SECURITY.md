# Security policy — LARPER 67

## Scope

This repository is an **experimental Base Sepolia testnet** prototype. It must never be used with
mainnet funds, real-wallet private keys or production secrets. There is no token, no investment
product and no real-value custody here.

## Reporting

Please report vulnerabilities **privately** through GitHub's "Report a vulnerability" security
advisory on this repository. Do not open a public issue containing exploit details, keys, tokens
or personal data. Do not test against other people's deployments or wallets.

Include: affected component/route, reproduction steps (testnet only), impact, and any suggested fix.

## Secrets

- No private keys, seeds, API tokens or `.env` values are committed. The public snapshot redacts
  the live D1 database id, machine-local paths and operator vault names; `wrangler.jsonc` ships
  placeholders.
- If you believe a secret was committed, treat it as compromised immediately: rotate it, then
  report it privately. Do not paste the value into an issue.

## Supported versions

Only the latest `main` is maintained. This is a prototype; fixes are best-effort.
