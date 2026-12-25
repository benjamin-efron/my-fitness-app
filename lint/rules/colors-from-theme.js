// A whole string, so text that only mentions a color is fine.
const COLOR = /^(#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$|(rgb|hsl|hwb)a?\()/i;
const COLOR_NAME = /^[a-z]+$/i;

/** Whether `node` is the value of something like `color` or `backgroundColor`, even inside `a ? b : c`. */
function isColorValue(node) {
  let value = node;
  while (['ConditionalExpression', 'LogicalExpression', 'TSAsExpression', 'JSXExpressionContainer'].includes(value.parent.type)) {
    // In `kind === 'a' ? b : c`, only b and c can be the color.
    if (value.parent.type === 'ConditionalExpression' && value.parent.test === value) {
      return false;
    }
    value = value.parent;
  }
  const { parent } = value;
  if ((parent.type !== 'Property' && parent.type !== 'JSXAttribute') || parent.value !== value) {
    return false;
  }
  const name = parent.type === 'Property' ? (parent.key.name ?? parent.key.value) : parent.name.name;
  return /color$/i.test(String(name));
}

module.exports = {
  files: ['src/**'],
  ignores: ['src/constants/theme.ts', 'src/testing/**', '**/*.test.*'],
  rule: {
    meta: {
      type: 'problem',
      docs: { description: 'Colors come from the theme' },
      messages: {
        color:
          "Don't write the color '{{color}}' here. Use one from src/constants/theme.ts, such as colors.text, or add it there if none fits.",
      },
      schema: [],
    },
    create(context) {
      function check(node, text) {
        // 'transparent' is the lack of a color, so it doesn't belong in a theme.
        const isName = COLOR_NAME.test(text) && text !== 'transparent' && isColorValue(node);
        if (COLOR.test(text) || isName) {
          context.report({ node, messageId: 'color', data: { color: text } });
        }
      }
      return {
        Literal(node) {
          if (typeof node.value === 'string') {
            check(node, node.value);
          }
        },
        TemplateLiteral: (node) => check(node, node.quasis.map(({ value }) => value.raw).join('…')),
      };
    },
  },
};
