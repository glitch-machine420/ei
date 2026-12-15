import { readFileSync } from 'node:fs';
import { describe, it } from 'vitest';
import { parseModels, classifyResponse } from '../src/agent/providers/registry';

function load(name: string) {
  return JSON.parse(readFileSync(`tests/fixtures/real-providers/${name}.json`, 'utf8'));
}

describe('real provider fixtures', () => {
  for (const [name, kind] of [['openai','openai'],['anthropic','anthropic'],['gemini','gemini'],['openrouter','openrouter']] as const) {
    it(`${name} parses/classifies`, () => {
      const f = load(name);
      const report = classifyResponse({ kind, httpStatus: f.status, parsed: f.body, rawText: '' });
      console.log(name, 'state=', report.state, 'msg=', report.message);
      if (f.status >= 200 && f.status < 300) {
        try {
          const models = parseModels(kind, f.body);
          console.log(name, 'models=', models.length, 'first=', models[0]?.id);
        } catch (e) {
          console.log(name, 'PARSE ERROR:', (e as Error).message);
        }
      }
    });
  }
});
