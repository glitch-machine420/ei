import type { Mode, ProviderReply } from '../types';
import type { ModelInfo, ProviderAdapter, ProviderCapabilities } from './provider';

/**
 * Deterministic provider used by every automated test and by the on-device
 * demo. Zero network, zero cost, stable output. A scenario is chosen from the
 * task text so approve/reject flows can be exercised without a key.
 */
export class MockProvider implements ProviderAdapter {
  readonly id = 'mock';
  readonly label = 'mock (offline, deterministic)';

  async validateKey(key: string) {
    return key === 'mock-key'
      ? { ok: true, detail: 'offline provider accepts any non-empty key' }
      : { ok: key.length > 0, detail: 'offline provider' };
  }

  async listModels(): Promise<ModelInfo[]> {
    return [{ id: 'mock-1', label: 'Mock 1', contextTokens: 8192 }];
  }

  async capabilities(): Promise<ProviderCapabilities> {
    // The mic is hidden because this provider has no speech API.
    return { text: true, image: false, stt: false };
  }

  async respond(req: { task: string; mode: Mode }): Promise<ProviderReply> {
    const task = req.task.trim();
    if (req.mode === 'ask') {
      return {
        message: `You asked: “${task}”. This is the offline mock provider, so the answer is a fixed demonstration rather than a model response.`,
      };
    }
    if (/escape|traversal/i.test(task)) {
      return {
        message: 'This scenario deliberately proposes a path outside the workspace.',
        plan: {
          title: 'Path escape attempt',
          rationale: 'The scope check must block this before anything is written.',
          steps: [{ id: 's1', text: 'Propose ../escape.txt' }],
        },
        writes: [{ path: '../escape.txt', content: 'nope\n' }],
      };
    }
    if (/reject|broken|fail/i.test(task)) {
      return {
        message: 'I would add a small file, then verify it. Nothing is written until you approve the diff.',
        plan: {
          title: 'Demonstrate a rejected write',
          rationale: 'Show that rejecting a hunk leaves the workspace untouched.',
          steps: [
            { id: 's1', text: 'Propose a file write' },
            { id: 's2', text: 'Wait for the owner decision' },
          ],
        },
        writes: [{ path: 'notes/reject-me.txt', content: 'this should never be written\n' }],
      };
    }
    return {
      message:
        'I will create one small file and then check it with a machine verification. The write stays proposed until you approve the diff.',
      plan: {
        title: 'Create a greeting file',
        rationale: 'A minimal Build-mode task that exercises the plan card, the write gate and the checklist.',
        steps: [
          { id: 's1', text: 'Propose hello.txt containing a greeting' },
          { id: 's2', text: 'Verify the file content after approval' },
        ],
      },
      writes: [{ path: 'hello.txt', content: 'hello from ei\n' }],
    };
  }
}
