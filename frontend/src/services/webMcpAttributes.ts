import {FormField} from '../types/Form';

/** Text an agent reads for a field: its label and, for choice fields, the allowed values. */
export function toolParamDescription(field: FormField): string {
  const label = field.label || field.name;
  if (!field.options?.length) {
    return label;
  }
  const choices = field.options.map((option) => `${option.value} (${option.label})`).join(', ');
  return `${label}. One of: ${choices}.`;
}

/** Spread onto a field's control: the attribute WebMCP's declarative API reads. */
export function toolParamProps(field: FormField): { toolparamdescription: string } {
  return {toolparamdescription: toolParamDescription(field)};
}
