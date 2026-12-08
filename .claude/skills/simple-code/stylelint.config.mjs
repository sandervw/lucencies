// Simple-code lint rules for CSS; numbers refer to SKILL.md.

/** The stylelint rules that check_code.py runs on every stylesheet. */
export default {
  rules: {
    // Flat (6): a rule nests one level, at-rules included.
    "max-nesting-depth": 1,
    // Flat (6): short selectors a reader can follow.
    "selector-max-compound-selectors": 3,
    // Flat (6): no id selectors outranking classes.
    "selector-max-id": 0,
    // Fail loudly (7): no silent overrides with important.
    "declaration-no-important": true,
    // Fail loudly (7): no empty blocks.
    "block-no-empty": true,
    // Fail loudly (7): one block per selector, so nothing overrides silently.
    "no-duplicate-selectors": true,
    // Fail loudly (7): no repeated property, except a fallback in another unit.
    "declaration-block-no-duplicate-properties": [
      true,
      { ignore: ["consecutive-duplicates-with-different-syntaxes"] },
    ],
    // Fail loudly (7): no shorthand silently undoing an earlier longhand.
    "declaration-block-no-shorthand-property-overrides": true,
    // Fail loudly (7): double slashes silently drop the next declaration.
    "no-invalid-double-slash-comments": true,
    // Fail loudly (7): browsers silently skip unknown names.
    "property-no-unknown": true,
    "unit-no-unknown": true,
    "selector-pseudo-class-no-unknown": true,
    "selector-pseudo-element-no-unknown": true,
    "at-rule-no-unknown": true,
    "color-no-invalid-hex": true,
    "function-no-unknown": true,
    // Fail loudly (7): a missing font falls back to a generic one.
    "font-family-no-missing-generic-family-keyword": true,
    // Keep behaviour local (4): only the rendering component imports a stylesheet.
    "at-rule-disallowed-list": ["import"],
  },
};
