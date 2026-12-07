import { FieldFilter, formatOutput } from '@dbt-tools/core';

export function printJsonOutput(data: unknown, fields: string | undefined): void {
  console.log(formatOutput(FieldFilter.filterFields(data, fields), true));
}
