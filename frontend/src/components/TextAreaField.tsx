import React from 'react';
import {Form} from 'react-bootstrap';
import {useTranslation} from 'react-i18next';
import {FieldWrapper} from './FieldWrapper';
import {FieldProps, requiredRule} from './FieldProps';
import {toolParamProps} from '../services/webMcpAttributes';

export const TextAreaField: React.FC<FieldProps> = ({field, register, errorMessage}) => {
  const {t} = useTranslation();
  return (
    <FieldWrapper label={field.label} required={field.required} controlId={field.name}>
      <Form.Control
        as="textarea"
        rows={4}
        placeholder={field.placeholder}
        {...toolParamProps(field)}
        {...register(field.name, requiredRule(field, t))}
        isInvalid={!!errorMessage}
      />
      <Form.Control.Feedback type="invalid">{errorMessage}</Form.Control.Feedback>
    </FieldWrapper>
  );
};
