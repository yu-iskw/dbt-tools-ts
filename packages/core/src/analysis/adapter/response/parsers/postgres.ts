/**
 * Postgres adapter response parser.
 *
 * Postgres uses the base AdapterResponse contract:
 * - _message: from cursor.statusmessage
 * - rows_affected: from cursor.rowcount
 * - code: status message with numeric tokens removed
 * - May also include other generic fields like query_id.
 */

import { createBaseFieldsParser } from './base';

export const postgresAdapterResponseParser = createBaseFieldsParser('postgres');
