const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const XLINK_NAMESPACE = 'http://www.w3.org/1999/xlink';

/** SVG elements permitted inside an inline app icon. */
const ALLOWED_ELEMENTS = new Set([
  'circle',
  'clippath',
  'defs',
  'desc',
  'ellipse',
  'feblend',
  'fecolormatrix',
  'fecomposite',
  'fedropshadow',
  'feflood',
  'fegaussianblur',
  'femerge',
  'femergenode',
  'feoffset',
  'filter',
  'g',
  'line',
  'lineargradient',
  'marker',
  'mask',
  'path',
  'pattern',
  'polygon',
  'polyline',
  'radialgradient',
  'rect',
  'stop',
  'svg',
  'symbol',
  'text',
  'textpath',
  'title',
  'tspan',
  'use',
]);

/** Geometry, presentation and accessibility attributes; every `on*` handler is absent. */
const ALLOWED_ATTRIBUTES = new Set([
  'aria-hidden',
  'aria-label',
  'baseline-shift',
  'class',
  'clip-path',
  'clip-rule',
  'color',
  'cx',
  'cy',
  'd',
  'display',
  'dominant-baseline',
  'dx',
  'dy',
  'fill',
  'fill-opacity',
  'fill-rule',
  'filter',
  'filterunits',
  'flood-color',
  'flood-opacity',
  'focusable',
  'font-family',
  'font-size',
  'font-style',
  'font-weight',
  'fx',
  'fy',
  'gradienttransform',
  'gradientunits',
  'height',
  'href',
  'id',
  'in',
  'in2',
  'letter-spacing',
  'marker-end',
  'marker-mid',
  'marker-start',
  'markerheight',
  'markerwidth',
  'mask',
  'maskunits',
  'mode',
  'offset',
  'opacity',
  'orient',
  'overflow',
  'pathlength',
  'patterncontentunits',
  'patternunits',
  'points',
  'preserveaspectratio',
  'primitiveunits',
  'r',
  'refx',
  'refy',
  'result',
  'role',
  'rx',
  'ry',
  'shape-rendering',
  'spreadmethod',
  'stddeviation',
  'stop-color',
  'stop-opacity',
  'stroke',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'stroke-opacity',
  'stroke-width',
  'style',
  'text-anchor',
  'transform',
  'type',
  'values',
  'vector-effect',
  'viewbox',
  'visibility',
  'width',
  'x',
  'x1',
  'x2',
  'xlink:href',
  'xmlns',
  'xmlns:xlink',
  'y',
  'y1',
  'y2',
]);

const URL_ATTRIBUTES = new Set(['href', 'xlink:href']);

/** Presentation attributes that may reference a same-document paint server via `url(#id)`. */
const URL_FUNCTION_ATTRIBUTES = new Set([
  'clip-path',
  'fill',
  'filter',
  'marker-end',
  'marker-mid',
  'marker-start',
  'mask',
  'stroke',
]);

/** Narrow set of inline CSS properties that cannot load external resources or run script. */
const ALLOWED_STYLE_PROPERTIES = new Set([
  'clip-path',
  'clip-rule',
  'color',
  'display',
  'fill',
  'fill-opacity',
  'fill-rule',
  'filter',
  'flood-color',
  'flood-opacity',
  'marker-end',
  'marker-mid',
  'marker-start',
  'mask',
  'opacity',
  'shape-rendering',
  'stop-color',
  'stop-opacity',
  'stroke',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'stroke-opacity',
  'stroke-width',
  'vector-effect',
  'visibility',
]);

const LOCAL_FRAGMENT = /^#([A-Za-z_][\w:.-]*)$/;
const SAFE_ID_PREFIX = /^[A-Za-z][\w-]*$/;

const LOCAL_URL_FUNCTION_GLOBAL =
  /(url\(\s*(['"]?))#([A-Za-z_][\w:.-]*)(\2\s*\))/gi;

const HEX_COLOR = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i;
const LOCAL_URL_FUNCTION = /^url\(\s*(['"]?)(#[A-Za-z_][\w:.-]*)\1\s*\)$/i;
const URL_FUNCTION_PREFIX = /^url\(/i;

const COLOR_FUNCTION =
  /^(?:rgba?|hsla?)\(\s*\d+(?:\.\d+)?%?(?:\s*[,/\s]\s*\d+(?:\.\d+)?%?){2,3}\s*\)$/i;

const LENGTH_OR_NUMBER =
  /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:px|pt|em|rem|%|deg|s|ms)?$/i;

const IDENTIFIER = /^[a-zA-Z][\w-]*$/;
const UNSAFE_CSS_LEXICON = /[\\@;<>]|\/\*|\*\//;

const hasControlChars = (value: string): boolean => {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);

    if (code < 32 || code === 127) return true;
  }

  return false;
};

const isSafeCssToken = (token: string): boolean => {
  if (/['"]/.test(token)) return LOCAL_URL_FUNCTION.test(token);
  if (URL_FUNCTION_PREFIX.test(token)) return LOCAL_URL_FUNCTION.test(token);
  if (token.startsWith('#')) return HEX_COLOR.test(token);
  if (/^(?:rgba?|hsla?)\(/i.test(token)) return COLOR_FUNCTION.test(token);

  return LENGTH_OR_NUMBER.test(token) || IDENTIFIER.test(token);
};

/** Fail-closed grammar for SVG presentation values: identifiers, numbers, colors and one local `url(#id)`. */
const isSafeCssValue = (value: string): boolean => {
  if (!value || hasControlChars(value) || UNSAFE_CSS_LEXICON.test(value)) {
    return false;
  }

  if (COLOR_FUNCTION.test(value.trim())) return true;

  const tokens = value.trim().split(/\s+/);

  const urlCount = tokens.filter((token) =>
    LOCAL_URL_FUNCTION.test(token)
  ).length;

  return urlCount <= 1 && tokens.every(isSafeCssToken);
};

const sanitizeStyle = (value: string): string | null => {
  const declarations: string[] = [];

  for (const declaration of value.split(';')) {
    const separator = declaration.indexOf(':');

    if (separator === -1) continue;

    const property = declaration.slice(0, separator).trim().toLowerCase();
    const propertyValue = declaration.slice(separator + 1).trim();

    if (
      ALLOWED_STYLE_PROPERTIES.has(property) &&
      isSafeCssValue(propertyValue)
    ) {
      declarations.push(`${property}: ${propertyValue}`);
    }
  }

  return declarations.length ? `${declarations.join('; ')};` : null;
};

const sanitizeAttributes = (element: Element): void => {
  for (const { name, value } of Array.from(element.attributes)) {
    const attribute = name.toLowerCase();
    let nextValue: string | null = value;

    if (!ALLOWED_ATTRIBUTES.has(attribute)) {
      nextValue = null;
    } else if (URL_ATTRIBUTES.has(attribute)) {
      nextValue = LOCAL_FRAGMENT.test(value.trim()) ? value.trim() : null;
    } else if (URL_FUNCTION_ATTRIBUTES.has(attribute)) {
      nextValue = isSafeCssValue(value) ? value : null;
    } else if (attribute === 'style') {
      nextValue = sanitizeStyle(value);
    } else if (attribute === 'xmlns' && value !== SVG_NAMESPACE) {
      nextValue = null;
    } else if (attribute === 'xmlns:xlink' && value !== XLINK_NAMESPACE) {
      nextValue = null;
    }

    if (nextValue === null) {
      element.removeAttribute(name);
    } else if (nextValue !== value) {
      element.setAttribute(name, nextValue);
    }
  }
};

const sanitizeChildren = (node: Node): void => {
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === Node.ELEMENT_NODE) {
      const element = child as Element;

      if (
        element.namespaceURI === SVG_NAMESPACE &&
        ALLOWED_ELEMENTS.has(element.localName.toLowerCase())
      ) {
        sanitizeAttributes(element);
        sanitizeChildren(element);
      } else {
        element.remove();
      }
    } else if (child.nodeType !== Node.TEXT_NODE) {
      // Comments, CDATA and processing instructions can mutate markup on reparse.
      child.parentNode?.removeChild(child);
    }
  }
};

const rewriteLocalUrlFunctions = (value: string, prefix: string): string =>
  value.replace(
    LOCAL_URL_FUNCTION_GLOBAL,
    (_match, head: string, _quote: string, id: string, tail: string) =>
      `${head}#${prefix}${id}${tail}`
  );

/**
 * Namespaces every ID and same-document reference in a sanitized SVG so multiple
 * inline icons can coexist in one document without sharing gradient/filter IDs.
 */
const scopeSvgIds = (root: Element, prefix: string): void => {
  const elements = [root, ...Array.from(root.querySelectorAll<Element>('*'))];

  for (const element of elements) {
    const id = element.getAttribute('id');

    if (id) element.setAttribute('id', `${prefix}${id}`);
  }

  for (const element of elements) {
    for (const { name, value } of Array.from(element.attributes)) {
      const attribute = name.toLowerCase();

      if (URL_ATTRIBUTES.has(attribute)) {
        const match = LOCAL_FRAGMENT.exec(value.trim());

        if (match?.[1]) {
          element.setAttribute(name, `#${prefix}${match[1]}`);
        }
      } else if (
        URL_FUNCTION_ATTRIBUTES.has(attribute) ||
        attribute === 'style'
      ) {
        const nextValue = rewriteLocalUrlFunctions(value, prefix);

        if (nextValue !== value) element.setAttribute(name, nextValue);
      }
    }
  }
};

const parseOnce = (
  markup: string,
  doc: Document,
  idPrefix?: string
): string | null => {
  const template = doc.createElement('template');

  template.innerHTML = markup;

  const { content } = template;

  const roots = Array.from(content.childNodes).filter(
    (node) => node.nodeType === Node.ELEMENT_NODE
  );

  const root = roots[0] as Element | undefined;

  if (
    roots.length !== 1 ||
    !root ||
    root.namespaceURI !== SVG_NAMESPACE ||
    root.localName !== 'svg' ||
    Array.from(content.childNodes).some(
      (node) =>
        node.nodeType === Node.TEXT_NODE && Boolean(node.textContent?.trim())
    )
  ) {
    return null;
  }

  sanitizeAttributes(root);
  sanitizeChildren(root);

  if (!root.querySelector('*')) return null;

  if (idPrefix) scopeSvgIds(root, idPrefix);

  return template.innerHTML;
};

/**
 * Parses an inline SVG icon inertly, strips everything outside strict SVG element,
 * attribute and local-reference allow-lists, and verifies the serialized markup
 * survives a second pass unchanged. Fails closed when no DOM is available.
 */
export const sanitizeAppSwitcherSvg = (
  icon: string | null | undefined,
  document: Document | undefined,
  idPrefix?: string
): string | null => {
  if (!icon || !document) return null;
  if (idPrefix !== undefined && !SAFE_ID_PREFIX.test(idPrefix)) return null;

  const sanitized = parseOnce(icon, document, idPrefix);

  if (!sanitized) return null;

  return parseOnce(sanitized, document) === sanitized ? sanitized : null;
};

/**
 * Keeps relative, fragment and HTTP(S) URLs while rejecting ASCII control characters,
 * active schemes and `data:`. A fragment is meaningful only for a navigation link.
 */
export const safeAppSwitcherUrl = (
  url: string | undefined,
  kind: 'link' | 'image'
): string | undefined => {
  if (!url) return undefined;

  // Browsers strip or normalize ASCII C0 controls and DEL when parsing URLs.
  for (let index = 0; index < url.length; index += 1) {
    const code = url.charCodeAt(index);

    if (code <= 0x1f || code === 0x7f) return undefined;
  }

  const value = url.trim();

  if (!value) return undefined;

  if (kind === 'image' && value.startsWith('#')) return undefined;

  if (/^[a-z][a-z\d+.-]*:/i.test(value) && !/^https?:/i.test(value)) {
    return undefined;
  }

  return value;
};
