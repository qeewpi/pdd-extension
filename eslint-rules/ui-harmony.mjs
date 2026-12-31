/**
 * Generic UI/UX & Visual Harmony ESLint Plugin
 *
 * Enforces universal, design-system-agnostic invariants at lint time:
 *  1. no-raw-form-controls       — Use UI library primitives instead of raw <button>/<input>/<select>/<textarea>
 *  2. no-hardcoded-colors        — Enforce semantic tokens / CSS variables for Light & Dark theme symmetry
 *  3. no-arbitrary-scale-values  — Enforce 4px spatial rhythm & type/radius scale discipline
 *  4. no-undefined-css-tokens    — Catch undefined utility-* classes and var(--*) tokens before silent fallback
 *  5. icon-button-accessible-name— Require aria-label / title on icon-only ActionIcon & Button components
 *  6. typography-hierarchy       — Use <Title order={...}> instead of raw <h1>–<h6> and keep fontSize on the type ramp
 */

import fs from "node:fs";
import path from "node:path";

const RAW_CONTROLS = new Set(["button", "input", "select", "textarea"]);
const RAW_HEADINGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6"]);
const ALLOWED_FONT_SIZES_PX = new Set([10, 11, 12, 14, 16, 18, 20, 24, 30, 36]);
const ICON_BUTTON_COMPONENTS = new Set(["ActionIcon", "CloseButton"]);
const INTERACTIVE_TITLE_BANNED = new Set([
  "ActionIcon",
  "CloseButton",
  "IconButton",
  "Button",
  "button",
  "Anchor",
  "a",
]);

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
     * 4. Catch undefined utility-* Tailwind classes (e.g. utility-success-*) and unknown var(--*) tokens.
     */
    "no-undefined-css-tokens": {
      meta: {
        type: "problem",
        docs: {
          description:
            "Validate utility-* Tailwind color classes and var(--*) CSS custom properties against defined tokens to prevent silent fallback.",
        },
        schema: [],
      },
      create(context) {
        const { tokens, utilityColorScales } = getCssTokens(context.cwd);

        const checkCssVarRefs = (node, str) => {
          const matches = str.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)/g);
          for (const match of matches) {
            const varName = match[1];
            // Allow Mantine runtime vars and font vars
            if (
              varName.startsWith("--mantine-") ||
              varName.startsWith("--font-") ||
              varName === "--spacing" ||
              tokens.has(varName)
            ) {
              continue;
            }
            context.report({
              node,
              message: `Undefined CSS variable "${varName}" — not found in src/styles/*.css or --mantine-* tokens.`,
            });
          }
        };

        return {
          JSXAttribute(node) {
            if (node.name.type !== "JSXIdentifier") return;
            const attrName = node.name.name;

            if (attrName === "className") {
              const cls = getStringValue(node.value);
              if (!cls) return;

              if (utilityColorScales.size > 0) {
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
              }
              checkCssVarRefs(node, cls);
              return;
            }

            if (
              attrName === "style" &&
              node.value?.type === "JSXExpressionContainer" &&
              node.value.expression.type === "ObjectExpression"
            ) {
              for (const prop of node.value.expression.properties) {
                if (
                  prop.type === "Property" &&
                  prop.value.type === "Literal" &&
                  typeof prop.value.value === "string" &&
                  prop.value.value.includes("var(")
                ) {
                  checkCssVarRefs(prop, prop.value.value);
                }
              }
              return;
            }

            const strVal = getStringValue(node.value);
            if (strVal && strVal.includes("var(")) {
              checkCssVarRefs(node, strVal);
            }
          },
        };
      },
    },

    /**
     * 5. Require accessible name (aria-label / aria-labelledby) on icon-only buttons.
     *    Never accept native HTML `title` as an accessible name.
     */
    "icon-button-accessible-name": {
      meta: {
        type: "problem",
        docs: {
          description:
            "Icon-only interactive controls must provide an accessible name via aria-label or aria-labelledby (never native title).",
        },
        schema: [],
      },
      create(context) {
        return {
          JSXOpeningElement(node) {
            const name = getJsxName(node.name);
            if (!name || !ICON_BUTTON_COMPONENTS.has(name)) return;
            if (!hasAttribute(node, ["aria-label", "aria-labelledby"])) {
              context.report({
                node,
                message: `<${name}> must specify aria-label or aria-labelledby (never rely on native title) for keyboard, screen-reader, and voice-control accessibility.`,
              });
            }
          },
        };
      },
    },

    /**
     * 5b. Require <IconButton> primitive instead of raw <ActionIcon>.
     */
    "use-icon-button-primitive": {
      meta: {
        type: "problem",
        docs: {
          description:
            "Use the shared <IconButton> primitive instead of raw <ActionIcon> so label/aria-label/tooltip parity, allowlist rules, and WCAG 1.4.13 tooltips are enforced.",
        },
        schema: [],
      },
      create(context) {
        const filename = context.filename ?? context.getFilename?.() ?? "";
        if (filename.replace(/\\/g, "/").endsWith("src/components/icon-button.tsx")) {
          return {};
        }
        return {
          JSXOpeningElement(node) {
            const name = getJsxName(node.name);
            if (name === "ActionIcon") {
              context.report({
                node,
                message:
                  "Use <IconButton> from @/components/icon-button instead of raw <ActionIcon> so aria-label, tooltip text, icon allowlist, and WCAG 1.4.13 focus/Escape behavior are guaranteed.",
              });
            }
          },
        };
      },
    },

    /**
     * 5c. Ban native HTML `title` attributes on buttons and links.
     */
    "no-native-title-on-interactive": {
      meta: {
        type: "problem",
        docs: {
          description:
            "Do not use native HTML `title` attributes on buttons or links; use visible labels or <IconButton label=...>/accessible <Tooltip>.",
        },
        schema: [],
      },
      create(context) {
        return {
          JSXOpeningElement(node) {
            const name = getJsxName(node.name);
            if (!name || !INTERACTIVE_TITLE_BANNED.has(name)) return;
            if (hasAttribute(node, ["title"])) {
              context.report({
                node,
                message: `Avoid native \`title\` attribute on <${name}> — use a visible label or <IconButton label="..." /> / accessible <Tooltip> instead.`,
              });
            }
          },
        };
      },
    },

    /**
     * 5d. Ensure <Tooltip label> matches wrapped child aria-label verbatim,
     *     and prevent explicit hover-only / non-interactive overrides.
     */
    "tooltip-a11y-parity": {
      meta: {
        type: "problem",
        docs: {
          description:
            "Ensure <Tooltip> supports WCAG 2.2 SC 1.4.13 (focus + hover, interactive) and matches child aria-label verbatim when both are static strings.",
        },
        schema: [],
      },
      create(context) {
        return {
          JSXElement(node) {
            const opening = node.openingElement;
            if (getJsxName(opening.name) !== "Tooltip") return;

            // Reject explicit focus: false or interactive={false}
            const eventsAttr = opening.attributes.find(
              (a) =>
                a.type === "JSXAttribute" &&
                a.name.type === "JSXIdentifier" &&
                a.name.name === "events"
            );
            if (
              eventsAttr?.value?.type === "JSXExpressionContainer" &&
              eventsAttr.value.expression.type === "ObjectExpression"
            ) {
              const focusProp = eventsAttr.value.expression.properties.find(
                (p) =>
                  p.type === "Property" &&
                  p.key.type === "Identifier" &&
                  p.key.name === "focus"
              );
              if (
                focusProp &&
                focusProp.value.type === "Literal" &&
                focusProp.value.value === false
              ) {
                context.report({
                  node: focusProp,
                  message:
                    "<Tooltip> must trigger on focus as well as hover (WCAG 2.2 SC 1.4.13). Remove `focus: false`.",
                });
              }
            }

            const interactiveAttr = opening.attributes.find(
              (a) =>
                a.type === "JSXAttribute" &&
                a.name.type === "JSXIdentifier" &&
                a.name.name === "interactive"
            );
            if (
              interactiveAttr?.value?.type === "JSXExpressionContainer" &&
              interactiveAttr.value.expression.type === "Literal" &&
              interactiveAttr.value.expression.value === false
            ) {
              context.report({
                node: interactiveAttr,
                message:
                  "<Tooltip> must remain hoverable (WCAG 2.2 SC 1.4.13). Remove `interactive={false}`.",
              });
            }

            // Verify verbatim label parity with child aria-label when both are static strings
            const labelAttr = opening.attributes.find(
              (a) =>
                a.type === "JSXAttribute" &&
                a.name.type === "JSXIdentifier" &&
                a.name.name === "label"
            );
            const tooltipLabel = getStringValue(labelAttr?.value);
            if (!tooltipLabel) return;

            const childElement = node.children.find(
              (c) => c.type === "JSXElement"
            );
            if (!childElement) return;
            const ariaAttr = childElement.openingElement.attributes.find(
              (a) =>
                a.type === "JSXAttribute" &&
                a.name.type === "JSXIdentifier" &&
                a.name.name === "aria-label"
            );
            const ariaLabel = getStringValue(ariaAttr?.value);
            if (ariaLabel !== null && ariaLabel !== tooltipLabel) {
              context.report({
                node: opening,
                message: `<Tooltip label="${tooltipLabel}"> must match child aria-label="${ariaLabel}" verbatim for voice-control parity.`,
              });
            }
          },
        };
      },
    },

    /**
     * 5e. Ban single-item <Menu.Dropdown> — use a direct 1-click button instead.
     */
    "no-single-item-menu": {
      meta: {
        type: "suggestion",
        docs: {
          description:
            "Avoid putting a single static Menu.Item inside Menu.Dropdown; menus require 2+ actions.",
        },
        schema: [],
      },
      create(context) {
        return {
          JSXElement(node) {
            if (getJsxName(node.openingElement.name) !== "Menu.Dropdown") return;

            let staticItemCount = 0;
            let hasDynamicChildren = false;

            for (const child of node.children) {
              if (child.type === "JSXElement") {
                const name = getJsxName(child.openingElement.name);
                if (name === "Menu.Item") {
                  staticItemCount += 1;
                } else if (name === "Menu.Label" || name === "Menu.Divider") {
                  // Decorative / grouping elements don't count as actions
                } else {
                  hasDynamicChildren = true;
                }
              } else if (child.type === "JSXExpressionContainer") {
                if (child.expression.type !== "JSXEmptyExpression") {
                  hasDynamicChildren = true;
                }
              }
            }

            if (!hasDynamicChildren && staticItemCount === 1) {
              context.report({
                node: node.openingElement,
                message:
                  "Avoid a single-item <Menu.Dropdown> — menus require 2+ actions. Use a direct 1-click button instead.",
              });
            }
          },
        };
      },
    },

    /**
     * 6. Enforce typography hierarchy: use <Title order={1..6}> instead of raw <h1>–<h6> and keep inline fontSize on the type ramp.
     */
    "typography-hierarchy": {
      meta: {
        type: "suggestion",
        docs: {
          description:
            "Use Mantine <Title order={1..6}> instead of raw <h1>–<h6> and keep inline fontSize values on the theme typography scale.",
        },
        schema: [],
      },
      create(context) {
        return {
          JSXOpeningElement(node) {
            const name = getJsxName(node.name);
            if (name && RAW_HEADINGS.has(name)) {
              const order = name.slice(1);
              context.report({
                node,
                message: `Avoid raw <${name}> — use <Title order={${order}}> so headings inherit the theme typography hierarchy and line-height.`,
              });
            }
          },
          JSXAttribute(node) {
            if (
              node.name.type !== "JSXIdentifier" ||
              node.name.name !== "style" ||
              node.value?.type !== "JSXExpressionContainer" ||
              node.value.expression.type !== "ObjectExpression"
            ) {
              return;
            }
            for (const prop of node.value.expression.properties) {
              if (prop.type !== "Property") continue;
              const keyName =
                prop.key.type === "Identifier" ? prop.key.name : null;
              if (keyName !== "fontSize") continue;

              if (
                prop.value.type === "Literal" &&
                typeof prop.value.value === "number"
              ) {
                if (!ALLOWED_FONT_SIZES_PX.has(prop.value.value)) {
                  context.report({
                    node: prop,
                    message: `Off-scale style.fontSize={${prop.value.value}} — use a theme text size (xs/sm/md/lg/xl) or standard ramp step (12, 14, 16, 18, 20, 24px).`,
                  });
                }
              } else if (
                prop.value.type === "Literal" &&
                typeof prop.value.value === "string"
              ) {
                const pxMatch = prop.value.value.match(/^(\d+(?:\.\d+)?)px$/);
                if (pxMatch && !ALLOWED_FONT_SIZES_PX.has(Number(pxMatch[1]))) {
                  context.report({
                    node: prop,
                    message: `Off-scale style.fontSize="${prop.value.value}" — use a theme text size (xs/sm/md/lg/xl) or standard ramp step (12, 14, 16, 18, 20, 24px).`,
                  });
                }
              }
            }
          },
        };
      },
    },
    /**
     * 7. Preserve labeled button identity during async states; avoid loading overlays
     *    that obscure labels and icons.
     */
    "no-loading-spinner-button": {
      meta: {
        type: "problem",
        docs: {
          description:
            "Preserve labeled button identity during async states; avoid loading overlays that hide the label and icon.",
        },
        schema: [],
      },
      create(context) {
        return {
          JSXOpeningElement(node) {
            if (getJsxName(node.name) !== "Button") return;
            if (hasAttribute(node, ["loading"])) {
              context.report({
                node,
                message:
                  "Preserve button identity during async states — avoid `loading` overlays that hide the label/icon. Use `disabled` + `aria-busy` with a stable label, animate only an existing icon in place when semantically appropriate (e.g. refresh/sync), and surface multi-step progress or cancel actions in a live status/toast notification.",
              });
            }
          },
        };
      },
    },
    /**
     * 8. Prefer native Mantine <Chip> instead of <Button> styled as a toggle pill.
     */
    "prefer-chip-for-toggle-pills": {
      meta: {
        type: "problem",
        docs: {
          description:
            "Use the native <Chip> primitive for toggleable filter pills instead of styling <Button> with aria-pressed and pill sizing/radius.",
        },
        schema: [],
      },
      create(context) {
        return {
          JSXOpeningElement(node) {
            if (getJsxName(node.name) !== "Button") return;
            if (!hasAttribute(node, ["aria-pressed"])) return;

            const radiusAttr = node.attributes.find(
              (a) =>
                a.type === "JSXAttribute" &&
                a.name.type === "JSXIdentifier" &&
                a.name.name === "radius"
            );
            const sizeAttr = node.attributes.find(
              (a) =>
                a.type === "JSXAttribute" &&
                a.name.type === "JSXIdentifier" &&
                a.name.name === "size"
            );

            const radiusVal = getStringValue(radiusAttr?.value);
            const sizeVal = getStringValue(sizeAttr?.value);
            const isPillRadius = radiusVal === "xl" || radiusVal === "full";
            const isCompact =
              typeof sizeVal === "string" && sizeVal.startsWith("compact-");

            if (isPillRadius || isCompact) {
              context.report({
                node,
                message:
                  "Use native Mantine <Chip> for toggleable filter pills instead of <Button> with `aria-pressed` and pill sizing/radius. Default to the matching library primitive (or inform the user before diverging).",
              });
            }
          },
        };
      },
    },
    /**
     * 9. Keep <Alert> banners full-width instead of side-by-side inside a horizontal <Group>.
     */
    "no-alert-in-group": {
      meta: {
        type: "problem",
        docs: {
          description:
            "Render <Alert> banners as full-width stacked blocks rather than partial-width siblings inside a horizontal <Group>.",
        },
        schema: [],
      },
      create(context) {
        function isInsideGroup(node) {
          let cur = node.parent;
          while (cur) {
            if (cur.type === "JSXElement") {
              const parentName = getJsxName(cur.openingElement.name);
              if (parentName === "Group") return true;
              if (
                parentName &&
                parentName !== "React.Fragment" &&
                parentName !== "Fragment"
              ) {
                return false;
              }
            }
            cur = cur.parent;
          }
          return false;
        }

        return {
          JSXOpeningElement(node) {
            if (getJsxName(node.name) !== "Alert") return;
            if (isInsideGroup(node.parent)) {
              context.report({
                node,
                message:
                  "Do not place <Alert> inside a horizontal <Group> — it shrinks to fit content and misaligns against sibling rows. Render <Alert> directly inside a <Stack> or block container so it spans full width with uniform padding and alignment.",
              });
            }
          },
        };
      },
    },
    /**
     * 10. Prevent status/notification action buttons from silently inheriting primaryColor.
     */
    "explicit-notification-action-color": {
      meta: {
        type: "problem",
        docs: {
          description:
            "Require an explicit color/bg (or neutral variant='default') on tinted <Button> actions inside notifications so they do not silently inherit theme primaryColor (e.g., red inside a warning toast).",
        },
        schema: [],
      },
      create(context) {
        function isInsideNotificationContext(node) {
          let cur = node.parent;
          while (cur) {
            if (
              cur.type === "CallExpression" &&
              cur.callee?.type === "MemberExpression" &&
              cur.callee.object?.type === "Identifier" &&
              cur.callee.object.name === "notifications"
            ) {
              return true;
            }
            if (
              cur.type === "FunctionDeclaration" &&
              cur.id?.name &&
              /toast|notification/i.test(cur.id.name)
            ) {
              return true;
            }
            if (cur.type === "JSXElement") {
              const name = getJsxName(cur.openingElement.name);
              if (name === "Notification" || name === "Alert") return true;
            }
            cur = cur.parent;
          }
          return false;
        }

        return {
          JSXOpeningElement(node) {
            if (getJsxName(node.name) !== "Button") return;
            if (!isInsideNotificationContext(node)) return;

            const variantAttr = node.attributes.find(
              (a) =>
                a.type === "JSXAttribute" &&
                a.name.type === "JSXIdentifier" &&
                a.name.name === "variant"
            );
            const variantVal = getStringValue(variantAttr?.value);
            if (variantVal !== "light" && variantVal !== "subtle") return;

            const hasExplicitColor = hasAttribute(node, ["color", "bg"]);
            if (!hasExplicitColor) {
              context.report({
                node,
                message:
                  'Status/notification <Button variant="' +
                  variantVal +
                  '"> must specify an explicit `color`/`bg` (or use `variant="default"` / neutral high-contrast fill) so it does not silently inherit theme primaryColor inside a different-colored status surface.',
              });
            }
          },
        };
      },
    },
  },
};

export default uiHarmonyPlugin;
