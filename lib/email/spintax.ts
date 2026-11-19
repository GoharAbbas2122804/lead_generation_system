// lib/email/spintax.ts — Robust Nested Spintax Parser & Variation Calculator
// Example: "{Hi|Hello|Hey} {{contactPerson|there}}, {I saw|I noticed} your business..."

/**
 * Checks if the text contains Spintax formatting: {option1|option2}
 */
export function hasSpintax(text: string): boolean {
  return /\{[^{}]*\|[^{}]*\}/.test(text);
}

/**
 * Recursively resolves nested Spintax blocks from inside-out.
 * Safely ignores non-spintax braces like {{variable}} interpolation tags.
 * Safely handles arbitrary levels of nesting like:
 * "{Great|{Super|Awesome}} to connect!"
 */
export function parseSpintax(text: string): string {
  if (!text || typeof text !== 'string') return '';

  // Protect {{variable}} tags from being parsed as Spintax
  const placeholders: string[] = [];
  let current = text.replace(/\{\{[^{}]+\}\}/g, (match) => {
    placeholders.push(match);
    return `__VAR_INTERP_${placeholders.length - 1}__`;
  });

  // Match only blocks that contain at least one unescaped pipe
  const spintaxRegex = /\{([^{}]*\|[^{}]*)\}/g;

  // Max 50 iterations to prevent infinite loops in malformed input
  let loopCount = 0;
  while (spintaxRegex.test(current) && loopCount < 50) {
    loopCount++;
    current = current.replace(spintaxRegex, (_match, group: string) => {
      // Split on pipes that are not escaped
      const options = group.split(/(?<!\\)\|/);
      if (options.length <= 1) {
        return _match; // Keep untouched if no alternatives
      }
      const selectedIndex = Math.floor(Math.random() * options.length);
      return options[selectedIndex].trim();
    });
  }

  // Restore variable tags
  current = current.replace(/__VAR_INTERP_(\d+)__/g, (_m, idx: string) => {
    return placeholders[Number(idx)] || _m;
  });

  // Unescape any literal escaped pipes \| -> |
  return current.replace(/\\\|/g, '|');
}

/**
 * Calculates the theoretical total number of unique email copy variations
 * produced by the Spintax blocks, supporting arbitrary nested levels.
 */
export function countSpintaxVariations(text: string): number {
  if (!text || typeof text !== 'string') return 1;

  // Strip {{variable}} interpolation tags so they are never counted as Spintax
  const sanitized = text.replace(/\{\{[^{}]+\}\}/g, '__VAR__');
  if (!hasSpintax(sanitized)) return 1;

  let current = sanitized;
  const spintaxRegex = /\{([^{}]*\|[^{}]*)\}/g;
  let totalMultiplier = 1;
  let loopCount = 0;

  while (spintaxRegex.test(current) && loopCount < 50) {
    loopCount++;
    current = current.replace(spintaxRegex, (_match, group: string) => {
      const options = group.split(/(?<!\\)\|/);
      if (options.length > 1) {
        totalMultiplier *= options.length;
      }
      return options[0] || '';
    });
  }

  return Math.max(1, Math.min(totalMultiplier, 1_000_000));
}
