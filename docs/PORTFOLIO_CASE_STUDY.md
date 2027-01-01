# Case study · What makes a recommendation inspectable?

## Problem

A prospective learner wants to compare training options and see which parts of a resume support a job recommendation. A static answer hides its assumptions. A public trial dependent on privileged services can fail before a visitor sees any of the work.

## Design

The first screen offers two independent paths. Ask about Studio and Guided to see the original fictional passages, or load a generated sample PDF. The sample takes the same worker and evidence-review path as a personal upload. A document reader returns short labeled spans. The visitor can remove a bad inference or add a skill before ranking.

The sample demonstrates a useful distinction. Three years of evidenced employment can satisfy a two-year criterion. A six-year requirement remains unresolved because the resume might be incomplete. An explicit onsite requirement conflicts with a Remote preference. The interface keeps each reason visible. Changing preferences reuses all 14 listings and shows prior positions.

## Tradeoffs

- A small reviewed handbook gives traceable quotations and reproducible disagreement cases. Unanticipated phrasing can retrieve an irrelevant section or trigger abstention.
- Processing locally limits document disclosure and removes the need for server sessions. History depends on the browser profile. Saved evidence is unencrypted and requires permission.
- A weighted score is easy to audit. Hand-selected weights and labels are subjective. Coverage and the fit range expose some of that uncertainty.
- Server integrations live behind a separate activation boundary. The public experience has no paid inference, external search or remote data store.

## Evidence and limits

The [evaluation](EVALUATION.md) separates browser journeys from an older synthetic benchmark. On six held fictional profiles the evidence ranker scored 0.962 mean nDCG@5 and keyword overlap scored 0.570. The narrow cases and authored relevance labels limit generalization. No human hiring outcome, portal comparison, live provider performance or production-scale load was measured.

[Explore the implementation](ARCHITECTURE.md) · [Return to the project](../README.md)
