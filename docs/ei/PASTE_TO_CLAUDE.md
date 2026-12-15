# D0 digest (paste to reviewer)

Branch phase/d0-foundation. Tag gate-d0-final at cbc370c (supersedes provisional
gate-d0 62f45e4 per D-039). Tests 373/373, typecheck clean. Gate build
ei-twin-cbc370c3dbc2.apk sha 72498057..., installed sha-compared, stamp==HEAD.

Done this run (P1-P5, ledger D0-007..D0-014):
- P1: device-evidence stash converted to branch parked/d0-device-evidence
  (tree identical); stash list empty.
- P2: pushed to glitch-machine420/ei as glitch-machine420 (all branches +
  12 tags, ls-remote verified, no force, artifacts/ untouched).
- P3/C2: OpenRouter transport bug root cause = old 512KB native cap truncating
  the ~936KB models JSON. On device: real body 936209B sha==curl sha, valid
  470 models; fake-server 1649977B regression valid; Library near-2MB page
  indexed, over-2MB page honest 'body exceeds 2 MB' (real + simulated);
  four-provider verdicts (401/401/400-marker bad-key, OpenRouter valid).
- P4: Gemini marker test (bare 400 stays refused); D-037 + corrected D-035.
- P5: gate-d0-final tagged + pushed, bundle made.

Pending (owner order, after the tag): P6 six screen migrations (one commit
each, zero pixel-diff), then P7 tokens redo only if P6 complete. No visual
changes. E5 not started.
