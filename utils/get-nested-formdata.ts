export function getNestedFormData(formData: FormData): Record<string, unknown> {
  const root: Record<string, unknown> = {};

  for (const [key, value] of formData.entries()) {
    const parts = key.split('.');
    let current: Record<string, unknown> = root;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const nextPart = parts[i + 1];

      if (i === parts.length - 1) {
        current[part] = value;
      } else {
        const isNextPartArray = !Number.isNaN(Number(nextPart));
        const existing = current[part];
        if (typeof existing !== 'object' || existing === null) {
          current[part] = isNextPartArray ? [] : {};
        }
        const next = current[part];
        if (typeof next === 'object' && next !== null) {
          current = next as Record<string, unknown>;
        }
      }
    }
  }

  return root;
}