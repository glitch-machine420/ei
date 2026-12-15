import { nativeErrorCode, type HttpGetOptions, type HttpGetResult } from './keys';
import {
  classifyResponse,
  keyInfoRequest,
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

  // OpenRouter's public models list answers 200 for any key, so it can never
  // prove one. Validate the key against the authenticated key-info endpoint
  // first; only a proven key may proceed to the models fetch. The public
  // list alone must never produce "valid".
  if (kind === 'openrouter') {
    let kspec;
    try {
      kspec = keyInfoRequest(kind, record.baseUrl);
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
    let kres: HttpGetResult;
    try {
      kres = await http({
        providerId: record.keyRef,
        url: kspec.url,
        keyHeaderName: kspec.keyHeader.name,
        keyHeaderPrefix: kspec.keyHeader.prefix,
        headers: kspec.headers,
        timeoutMs,
      });
    } catch (e) {
      if (nativeErrorCode(e) === 'ENOKEY') {
        return {
          report: {
            state: 'refused',
            statusClass: 'none',
            providerErrorType: '',
            httpStatus: null,
            message: redact('no key saved for OpenRouter'),
          },
          models: [],
        };
      }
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
    if (kres.truncated) {
      return {
        report: {
          state: 'malformed',
          statusClass: statusClassOf(kres.status),
          providerErrorType: '',
          httpStatus: kres.status,
          message: redact('the provider response was too large to read'),
        },
        models: [],
      };
    }
    if (kres.status < 200 || kres.status >= 300) {
      let kparsed: unknown = null;
      try {
        kparsed = JSON.parse(kres.body);
      } catch {
        kparsed = null;
      }
      return {
        report: classifyResponse({
          kind,
          httpStatus: kres.status,
          parsed: kparsed,
          rawText: (kres.body ?? '').slice(0, 400),
        }),
        models: [],
      };
    }
    // Key proved by /auth/key. Fall through to the models fetch for the list.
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
