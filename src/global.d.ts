interface EiBuildStamp {
  version: string;
  head: string;
  fullHead: string;
  dirty: boolean;
  builtAt: string;
  appId: string;
}

declare const __EI_STAMP__: EiBuildStamp;

/** True in twin/debug builds, false when built with EI_RELEASE=1. */
declare const __EI_DEBUG__: boolean;
