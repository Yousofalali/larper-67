# services/eliza — scaffold only (OFF critical path)

ElizaOS 2.x is still beta-churn (DECISIONS.md §7); the stable 1.7.x line is the only
candidate. This directory is a deployment scaffold for an optional Railway-hosted
narrative agent — it is NOT part of the shipped platform and nothing depends on it.

Enable path (later, one-tap): Railway service from this Dockerfile, env per ElizaOS docs,
character file pointing at the larper67 gateway feed.
