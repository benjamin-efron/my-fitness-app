// React Native's own list of color names, so a word like 'primary' isn't taken for one.
const toColor = require('@react-native/normalize-colors');

const HEX = /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i;
// Anywhere in the string, for a shadow like '0 1px 2px rgba(0, 0, 0, 0.2)'.
const FUNCTION = /\b(rgb|hsl|hwb)a?\(/i;
const NAME = /^[a-z]+$/i;

const TAKES_COLOR = /(color|^fill|^stroke)$/i;
const PASSES_ON = ['ConditionalExpression', 'LogicalExpression', 'TSAsExpression', 'JSXExpressionContainer', 'ObjectExpression'];

/** What `parent` calls the value it's given, such as `color` in `{ color: 'red' }`. */
function nameIn(parent) {
  switch (parent.type) {
    case 'Property':
      return parent.key.name ?? parent.key.value;
    case 'JSXAttribute':
      return parent.name.name;
    case 'VariableDeclarator':
      return parent.id.name;
    case 'AssignmentPattern':
      return parent.left.name;
  }
}

/** Whether `node` is given to something named like a color, even inside `a ? b : c` or `trackColor={{ true: b }}`. */
function isForColor(node) {
  for (let value = node; ; value = value.parent) {
    const { parent } = value;
    // In `kind === 'a' ? b : c`, only b and c can be the color.
    if (parent.type === 'ConditionalExpression' && parent.test === value) {
      return false;
    }
    if (TAKES_COLOR.test(String(nameIn(parent)))) {
      return parent.key !== value;
    }
    if (parent.type !== 'Property' && !PASSES_ON.includes(parent.type)) {
      return false;
    }
  }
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
        const isName = NAME.test(text) && text !== 'transparent' && toColor(text) !== null;
        if (HEX.test(text) || FUNCTION.test(text) || (isName && isForColor(node))) {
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
