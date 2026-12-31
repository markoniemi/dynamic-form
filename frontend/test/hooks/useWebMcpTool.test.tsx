import {renderHook} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {useWebMcpTool, WebMcpTool} from '../../src/hooks/useWebMcpTool';
import {installFakeModelContext, removeFakeModelContext} from '../testdata/FakeModelContext';

const demoTool: WebMcpTool = {
  name: 'demo',
  description: 'demo tool',
  inputSchema: {type: 'object', properties: {}},
  execute: async () => ({content: [{type: 'text', text: 'ok'}]}),
};

describe('useWebMcpTool', () => {
  afterEach(() => {
    removeFakeModelContext();
    vi.restoreAllMocks();
  });

  it('registers the tool and removes it on unmount', () => {
    const {tools} = installFakeModelContext();
    const {unmount} = renderHook(() => useWebMcpTool(demoTool));

    expect(tools.get('demo')?.description).toBe('demo tool');
    unmount();
    expect(tools.has('demo')).toBe(false);
  });

  it('registers again when the description changes', () => {
    const {tools} = installFakeModelContext();
    const {rerender} = renderHook(({tool}) => useWebMcpTool(tool), {initialProps: {tool: demoTool}});

    rerender({tool: {...demoTool, description: 'changed'}});
    expect(tools.get('demo')?.description).toBe('changed');
  });

  it('registers nothing for a null tool', () => {
    const {registerTool} = installFakeModelContext();
    renderHook(() => useWebMcpTool(null));

    expect(registerTool).not.toHaveBeenCalled();
  });

  it('does nothing without browser support', () => {
    expect(() => renderHook(() => useWebMcpTool(demoTool))).not.toThrow();
  });

  it('logs a failed registration instead of throwing', () => {
    Object.defineProperty(document, 'modelContext', {
      value: {registerTool: () => { throw new Error('boom'); }},
      configurable: true,
    });
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => renderHook(() => useWebMcpTool(demoTool))).not.toThrow();
    expect(logged).toHaveBeenCalledWith(expect.stringContaining('demo'), expect.any(Error));
  });
});
