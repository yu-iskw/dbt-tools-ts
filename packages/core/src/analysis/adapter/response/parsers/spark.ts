/**
 * Spark adapter response parser.
 *
 * Spark returns a minimal response:
 * - _message: typically "OK"
 * - May also include generic fields like code, rows_affected, query_id, etc.
 */

import { createBaseFieldsParser } from './base';

export const sparkAdapterResponseParser = createBaseFieldsParser('spark');
