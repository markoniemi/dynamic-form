import {useEffect, useRef} from 'react';

/** A tool a page offers to an agent: the parts of WebMCP this app uses. See docs/tasks/webmcp.md. */
export interface WebMcpTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (input: Record<string, unknown>) => Promise<WebMcpResult>;
}

export interface WebMcpResult {
  content: { type: 'text'; text: string }[];
  isError?: boolean;
}

interface ModelContext {
  registerTool: (tool: WebMcpTool, options: { signal: AbortSignal }) => void;
}

/** A tool result with one text part; errors are returned to the agent, not thrown. */
export function textResult(text: string, isError = false): WebMcpResult {
  return isError ? {content: [{type: 'text', text}], isError: true} : {content: [{type: 'text', text}]};
}

function modelContext(): ModelContext | undefined {
  return (document as Document & { modelContext?: ModelContext }).modelContext;
}

/**
 * Offers the tool to the agent while the component is mounted; a null tool offers nothing.
 * Does nothing without browser support. A failed registration is logged, not thrown.
 */
export function useWebMcpTool(tool: WebMcpTool | null): void {
  const latest = useRef(tool);
  useEffect(() => {
    latest.current = tool;
  });

  // Register again only when what the agent sees changes, not on every render
  const offered = tool && JSON.stringify({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  });

  useEffect(() => {
    const context = modelContext();
    const current = latest.current;
    if (!offered || !context || !current) {
      return;
    }
    const controller = new AbortController();
    try {
      context.registerTool({
        ...current,
        execute: (input) => latest.current
          ? latest.current.execute(input)
          : Promise.resolve(textResult('This tool is no longer available.', true)),
      }, {signal: controller.signal});
    } catch (error) {
      console.error(`WebMCP tool "${current.name}" was not registered`, error);
    }
    return () => controller.abort();
  }, [offered]);
}
