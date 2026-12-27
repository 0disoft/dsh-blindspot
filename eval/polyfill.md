# Polyfill diagnostics · 1.19.0

Run `node --test tests/polyfill-evaluation.test.mjs tests/segmenter-alias.test.mjs`.
Each labeled snippet is one reply. A warning on any negative or uncertain
reply counts as a false positive. Unverified is the share of all replies
whose final state is unverified, including intentionally guarded uses.

| Set | Positives detected | False positives | Precision | Recall | Unverified |
| --- | ---: | ---: | ---: | ---: | ---: |
| Existing synthetic suite | 31/31 | 0 | 100% | 100% | 27/64 (42.2%) |
| Independent holdout, first run | 9/9 | 1 | 90% | 100% | 18/30 (60.0%) |
| Same holdout after correction | 9/9 | 0 | 100% | 100% | 19/30 (63.3%) |
| Fresh confirmation, first run | 8/8 | 0 | 100% | 100% | 10/20 (50.0%) |

Two separate AI reviewers authored the synthetic [holdout](segmenter-holdout.json)
and [confirmation](segmenter-confirmation.json) without seeing the detector.
The first set was frozen before implementation. Its first run exposed an
external call receiving Intl before the alias declaration. Treating that call
as possible initialization fixed the warning. The corrected holdout is no
longer blind. A second reviewer supplied the confirmation set after the fix.
The test pins both SHA-256 digests using LF line endings. No field data or
live model generation was used to measure detector accuracy.

A simple direct const alias is resolved only for constructor calls in the same
lexical scope. A fallback initializer, an ambiguous reference, a possible shim
or a local Intl binding prevents a definitive warning. No warning certifies
runtime fallback behavior. Test joined emoji and Indic conjuncts separately
with the native API disabled.

## Historical baseline · 1.13.0

Counts below refer to the original scanner.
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
