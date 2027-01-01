# Engineering decisions

## Make the browser the owner of the demo

Public reviewers can try the complete product without supplying a document or creating a session on a server. A static alias keeps that experience available even on a separately configured instance. A typed server switch closes both integration API methods by default. The file-backed regression store is useful for repeatable local tests and is disabled on Vercel.

IndexedDB supports atomic replacement of one small, filtered workspace. It keeps deletion and migrations understandable. Serialization and chart recomputation scale with local history, so this design suits a small personal demo. Multiple tabs can conflict. Reloading the stale tab reads the other tab’s work. There is no account recovery or synchronization.

## Keep answers inspectable

A curated, versioned handbook provides fictional examples without presenting old fees or schedules as current claims. Section scoring uses BM25 term saturation and length normalization with a heading bonus. Rules map supported questions to passage IDs. A maximum of four exact excerpts keeps the sources readable. Relevance is a lexical signal. The two known pairs of conflicting dates are deliberately exposed. The system cannot discover arbitrary contradictions or reliably classify every mixed query.

## Score the evidence

[Versioned weights](../config/ranking.json) assign 45 points to required criteria, 15 to preferred criteria, 20 to the role, 10 to experience and 10 to preferences. Unused preferences leave the denominator. Demonstrated evidence scores 1, a statement 0.6 and adjacent task evidence 0.25. A missing or contradicted skill scores zero with a different explanation for each. An ambiguous degree can leave a whole component unknown.

Let W be applicable weight, K known weight and S weighted points earned. Coverage is K/W. The interval runs from S/W to (S + W − K)/W. When K is zero the result is unknown. If every component is known, the UI prints the single value. These bounds describe scoring assumptions, never a probability of employment.

An explicit incompatible constraint moves a listing to the last group. Missing constraints, insufficient evidenced months and coverage below 60% trigger clarification. Employment and internship months are kept separate and overlapping months count once within each category. A degree in progress cannot satisfy completion. The score has no prestige or demographic feature.

The order within a group uses lower bound, coverage, original position and stable key. The public pool deduplicates by stable ID and preference changes never fetch a replacement. The role preference affects text similarity. Work mode and location affect compatibility, with remote geography handled conservatively.

## Keep the optional architecture testable

A separate gate retains authorized operator checks for live providers. The public gate runs deterministic evaluations, the two browser suites and local database and transport tests. A passing public release cannot certify external access.
