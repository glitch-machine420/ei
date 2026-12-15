# Interactive controls (design-baseline build ba32d5aa2245)

Engine functions referenced are in `src/` (see handlers wired in `src/main.ts`).

## Shell (all screens)
| control | testid | triggers |
|---|---|---|
| model chip | model-chip | opens settings |
| settings gear | open-settings | opens settings sheet |
| providers chip | providers-chip | opens providers section |

## Home
| control | triggers |
|---|---|
| chat composer | submit message → agent loop |
| mode/attach chips | scope selection |

## Files
| control | testid | triggers |
|---|---|---|
| file list rows | file-list | open/select file |
| root warning ack | root-warning | acknowledge broad root |
| transfer progress | transfer-percent | (display only) |
| trash entries | trash-list | restore/purge |

## Library
| control | testid | triggers |
|---|---|---|
| composer | library-composer | paste link |
| url input | library-url-input | add link |
| search | library-search | filter items |
| selection bar | library-selection | ask agent with selection |
| item detail | library-item-detail | open item, retry, save metadata-only |
| move sheet | library-move-sheet | move item |
| undo snack | library-undo | undo save |

## Settings & Providers
| control | testid | triggers |
|---|---|---|
| kind select | kind-select | provider kind |
| key input | key-input | save key |
| validate | validate-result | validate key |
| model list | model-list | pick default model |
| mic chip | mic / no-mic | (display) |

## Brain inspector
| control | testid | triggers |
|---|---|---|
| brain list | brain-list | open record |
| refresh | (button) | reload brain |

## Spark
| control | testid | triggers |
|---|---|---|
| plan card | plan-card | view plan |
| write card | write-card | view write |
| attach picker | attach-picker | attach files |
| composer scope | composer-scope | scope selection |
| status | status | (display) |
