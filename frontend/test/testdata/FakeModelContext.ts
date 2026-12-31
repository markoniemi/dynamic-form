import {vi} from 'vitest';
import type {WebMcpTool} from '../../src/hooks/useWebMcpTool';

export interface RegisteredTool extends WebMcpTool {
  signal: AbortSignal;
}

/** Stands in for the browser's document.modelContext. A tool is removed when its signal aborts. */
export function installFakeModelContext() {
  const tools = new Map<string, RegisteredTool>();
  const registerTool = vi.fn((tool: WebMcpTool, {signal}: { signal: AbortSignal }) => {
    tools.set(tool.name, {...tool, signal});
    signal.addEventListener('abort', () => {
      if (tools.get(tool.name)?.signal === signal) {
        tools.delete(tool.name);
      }
    });
  });
  Object.defineProperty(document, 'modelContext', {value: {registerTool}, configurable: true});
  return {tools, registerTool};
}

/** The registered tool with this name; fails the test when the page did not offer it. */
export function toolNamed(tools: Map<string, RegisteredTool>, name: string): RegisteredTool {
  const tool = tools.get(name);
  if (!tool) {
    throw new Error(`tool "${name}" is not offered`);
  }
  return tool;
}

export function removeFakeModelContext() {
  Reflect.deleteProperty(document, 'modelContext');
}
