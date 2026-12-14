interface EiBuildStamp {
  version: string;
  head: string;
  fullHead: string;
  dirty: boolean;
  builtAt: string;
  appId: string;
}

declare const __EI_STAMP__: EiBuildStamp;
