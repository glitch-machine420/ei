import { countTokens } from '/home/prp/Documents/Matey/app/public/matey-tokenizer.js';
import { ContextAssembler } from '/home/prp/Documents/Matey/app/public/context-v2/index.js';

const A = new ContextAssembler();
const systemBase = "You are Space Diver's coding agent. Use tools to read/write files. When modifying existing code, STRICTLY use this exact inline diff block format:\n<<<<<<< SEARCH\n[old code exactly as it appears]\n=======\n[new code]\n>>>>>>> REPLACE";

const tools = [
  { type: 'function', function: { name: 'read_file', description: 'Read a file', parameters: { type: 'object', properties: { filePath: { type: 'string' } } } } },
  { type: 'function', function: { name: 'write_file', description: 'Write a file', parameters: { type: 'object', properties: { filePath: { type: 'string' }, content: { type: 'string' } } } } },
];

const minimalUser = { role: 'user', content: 'hi' };

function countMsg(msg) {
  return countTokens((msg && msg.content) || '');
}

function assemble(mode, runtimeGraph) {
  const msgs = [
    { role: 'system', content: systemBase + '\nBUILD mode: full agent — auto project, docs-first, verified writes and live progress.' },
    minimalUser,
  ];
  return A.assemble({ tools, mode, provider: 'anthropic', model: 'claude-haiku-5-5', messages: msgs, runtimeGraph, contextV2: true, projectMd: '' });
}

for (const mode of ['ask','debug','build']) {
  for (const rg of [false,true]) {
    const m = assemble(mode, rg);
    const sys = countMsg({ role:'system', content: m.layers.system.content });
    const toolsTok = countTokens(JSON.stringify(m.layers.tools.content));
    const p3 = countMsg({ role:'system', content: m.layers.projectMd.content });
    const prefix = sys + toolsTok + p3;
    const bare = countMsg(minimalUser);
    const net = prefix - bare;
    console.log(mode, 'runtimeGraph='+rg, 'system='+sys, 'tools='+toolsTok, 'projectMd='+p3, 'prefix='+prefix, 'bareUser='+bare, 'netPrefixMinusBare='+net, 'floor512gap='+(512-prefix));
  }
}
