import React from 'react';
import {Form} from 'react-bootstrap';
import {useTranslation} from 'react-i18next';
import {FieldWrapper} from './FieldWrapper';
import {FieldProps, requiredRule} from './FieldProps';
import {toolParamProps} from '../services/webMcpAttributes';

export const SelectField: React.FC<FieldProps> = ({field, register, errorMessage}) => {
  const {t} = useTranslation();
  return (
    <FieldWrapper label={field.label} required={field.required} controlId={field.name}>
      <Form.Select
        {...toolParamProps(field)}
        {...register(field.name, requiredRule(field, t))}
        isInvalid={!!errorMessage}
      >
        <option value="">{t('form.selectOption')}</option>
        {field.options?.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Form.Select>
      <Form.Control.Feedback type="invalid">{errorMessage}</Form.Control.Feedback>
    </FieldWrapper>
  );
};
