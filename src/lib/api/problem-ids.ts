/**
 * Problems argon knows, keyed by `platform/service/module/version`. A Problem
 * is read as known only when its module AND its id are declared here; any
 * other identity (even a syntactically valid one) stays in the unknown path.
 *
 * zinc ids mirror `zinc/App/Error/V1/*.cs` (one per class). argon's own ids are
 * the proxy catalogue in `edge-problem.ts`, which a test keeps equal to this list.
 */
export const DECLARED_PROBLEMS: Readonly<Record<string, readonly string[]>> = {
  'nitrite/zinc/api/v1': [
    'booking_price_changed',
    'booking_submission_problem',
    'card_problem',
    'entity_conflict',
    'entity_not_found',
    'insufficient_balance',
    'insufficient_refundable_pool',
    'invalid_booking_operation',
    'invalid_file_ext',
    'invalid_file_type',
    'invalid_file_upload',
    'invalid_json',
    'invalid_user_wipe_operation',
    'invalid_withdrawal_operation',
    'like_conflict',
    'like_race_condition',
    'multiple_entity_not_found',
    'pii_scope_not_applicable',
    'recovery_retries_exhausted',
    'refund_gateway_unavailable',
    'reveal_rate_limited',
    'reveal_username_mismatch',
    'unauthenticated',
    'unauthorized',
    'unknown_file_type',
    'validation_error',
  ],
  'nitrite/argon/proxy/v1': [
    'csrf',
    'not_found',
    'upstream_unreachable',
    'session_expired',
    'invalid_request',
    'upstream_refused',
  ],
};
