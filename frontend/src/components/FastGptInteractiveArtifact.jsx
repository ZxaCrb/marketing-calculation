import { useMemo, useState } from 'react';
import { Check, ListChecks, Send } from 'lucide-react';

function fieldKey(field, index) {
  return field.key || field.label || `field_${index}`;
}

function initialFieldValue(field) {
  if (field.value !== undefined && field.value !== null) return field.value;
  if (field.defaultValue !== undefined && field.defaultValue !== null) return field.defaultValue;
  return '';
}

function hasOptions(field) {
  return Array.isArray(field.list) && field.list.some((option) => option?.label || option?.value);
}

function normalizeSubmittedValue(field, value) {
  if ((field.valueType === 'number' || field.type === 'numberInput') && value !== '') {
    const numberValue = Number(value);
    return Number.isNaN(numberValue) ? value : numberValue;
  }
  return value;
}

export function FastGptInteractiveArtifact({ artifact, disabled, onSubmit }) {
  const interactive = artifact.payload?.interactive;
  const inputForm = useMemo(() => interactive?.params?.inputForm || [], [interactive]);
  const [values, setValues] = useState(() =>
    Object.fromEntries(inputForm.map((field, index) => [fieldKey(field, index), initialFieldValue(field)]))
  );

  if (!interactive) return null;

  const isSubmitted = artifact.status === 'submitted';
  const isDisabled = disabled || isSubmitted;
  const description = interactive.params?.description || artifact.title || '';

  function submitUserInput(event) {
    event.preventDefault();
    const payload = {};
    inputForm.forEach((field, index) => {
      const key = fieldKey(field, index);
      payload[key] = normalizeSubmittedValue(field, values[key] ?? '');
    });
    onSubmit(artifact, payload, '\u5df2\u63d0\u4ea4\u8865\u5145\u4fe1\u606f');
  }

  if (interactive.type === 'userSelect') {
    const options = interactive.params?.userSelectOptions || [];
    return (
      <section className="fastgpt-interactive">
        <div className="fastgpt-interactive-title">
          <ListChecks size={16} />
          <span>{description || '\u8bf7\u9009\u62e9'}</span>
        </div>
        <div className="fastgpt-option-list">
          {options.map((option, index) => {
            const value = String(option.value || option.key || '');
            const label = String(option.value || option.key || `Option ${index + 1}`);
            return (
              <button
                className="fastgpt-option-button"
                type="button"
                key={`${option.key || value}-${index}`}
                disabled={isDisabled || !value}
                onClick={() => onSubmit(artifact, value, label)}
              >
                <Check size={15} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  if (interactive.type === 'userInput') {
    const missingRequired = inputForm.some((field, index) => {
      const key = fieldKey(field, index);
      return field.required && String(values[key] ?? '').trim() === '';
    });

    return (
      <form className="fastgpt-interactive" onSubmit={submitUserInput}>
        <div className="fastgpt-interactive-title">
          <ListChecks size={16} />
          <span>{description || '\u8bf7\u586b\u5199\u4fe1\u606f'}</span>
        </div>
        <div className="fastgpt-form-grid">
          {inputForm.map((field, index) => {
            const key = fieldKey(field, index);
            const label = field.label || key;
            const value = values[key] ?? '';
            return (
              <label className="fastgpt-form-field" key={`${key}-${index}`}>
                <span>
                  {label}
                  {field.required ? <strong>*</strong> : null}
                </span>
                {field.description ? <small>{field.description}</small> : null}
                {hasOptions(field) ? (
                  <select
                    value={value}
                    disabled={isDisabled}
                    required={Boolean(field.required)}
                    onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))}
                  >
                    <option value="">\u8bf7\u9009\u62e9</option>
                    {field.list.map((option, optionIndex) => (
                      <option value={option.value || option.label || ''} key={`${key}-${optionIndex}`}>
                        {option.label || option.value}
                      </option>
                    ))}
                  </select>
                ) : field.type === 'textarea' ? (
                  <textarea
                    value={value}
                    disabled={isDisabled}
                    required={Boolean(field.required)}
                    onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))}
                  />
                ) : (
                  <input
                    type={field.type === 'numberInput' || field.valueType === 'number' ? 'number' : 'text'}
                    value={value}
                    disabled={isDisabled}
                    required={Boolean(field.required)}
                    onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))}
                  />
                )}
              </label>
            );
          })}
        </div>
        <button className="fastgpt-submit-button" type="submit" disabled={isDisabled || missingRequired}>
          <Send size={15} />
          <span>\u63d0\u4ea4</span>
        </button>
      </form>
    );
  }

  return (
    <section className="fastgpt-interactive">
      <div className="fastgpt-interactive-title">
        <ListChecks size={16} />
        <span>\u6682\u4e0d\u652f\u6301\u7684 FastGPT \u4ea4\u4e92\u7c7b\u578b\uff1a{interactive.type}</span>
      </div>
    </section>
  );
}
