/**
 * Generic adapter response parser.
 * Falls back to base-field normalization when adapter type is unknown or unavailable.
 */

import { createBaseFieldsParser } from './parsers/base';

export const genericAdapterResponseParser = createBaseFieldsParser('generic');
