// ── AI Module Re-exports ─────────────────────────────────────────────────────

export { parseEmail } from "./email-parser";
export type { EmailParserInput, EmailParserResult } from "./email-parser";

export { draftAutoReply } from "./auto-reply-drafter";
export type { AutoReplyInput, AutoReplyResult } from "./auto-reply-drafter";

export { detectDuplicates } from "./duplicate-detector";
export type {
  DuplicateDetectorInput,
  DuplicateDetectorResult,
} from "./duplicate-detector";

export { predictFeasibility } from "./feasibility-predictor";
export type {
  FeasibilityInput,
  FeasibilityResult,
} from "./feasibility-predictor";

export { scorePriority } from "./priority-scorer";
export type {
  PriorityScorerInput,
  PriorityScorerResult,
} from "./priority-scorer";

export { recommendAssignment } from "./smart-assignment";
export type {
  SmartAssignmentInput,
  SmartAssignmentResult,
} from "./smart-assignment";

export { estimateCost } from "./cost-estimator";
export type {
  CostEstimatorInput,
  CostEstimatorResult,
} from "./cost-estimator";

export { findSimilarRfqs } from "./similar-rfq-recommender";
export type {
  SimilarRfqInput,
  SimilarRfqResult,
} from "./similar-rfq-recommender";

export { predictSla } from "./sla-predictor";
export type { SlaPredictorInput, SlaPredictorResult } from "./sla-predictor";

export { analyzeFeedback } from "./feedback-loop";
export type { FeedbackLoopInput, FeedbackLoopResult } from "./feedback-loop";
