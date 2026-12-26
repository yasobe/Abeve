// Finds text for people that was written in a screen instead of a translation file.
// eslint.config.mjs uses it, and text-rules.test.mjs checks what it catches.

/** Attributes that a person sees or hears. */
const ATTRIBUTES =
  'label|title|subtitle|text|alt|placeholder|problem|(confirm|cancel|retry|accessibility)Label|accessibilityHint|aria-(label|description|valuetext)';
/** Words, but not the name of a text such as 'settings.title'. */
const WORDS = '/^(?!\\w+(\\.\\w+)+$).*[A-Za-z]/';

const SELECTORS = [
  // Hebrew anywhere, and any word between tags.
  'Literal[value=/[\\u0590-\\u05FF]/]',
  'TemplateElement[value.raw=/[\\u0590-\\u05FF]/]',
  'JSXText[value=/[A-Za-z\\u0590-\\u05FF]/]',
  `JSXExpressionContainer > Literal[value=${WORDS}]:not(JSXAttribute *)`,
  // Words in those attributes, also inside braces or after a condition.
  `JSXAttribute[name.name=/^(${ATTRIBUTES})$/] > Literal[value=${WORDS}]`,
  `JSXAttribute[name.name=/^(${ATTRIBUTES})$/] > JSXExpressionContainer > :matches(Literal[value=${WORDS}], TemplateLiteral)`,
  `JSXAttribute[name.name=/^(${ATTRIBUTES})$/] > JSXExpressionContainer > ConditionalExpression > Literal[value=${WORDS}]`,
  // Page titles.
  `Property[key.name=/^(title|description)$/] > Literal[value=${WORDS}]`,
];

export const noTextInScreens = [
  'error',
  ...SELECTORS.map((selector) => ({
    selector,
    message: 'Write the text in packages/shared/src/i18n, in every language, and use t(...).',
  })),
];
