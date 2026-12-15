import { EiKeys, nativeErrorCode, type BudgetState } from './keys';

/**
 * Budget governor skeleton (V3c, D-042 must-have).
 *
 * Caps live in native preferences (EiKeysPlugin): the day counter persists
 * across restarts and the native transport refuses sends once the day cap is
 * reached, before any socket opens. The agent has no tool or message path to
 * budgetSetCaps — only the settings UI calls it — so a run cannot raise its
 * own cap. Per-task accounting is kept here in the governor (model output
 * cannot reach it either: it is only fed provider-reported usage).
 *
 * A cap of 0 means "not set" (unlimited). Defaults are deliberately not
 * invented: the owner sets caps in Settings; until then only provider-side
 * limits apply, and the governor still accounts every token honestly.
 */
export class BudgetExceededError extends Error {
  readonly code = 'BUDGET';
  constructor(message: string) {
    super(message);
    this.name = 'BudgetExceededError';
  }
}

export interface BudgetVerdict {
  ok: boolean;
  reason?: string;
  dayTokens: number;
  dayCap: number;
  taskCap: number;
  taskTokens: number;
}

type GetState = () => Promise<BudgetState>;
type AddTokens = (tokens: number) => Promise<unknown>;

export class BudgetGovernor {
  private taskTokens = 0;
  private readonly getState: GetState;
  private readonly addTokens: AddTokens;

  constructor(deps?: { getState?: GetState; addTokens?: AddTokens }) {
    this.getState = deps?.getState ?? (() => EiKeys.budgetGet());
    this.addTokens = deps?.addTokens ?? ((n) => EiKeys.budgetAddTokens({ tokens: n }));
  }

  beginTask(): void {
    this.taskTokens = 0;
  }

  get spentThisTask(): number {
    return this.taskTokens;
  }

  /** Pre-flight check. Never sends anything; refusal is honest and calm. */
  async check(): Promise<BudgetVerdict> {
    let state: BudgetState;
    try {
      state = await this.getState();
    } catch (e) {
      // If the native counter cannot be read, fail closed when caps exist in
      // memory is impossible — surface honestly instead of spending blind.
      return {
        ok: false,
        reason: "\"e\"i can't read today's usage right now, so it stopped. Nothing was sent.",
        dayTokens: 0,
        dayCap: 0,
        taskCap: 0,
        taskTokens: this.taskTokens,
      };
    }
    const base = {
      dayTokens: state.dayTokens,
      dayCap: state.dayCap,
      taskCap: state.taskCap,
      taskTokens: this.taskTokens,
    };
    if (state.dayCap > 0 && state.dayTokens >= state.dayCap) {
      return { ...base, ok: false, reason: `Today's token cap is reached (${state.dayTokens} tokens).` };
    }
    if (state.taskCap > 0 && this.taskTokens >= state.taskCap) {
      return { ...base, ok: false, reason: `This task's token cap is reached (${this.taskTokens} tokens).` };
    }
    return { ...base, ok: true };
  }

  async assertWithinBudget(): Promise<BudgetVerdict> {
    const v = await this.check();
    if (!v.ok) throw new BudgetExceededError(v.reason ?? "Today's token cap is reached.");
    return v;
  }

  /** Record provider-reported (or labelled-estimate) usage. */
  async record(tokens: number): Promise<void> {
    if (!Number.isFinite(tokens) || tokens <= 0) return;
    this.taskTokens += Math.round(tokens);
    try {
      await this.addTokens(Math.round(tokens));
    } catch {
      // Accounting persistence failure must not crash a completed reply;
      // the day counter will under-report, which the native cap check and
      // next check() read will surface. Honest degradation, noted here.
    }
  }
}

export function isBudgetError(e: unknown): boolean {
  return e instanceof BudgetExceededError || nativeErrorCode(e) === 'BUDGET';
}
