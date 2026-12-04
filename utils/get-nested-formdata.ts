export function getNestedFormData(formData: FormData): Record<string, any> {
  const root = {};

  for (const [key, value] of formData.entries()) {
    const parts = key.split('.');
    let current: Record<string, any> = root;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const nextPart = parts[i + 1];

      // If we are at the last part, assign the value
      if (i === parts.length - 1) {
        current[part] = value;
      } else {
        // If the NEXT part is an integer, the current part must be an array
        const isNextPartArray = !isNaN(Number(nextPart));

        if (!current[part]) {
          current[part] = isNextPartArray ? [] : {};
        }

        current = current[part];
      }
    }
  }

  return root;
}