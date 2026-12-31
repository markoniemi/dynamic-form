import {describe, expect, it, vi} from 'vitest';
import {buildFillFormTool, checkFillValues, fillFormSchema} from '../../src/services/fillFormTool';
import {toolParamDescription, toolParamProps} from '../../src/services/webMcpAttributes';
import {TestFields} from '../testdata/TestFields';

const allFields = [
  TestFields.text,
  TestFields.email,
  TestFields.textarea,
  TestFields.date,
  TestFields.select,
  TestFields.radio,
  TestFields.checkbox,
  TestFields.checkboxGroup,
];

describe('webMcpAttributes', () => {
  it('describes a plain field by its label', () => {
    expect(toolParamDescription(TestFields.text)).toBe('Full Name');
    expect(toolParamProps(TestFields.text)).toEqual({toolparamdescription: 'Full Name'});
  });

  it('lists the allowed values of a choice field', () => {
    expect(toolParamDescription(TestFields.select)).toBe('Country. One of: us (United States), ca (Canada).');
  });
});

describe('fillFormSchema', () => {
  const schema = fillFormSchema(allFields) as {
    properties: Record<string, Record<string, unknown>>;
    required?: unknown;
  };

  it('maps text-like fields to strings', () => {
    expect(schema.properties.fullName).toEqual({type: 'string', description: 'Full Name'});
    expect(schema.properties.birthDate).toEqual({type: 'string', description: 'Birth Date'});
  });

  it('maps choice fields to enum values', () => {
    expect(schema.properties.country).toMatchObject({type: 'string', enum: ['us', 'ca']});
    expect(schema.properties.gender).toMatchObject({type: 'string', enum: ['male', 'female']});
  });

  it('maps checkboxes to arrays of enum values, or strings without options', () => {
    expect(schema.properties.interests).toMatchObject({type: 'array', items: {type: 'string', enum: ['coding', 'music']}});
    expect(schema.properties.newsletter).toMatchObject({type: 'array', items: {type: 'string'}});
  });

  it('marks no field as required', () => {
    expect(schema.required).toBeUndefined();
  });
});

describe('checkFillValues', () => {
  it('accepts valid values for every field type', () => {
    expect(checkFillValues(allFields, {
      fullName: 'Jane',
      message: 'Hi',
      country: 'ca',
      gender: 'female',
      interests: ['coding', 'music'],
    })).toEqual([]);
  });

  it('rejects an unknown field', () => {
    expect(checkFillValues(allFields, {nope: 'x'})).toEqual(['Unknown field "nope".']);
  });

  it('rejects a wrong type', () => {
    expect(checkFillValues(allFields, {fullName: 42})).toEqual(['"fullName" must be a string.']);
    expect(checkFillValues(allFields, {interests: 'coding'})).toEqual(['"interests" must be a list of strings.']);
  });

  it('rejects an unknown option for a choice and for a checkbox group', () => {
    expect(checkFillValues(allFields, {country: 'fi'})).toEqual(['"country" has unknown option "fi".']);
    expect(checkFillValues(allFields, {interests: ['coding', 'golf']}))
      .toEqual(['"interests" has unknown option(s): golf.']);
  });
});

describe('buildFillFormTool', () => {
  it('fills nothing when a value is rejected', async () => {
    const setValue = vi.fn();
    const tool = buildFillFormTool(allFields, setValue, () => ({}));

    const result = await tool.execute({country: 'fi'});
    expect(setValue).not.toHaveBeenCalled();
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain('Nothing was filled.');
  });

  it('fills the values, names empty required fields and says nothing was submitted', async () => {
    const setValue = vi.fn();
    const tool = buildFillFormTool(allFields, setValue, () => ({fullName: 'Jane', country: ''}));

    const result = await tool.execute({fullName: 'Jane'});
    expect(setValue).toHaveBeenCalledWith('fullName', 'Jane', {shouldValidate: true, shouldDirty: true});
    expect(result.isError).toBeUndefined();
    const text = result.content[0].text;
    expect(text).toContain('Filled: fullName.');
    expect(text).toContain('Required fields still empty: email, country.');
    expect(text).toContain('nothing was submitted');
  });
});
