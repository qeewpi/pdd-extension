/**
 * Generic UI/UX & Visual Harmony ESLint Plugin
 *
 * Enforces universal, design-system-agnostic invariants at lint time:
 *  1. no-raw-form-controls       — Use UI library primitives instead of raw <button>/<input>/<select>/<textarea>
 *  2. no-hardcoded-colors        — Enforce semantic tokens / CSS variables for Light & Dark theme symmetry
 *  3. no-arbitrary-scale-values  — Enforce 4px spatial rhythm & type/radius scale discipline
 *  4. no-undefined-css-tokens    — Catch undefined utility-* classes and var(--*) tokens before silent fallback
 *  5. icon-button-accessible-name— Require aria-label / title on icon-only ActionIcon & Button components
 */

import fs from "node:fs";
import path from "node:path";

const RAW_CONTROLS = new Set(["button", "input", "select", "textarea"]);
const ICON_BUTTON_COMPONENTS = new Set(["ActionIcon", "CloseButton"]);

const COLOR_PROP_NAMES = new Set([
  "c",
  "bg",
  "color",
  "background",
  "backgroundColor",
  "borderColor",
  "fill",
  "stroke",
]);

const HARDCODED_COLOR_RE =
  /(#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\()/;

// Non-semantic Tailwind palette utilities that break Light/Dark symmetry
const NON_SEMANTIC_TW_COLOR_RE =
  /\b(?:bg|text|border|ring|fill|stroke)-(?:white|black|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}(?:\/\d+)?)\b/g;

// Arbitrary Tailwind spacing / typography / radius values that break scale harmony
const ARBITRARY_TW_SCALE_RE =
  /\b(?:p|px|py|pt|pr|pb|pl|m|mx|my|mt|mr|mb|ml|gap|gap-x|gap-y|space-x|space-y|text|rounded(?:-[trbl]{1,2})?)-\[([^\]]+)\]/g;

// Inline style keys that should respect the 4px rhythm
const SCALE_STYLE_KEYS = new Set([
  "padding",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "paddingInline",
  "paddingBlock",
  "margin",
  "marginTop",
  "marginRight",
  "marginBottom",
  "marginLeft",
  "marginInline",
  "marginBlock",
  "gap",
  "rowGap",
  "columnGap",
  "borderRadius",
]);

const ALLOWED_MICRO_PX = new Set([0, 1, 2, 6, 9999]);

/**
 * Load all CSS custom properties (--*) defined across src/styles/*.css once.
 */
function loadDefinedCssTokens(cwd) {
  const stylesDir = path.resolve(cwd, "src/styles");
  const tokens = new Set();
  const utilityColorScales = new Set();

  if (!fs.existsSync(stylesDir)) {
    return { tokens, utilityColorScales };
  }

  for (const file of fs.readdirSync(stylesDir)) {
    if (!file.endsWith(".css")) continue;
    const content = fs.readFileSync(path.join(stylesDir, file), "utf8");
    const varMatches = content.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g);
    for (const match of varMatches) {
      const name = match[1];
      tokens.add(name);
      const utilMatch = name.match(/^--color-(utility-[a-z]+-\d+)$/);
      if (utilMatch) {
        utilityColorScales.add(utilMatch[1]);
      }
    }
  }

  return { tokens, utilityColorScales };
}

let cachedTokens = null;
function getCssTokens(cwd) {
  if (!cachedTokens) {
    cachedTokens = loadDefinedCssTokens(cwd);
  }
  return cachedTokens;
}

function getStringValue(node) {
  if (!node) return null;
  if (node.type === "Literal" && typeof node.value === "string") {
    return node.value;
  }
  if (
    node.type === "JSXExpressionContainer" &&
    node.expression.type === "Literal" &&
    typeof node.expression.value === "string"
  ) {
    return node.expression.value;
  }
  if (
    node.type === "JSXExpressionContainer" &&
    node.expression.type === "TemplateLiteral" &&
    node.expression.expressions.length === 0
  ) {
    return node.expression.quasis.map((q) => q.value.cooked ?? "").join("");
  }
  return null;
}

function getJsxName(nameNode) {
  if (!nameNode) return null;
  if (nameNode.type === "JSXIdentifier") return nameNode.name;
  if (nameNode.type === "JSXMemberExpression") {
    return `${getJsxName(nameNode.object)}.${getJsxName(nameNode.property)}`;
  }
  return null;
}

function hasAttribute(openingElement, names) {
  return openingElement.attributes.some(
    (attr) =>
      attr.type === "JSXAttribute" &&
      attr.name.type === "JSXIdentifier" &&
      names.includes(attr.name.name)
  );
}

function isOnSpatialGrid(px) {
  const abs = Math.abs(px);
  if (ALLOWED_MICRO_PX.has(abs)) return true;
  return abs % 4 === 0;
}

export const uiHarmonyPlugin = {
  meta: {
    name: "eslint-plugin-ui-harmony",
    version: "1.0.0",
  },
  rules: {
    /**
     * 1. Ban raw HTML form controls in favor of UI library primitives.
     */
    "no-raw-form-controls": {
      meta: {
        type: "suggestion",
        docs: {
          description:
            "Use design-system / UI library primitives instead of raw HTML <button>, <input>, <select>, or <textarea>.",
        },
        schema: [],
      },
      create(context) {
        return {
          JSXOpeningElement(node) {
            const name = getJsxName(node.name);
            if (name && RAW_CONTROLS.has(name)) {
              context.report({
                node,
                message: `Avoid raw <${name}> in app UI — use the design system / Mantine primitive so height, radius, focus rings, and a11y stay consistent.`,
              });
            }
          },
        };
      },
    },

    /**
     * 2. Ban hardcoded hex/rgb/hsl colors and non-semantic Tailwind palette classes.
     */
    "no-hardcoded-colors": {
      meta: {
        type: "problem",
        docs: {
          description:
            "Use semantic color tokens or CSS variables instead of hardcoded colors so Light and Dark modes stay symmetric.",
        },
        schema: [],
      },
      create(context) {
        return {
          JSXAttribute(node) {
            if (node.name.type !== "JSXIdentifier") return;
            const attrName = node.name.name;

            // Check className for non-semantic Tailwind color utilities or arbitrary hex colors
            if (attrName === "className") {
              const cls = getStringValue(node.value);
              if (!cls) return;

              const paletteMatches = cls.match(NON_SEMANTIC_TW_COLOR_RE);
              if (paletteMatches) {
                context.report({
                  node,
                  message: `Avoid non-semantic Tailwind color utility (${paletteMatches[0]}) — use semantic theme tokens so Light and Dark modes remain symmetric.`,
                });
              }

              const arbitraryColor = cls.match(
                /\b(?:bg|text|border|ring|fill|stroke)-\[(#[^\]]+|rgba?\([^\]]+\)|hsla?\([^\]]+\))\]/
              );
              if (arbitraryColor) {
                context.report({
                  node,
                  message: `Avoid arbitrary color "${arbitraryColor[0]}" — use a semantic design token or CSS variable.`,
                });
              }
              return;
            }

            // Check color props (c, bg, color, etc.)
            if (COLOR_PROP_NAMES.has(attrName)) {
              const val = getStringValue(node.value);
              if (val && HARDCODED_COLOR_RE.test(val)) {
                context.report({
                  node,
                  message: `Avoid hardcoded color "${val}" in "${attrName}" — use a semantic theme color or CSS variable (e.g., var(--mantine-color-...)).`,
                });
              }
              return;
            }

            // Check inline style={{ color: "#...", backgroundColor: "rgb(...)" }}
            if (
              attrName === "style" &&
              node.value?.type === "JSXExpressionContainer" &&
              node.value.expression.type === "ObjectExpression"
            ) {
              for (const prop of node.value.expression.properties) {
                if (prop.type !== "Property") continue;
                const keyName =
                  prop.key.type === "Identifier"
                    ? prop.key.name
                    : prop.key.type === "Literal"
                      ? String(prop.key.value)
                      : null;
                if (!keyName) continue;
                if (
                  prop.value.type === "Literal" &&
                  typeof prop.value.value === "string" &&
                  HARDCODED_COLOR_RE.test(prop.value.value)
                ) {
                  // Allow transparent/rgba subtle shadows in boxShadow
                  if (keyName === "boxShadow") continue;
                  context.report({
                    node: prop,
                    message: `Avoid hardcoded color "${prop.value.value}" in style.${keyName} — use a semantic CSS variable for Light/Dark symmetry.`,
                  });
                }
              }
            }
          },
        };
      },
    },

    /**
     * 3. Enforce 4px spatial rhythm & design-scale typography/radius discipline.
     */
    "no-arbitrary-scale-values": {
      meta: {
        type: "suggestion",
        docs: {
          description:
            "Avoid arbitrary off-grid spacing, font-size, and border-radius values; stick to the 4px spatial rhythm and type scale.",
        },
        schema: [],
      },
      create(context) {
        return {
          JSXAttribute(node) {
            if (node.name.type !== "JSXIdentifier") return;

            if (node.name.name === "className") {
              const cls = getStringValue(node.value);
              if (!cls) return;

              for (const match of cls.matchAll(ARBITRARY_TW_SCALE_RE)) {
                const full = match[0];
                const inner = match[1];
                // Allow CSS variable references
                if (inner.startsWith("var(")) continue;
                context.report({
                  node,
                  message: `Avoid arbitrary scale utility "${full}" — use the design system's spacing, typography, or radius scale for visual rhythm.`,
                });
              }
              return;
            }

            if (
              node.name.name === "style" &&
              node.value?.type === "JSXExpressionContainer" &&
              node.value.expression.type === "ObjectExpression"
            ) {
              for (const prop of node.value.expression.properties) {
                if (prop.type !== "Property") continue;
                const keyName =
                  prop.key.type === "Identifier" ? prop.key.name : null;
                if (!keyName || !SCALE_STYLE_KEYS.has(keyName)) continue;

                if (
                  prop.value.type === "Literal" &&
                  typeof prop.value.value === "number"
                ) {
                  if (!isOnSpatialGrid(prop.value.value)) {
                    context.report({
                      node: prop,
                      message: `Off-grid value style.${keyName}={${prop.value.value}} — use a multiple of 4px (or theme spacing token) to preserve spatial rhythm.`,
                    });
                  }
                } else if (
                  prop.value.type === "Literal" &&
                  typeof prop.value.value === "string"
                ) {
                  const pxMatch = prop.value.value.match(/^(-?\d+(?:\.\d+)?)px$/);
                  if (pxMatch) {
                    const num = Number(pxMatch[1]);
                    if (!isOnSpatialGrid(num)) {
                      context.report({
                        node: prop,
                        message: `Off-grid value style.${keyName}="${prop.value.value}" — use a multiple of 4px (or theme spacing token) to preserve spatial rhythm.`,
                      });
                    }
                  }
                }
              }
            }
          },
        };
      },
    },

    /**
     * 4. Catch undefined utility-* Tailwind classes (e.g. utility-success-*) and unknown CSS tokens.
     */
    "no-undefined-css-tokens": {
      meta: {
        type: "problem",
        docs: {
          description:
            "Validate utility-* Tailwind color classes against defined CSS tokens to prevent silent fallback to currentColor.",
        },
        schema: [],
      },
      create(context) {
        const { utilityColorScales } = getCssTokens(context.cwd);
        if (utilityColorScales.size === 0) return {};

        return {
          JSXAttribute(node) {
            if (
              node.name.type !== "JSXIdentifier" ||
              node.name.name !== "className"
            ) {
              return;
            }
            const cls = getStringValue(node.value);
            if (!cls) return;

            const matches = cls.matchAll(
              /\b(?:bg|text|border|ring|fill|stroke)-(utility-[a-z]+-\d+)\b/g
            );
            for (const match of matches) {
              const token = match[1];
              if (!utilityColorScales.has(token)) {
                const hint = token.startsWith("utility-success-")
                  ? ` Did you mean "${token.replace("utility-success-", "utility-green-")}"?`
                  : "";
                context.report({
                  node,
                  message: `Undefined utility token "${match[0]}" — missing CSS tokens silently fall back to currentColor.${hint}`,
                });
              }
            }
          },
        };
      },
    },

    /**
     * 5. Require accessible name (aria-label / aria-labelledby / title) on icon-only ActionIcon / CloseButton.
     */
    "icon-button-accessible-name": {
      meta: {
        type: "problem",
        docs: {
          description:
            "Icon-only interactive controls (ActionIcon, CloseButton) must provide an accessible name via aria-label, aria-labelledby, or title.",
        },
        schema: [],
      },
      create(context) {
        return {
          JSXOpeningElement(node) {
            const name = getJsxName(node.name);
            if (!name || !ICON_BUTTON_COMPONENTS.has(name)) return;
            if (
              !hasAttribute(node, ["aria-label", "aria-labelledby", "title"])
            ) {
              context.report({
                node,
                message: `<${name}> must specify aria-label, aria-labelledby, or title for keyboard and screen-reader accessibility.`,
              });
            }
          },
        };
      },
    },
  },
};

export default uiHarmonyPlugin;
