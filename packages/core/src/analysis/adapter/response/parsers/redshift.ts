/**
 * Redshift adapter response parser.
 *
 * Redshift returns a minimal base-like response:
 * - _message: typically "SUCCESS"
 * - rows_affected: from cursor.rowcount
 * - May also include generic fields like query_id, code, etc.
 */

import { createBaseFieldsParser } from './base';

export const redshiftAdapterResponseParser = createBaseFieldsParser('redshift');
