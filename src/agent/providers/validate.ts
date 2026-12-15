import { nativeErrorCode, type HttpGetOptions, type HttpGetResult } from './keys';
import {
  classifyResponse,
  modelsRequest,
  parseModels,
  redact,
  statusClassOf,
  type ModelInfo,
  type ProviderKind,
  type ValidationReport,
} from './registry';
import type { ProviderRecord } from './store';

export type HttpClient = (options: HttpGetOptions) => Promise<HttpGetResult>;

export interface ValidationOutcome {
  report: ValidationReport;
  models: ModelInfo[];
}

/**
 * Validates a provider by reading its models list. One GET, zero tokens, no body.
 * The key is attached natively; this function never sees it.
 */
export async function validateProvider(
  record: Pick<ProviderRecord, 'kind' | 'baseUrl' | 'keyRef'>,
  http: HttpClient,
  timeoutMs = 15000,
): Promise<ValidationOutcome> {
  const kind: ProviderKind = record.kind;
  let spec;
  try {
    spec = modelsRequest(kind, record.baseUrl);
  } catch (e) {
    return {
      report: {
        state: 'refused',
        statusClass: 'none',
        providerErrorType: '',
        httpStatus: null,
        message: e instanceof Error ? e.message : 'the request could not be built',
      },
      models: [],
    };
  }

  let res: HttpGetResult;
  try {
    res = await http({
      providerId: record.keyRef,
      url: spec.url,
      keyHeaderName: spec.keyHeader.name,
      keyHeaderPrefix: spec.keyHeader.prefix,
      headers: spec.headers,
      timeoutMs,
    });
  } catch (e) {
    return {
      report: classifyResponse({
        kind,
        httpStatus: null,
        parsed: null,
        transportError: nativeErrorCode(e),
      }),
      models: [],
    };
  }

  if (res.truncated) {
    return {
      report: {
        state: 'malformed',
        statusClass: statusClassOf(res.status),
        providerErrorType: '',
        httpStatus: res.status,
        message: redact('the provider response was too large to read'),
      },
      models: [],
    };
  }

  let parsed: unknown = null;
  try {
    parsed = JSON.parse(res.body);
  } catch {
    parsed = null;
  }
  const report = classifyResponse({
    kind,
    httpStatus: res.status,
    parsed,
    rawText: (res.body ?? '').slice(0, 400),
  });
  const models = report.state === 'valid' ? parseModels(kind, parsed) : [];
  return { report, models };
}
