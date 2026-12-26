# Polyfill diagnostics · 1.13.0

Run `node --test tests/polyfill-evaluation.test.mjs` to reproduce the counts.
The 64 hand-labeled synthetic replies are separate from the existing unit tests.
They were authored alongside the scanner and are not a blind field evaluation.

A positive reply contains at least one exposed global constructor. Multiple
blocks count as one reply. Of 31 positives, 30 triggered a warning. The other
23 negatives and 10 inconclusive inputs triggered none. A warning on an
inconclusive input would count against precision.

| Metric | Result |
| --- | ---: |
| Warning precision | 30/30 (100%) |
| Recall | 30/31 (96.8%) |
| Unverified replies | 28/64 (43.8%) |

The missed case assigns the constructor to an alias before calling it.
Guarded uses, local bindings and possible external shims can also produce
`unverified`. Neither this state nor `no-target` proves fallback correctness.
Module side effects and arbitrary control flow are not resolved. Validate
runtime behavior separately with the native API disabled.
