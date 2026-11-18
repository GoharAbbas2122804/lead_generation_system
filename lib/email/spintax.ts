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

  let current = text;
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

  // Unescape any literal escaped pipes \| -> |
  return current.replace(/\\\|/g, '|');
}

/**
 * Calculates the theoretical total number of unique email copy variations
 * produced by the Spintax blocks.
 */
export function countSpintaxVariations(text: string): number {
  if (!text || typeof text !== 'string') return 1;

  let count = 1;
  const spintaxRegex = /\{([^{}]*\|[^{}]*)\}/g;
  let match: RegExpExecArray | null;

  while ((match = spintaxRegex.exec(text)) !== null) {
    const options = match[1].split(/(?<!\\)\|/);
    if (options.length > 1) {
      count *= options.length;
    }
  }

  return Math.min(count, 1_000_000);
}
