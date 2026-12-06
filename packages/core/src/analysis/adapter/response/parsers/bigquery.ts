/**
 * BigQuery adapter response parser.
 *
 * BigQueryAdapterResponse extends AdapterResponse with:
 * - bytes_processed: data scanned in bytes
 * - bytes_billed: billable data in bytes
 * - slot_ms: slot-milliseconds consumed
 * - project_id: GCP project ID
 * - location: dataset location
 * - job_id: BigQuery job ID (maps to canonical queryId)
 *
 * All of these are base fields, so parsing is the shared base-field extraction.
 */

import { isPlainObject } from '../../metrics';

import { createBaseFieldsParser } from './base';

import type { AdapterResponseParser } from '../types';

export const bigqueryAdapterResponseParser: AdapterResponseParser = {
  ...createBaseFieldsParser('bigquery'),

  canParse(input: unknown): boolean {
    if (!isPlainObject(input)) return false;
    return (
      'bytes_processed' in input ||
      'bytes_billed' in input ||
      'slot_ms' in input ||
      'job_id' in input ||
      'location' in input
    );
  },
};
