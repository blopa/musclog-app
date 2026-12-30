import { z } from 'zod';

import {
  CONTRACT_MAJOR,
  CONTRACT_SCHEMA_ID,
  contractDocumentSchema,
} from '@/utils/aiOnboarding/contract';
import { prompts } from '@/utils/promptText';

export function buildContractJsonSchema(): Record<string, unknown> {
  const generated = z.toJSONSchema(contractDocumentSchema, { io: 'input' }) as Record<
    string,
    unknown
  >;
  const properties = { ...(generated.properties as Record<string, unknown>) };
  properties.schema = { const: CONTRACT_SCHEMA_ID };
  properties.version = { const: CONTRACT_MAJOR };

  return {
    ...generated,
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: `https://musclog.app/schemas/onboarding/v${CONTRACT_MAJOR}.json`,
    title: prompts.setup.schemaTitle,
    properties,
  };
}
