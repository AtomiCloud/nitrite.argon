import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FieldError, fieldErrorProps } from './field-error';

describe('FieldError', () => {
  it('renders the message as an announced alert with the id the field points at', () => {
    // Arrange
    const el = createElement(FieldError, { id: 'name-error' }, 'Enter your name');
    // Act
    const html = renderToStaticMarkup(el);
    // Assert
    expect(html).toContain('id="name-error"');
    expect(html).toContain('role="alert"');
    expect(html).toContain('Enter your name');
    expect(html).toContain('<svg'); // the leading alert icon
  });

  it('renders nothing while there is no error, so callers can pass the raw value', () => {
    // Arrange / Act
    const none = renderToStaticMarkup(createElement(FieldError, { id: 'a' }, undefined));
    const empty = renderToStaticMarkup(createElement(FieldError, { id: 'a' }, ''));
    // Assert
    expect(none).toBe('');
    expect(empty).toBe('');
  });
});

describe('fieldErrorProps', () => {
  it('marks the field invalid and points it at the error', () => {
    // Arrange / Act
    const props = fieldErrorProps('name-error', 'Required');
    // Assert
    expect(props).toEqual({ 'aria-invalid': true, 'aria-describedby': 'name-error' });
  });

  it('adds nothing while the field is fine', () => {
    // Arrange / Act / Assert
    expect(fieldErrorProps('name-error', undefined)).toEqual({});
    expect(fieldErrorProps('name-error', '')).toEqual({});
  });
});
