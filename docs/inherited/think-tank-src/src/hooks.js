// AgentHooks — the one narrow interface the agent loop calls (spec §3.3).
// P0: no-op default impls only. The wire-in point is DOCUMENTED, NOT applied.
// Nothing under app/ imports this module (grep proof in docs/think_tank/REPORT_P0.md).
//
// DOCUMENTED wire-in point (Attach Phase, not applied in P0):
//   app/public/matey-agent-runtime.js:788-790  beforeRun / afterRun / onEvent
//   app/src-intel/exec-bridge.js:395           installToolHook (dispatcher.dispatch wrap)
//   app/public/sd-agent-tools.js:537           SDWriteGate  (owner signals)
//   backend/agent/nodes.py:44                   EventSink (backend equivalent)

export const THINK_TANK_FLAGS = Object.freeze({
  'think_tank.enabled': false,
  'think_tank.reflex': false,
  'think_tank.lenses': false,
  'think_tank.doctrine_injection': false,
  'think_tank.scout': false,
});

export const EMPTY_HOOK_RESULT = Object.freeze({
  injections: Object.freeze([]),
  verdict: 'allow',
  amendments: Object.freeze([]),
  uiNotes: Object.freeze([]),
});

export function createNoopHooks() {
  return {
    async beforePlan(_ctx) {
      return { injections: [] };
    },
    async beforeTool(_ctx) {
      return { injections: [], verdict: 'allow' };
    },
    async afterTool(_ctx) {},
    async afterTask(_ctx) {},
    async onOwnerSignal(_sig) {},
  };
}

export function isEnabled(flags = THINK_TANK_FLAGS) {
  return flags['think_tank.enabled'] === true;
}