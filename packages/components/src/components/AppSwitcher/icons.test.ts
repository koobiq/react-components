import { describe, expect, it } from 'vitest';

import { safeAppSwitcherUrl, sanitizeAppSwitcherSvg } from './icons';

describe('sanitizeAppSwitcherSvg', () => {
  it('should return null for empty input or when document is unavailable', () => {
    expect(sanitizeAppSwitcherSvg('', document)).toBeNull();
    expect(sanitizeAppSwitcherSvg(null, document)).toBeNull();
    expect(sanitizeAppSwitcherSvg(undefined, document)).toBeNull();

    expect(
      sanitizeAppSwitcherSvg('<svg><path d="M0 0" /></svg>', undefined)
    ).toBeNull();
  });

  it('should keep SVG geometry, presentation attributes and local gradient references', () => {
    const icon =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24">' +
      '<defs><linearGradient id="grad"><stop offset="0" stop-color="#fff" /></linearGradient></defs>' +
      '<path d="M0 0h24v24H0z" fill="url(#grad)" fill-rule="evenodd" />' +
      '<use href="#grad" />' +
      '</svg>';

    const sanitized = sanitizeAppSwitcherSvg(icon, document);

    expect(sanitized).toContain('viewBox="0 0 24 24"');
    expect(sanitized).toContain('d="M0 0h24v24H0z"');
    expect(sanitized).toContain('<linearGradient');
    expect(sanitized).toContain('fill="url(#grad)"');
    expect(sanitized).toContain('href="#grad"');
    expect(sanitizeAppSwitcherSvg(sanitized, document)).toBe(sanitized);
  });

  it('should strip disallowed elements, non-SVG namespaces, comments and event handlers', () => {
    const sanitized = sanitizeAppSwitcherSvg(
      '<svg onload="alert(1)"><script>alert(1)</script><style>@import url(//evil)</style>' +
        '<foreignObject><body>hi</body></foreignObject><!-- comment -->' +
        '<path d="M0 0" onclick="alert(1)" /></svg>',
      document
    );

    expect(sanitized).toContain('<path');
    expect(sanitized).not.toContain('onload');
    expect(sanitized).not.toContain('onclick');
    expect(sanitized).not.toContain('script');
    expect(sanitized).not.toContain('style');
    expect(sanitized).not.toContain('foreignObject');
    expect(sanitized).not.toContain('<!--');

    expect(
      sanitizeAppSwitcherSvg('<title>HTML title</title>', document)
    ).toBeNull();

    expect(
      sanitizeAppSwitcherSvg('<img src="x" onerror="alert(1)" />', document)
    ).toBeNull();

    expect(
      sanitizeAppSwitcherSvg('<svg><script>alert(1)</script></svg>', document)
    ).toBeNull();
  });

  it('should strip external URL references while keeping local fragments', () => {
    const sanitized = sanitizeAppSwitcherSvg(
      '<svg><use href="https://evil.example/x.svg#icon" />' +
        '<use xlink:href="javascript:alert(1)" />' +
        '<path d="M0 0" fill="url(https://evil.example/g)" /></svg>',
      document
    );

    expect(sanitized).not.toContain('href');
    expect(sanitized).not.toContain('https://evil.example');
  });

  it('should keep only a narrow safe set of inline presentation styles', () => {
    const sanitized = sanitizeAppSwitcherSvg(
      '<svg><path d="M0 0" style="fill:red;opacity:0.5;background:url(//evil);position:fixed" /></svg>',
      document
    );

    expect(sanitized).toContain('fill: red');
    expect(sanitized).toContain('opacity: 0.5');
    expect(sanitized).not.toContain('background');
    expect(sanitized).not.toContain('position');
  });

  it('should accept strict local paint references with fallbacks and reject unsupported CSS syntax', () => {
    const allowed = sanitizeAppSwitcherSvg(
      '<svg><path d="M0 0" fill="url(#grad) #ff0000" stroke="none" style="fill: rgba(0, 0, 0, 0.5); stroke-width: 1.5px" /></svg>',
      document
    );

    expect(allowed).toContain('fill="url(#grad) #ff0000"');
    expect(allowed).toContain('stroke="none"');
    expect(allowed).toContain('fill: rgba(0, 0, 0, 0.5)');
    expect(allowed).toContain('stroke-width: 1.5px');

    const rejected = sanitizeAppSwitcherSvg(
      '<svg><path d="M0 0" fill="url(#a) url(#b)" style="fill: var(--token); stroke: image-set(\'a\' 1x); opacity: calc(1 / 2)" /></svg>',
      document
    );

    expect(rejected).not.toContain('fill=');
    expect(rejected).not.toContain('style=');
  });

  it('should distinguish hex colors from fragment IDs and allow quotes only around local paint references', () => {
    const allowed = sanitizeAppSwitcherSvg(
      `<svg><path d="M0 0" fill="#123456" stroke="#abc" color="#12345678" />` +
        `<path d="M1 1" fill='url("#grad")' style='fill: url("#grad") #ff0000' />` +
        `<path d="M2 2" fill="url('#grad2')" /></svg>`,
      document
    );

    expect(allowed).toContain('fill="#123456"');
    expect(allowed).toContain('stroke="#abc"');
    expect(allowed).toContain('color="#12345678"');
    if (!allowed) throw new Error('Expected sanitized SVG');

    const parsed = new DOMParser().parseFromString(allowed, 'image/svg+xml');
    const paths = parsed.querySelectorAll('path');

    expect(paths[1]?.getAttribute('fill')).toBe('url("#grad")');
    expect(paths[1]?.getAttribute('style')).toBe('fill: url("#grad") #ff0000;');
    expect(paths[2]?.getAttribute('fill')).toBe("url('#grad2')");

    const rejected = sanitizeAppSwitcherSvg(
      `<svg><path d="M0 0" fill="#12345" stroke="#abcd123" />` +
        `<path d="M1 1" fill="url(https://example.com/g.svg#grad)" />` +
        `<path d="M2 2" style="fill: 'red'; stroke: url(#a) 'x'" /></svg>`,
      document
    );

    expect(rejected).not.toContain('fill=');
    expect(rejected).not.toContain('stroke=');
    expect(rejected).not.toContain('style=');
  });

  it('should count mixed-case local paint URLs with one criterion and allow at most one', () => {
    const allowed = sanitizeAppSwitcherSvg(
      `<svg><path d="M0 0" fill="URL(#grad)" />` +
        `<path d="M1 1" style='fill: Url("#grad") #ff0000' />` +
        `<path d="M2 2" fill="uRl('#grad2')" /></svg>`,
      document
    );

    expect(allowed).not.toBeNull();
    if (!allowed) throw new Error('Expected sanitized SVG');

    const parsed = new DOMParser().parseFromString(allowed, 'image/svg+xml');
    const paths = parsed.querySelectorAll('path');

    expect(paths[0]?.getAttribute('fill')).toBe('URL(#grad)');
    expect(paths[1]?.getAttribute('style')).toBe('fill: Url("#grad") #ff0000;');
    expect(paths[2]?.getAttribute('fill')).toBe("uRl('#grad2')");

    const rejected = sanitizeAppSwitcherSvg(
      `<svg><path d="M0 0" fill="URL(#a) url(#b)" />` +
        `<path d="M1 1" style="fill: url(#a) URL(#b)" />` +
        `<path d="M2 2" fill="URL(#a) URL(#b) #ff0000" /></svg>`,
      document
    );

    expect(rejected).not.toContain('fill=');
    expect(rejected).not.toContain('style=');
  });

  it('should allow colons only inside a complete local paint reference', () => {
    const sanitized = sanitizeAppSwitcherSvg(
      '<svg><defs><linearGradient id="brand:paint"><stop offset="0" stop-color="#fff" /></linearGradient></defs>' +
        '<path d="M0 0" fill="url(#brand:paint)" />' +
        '<path d="M1 1" style="fill: url(#brand:paint)" />' +
        '<path d="M2 2" fill="brand:red" />' +
        '<path d="M3 3" style="stroke: brand:red" />' +
        '<path d="M4 4" fill="url(https://example.com/a:b)" />' +
        '<path d="M5 5" fill="url(#a:b) url(#c:d)" /></svg>',
      document
    );

    expect(sanitized).not.toBeNull();
    if (!sanitized) throw new Error('Expected sanitized SVG');

    const parsed = new DOMParser().parseFromString(sanitized, 'image/svg+xml');
    const paths = parsed.querySelectorAll('path');

    expect(paths[0]?.getAttribute('fill')).toBe('url(#brand:paint)');
    expect(paths[1]?.getAttribute('style')).toBe('fill: url(#brand:paint);');
    expect(paths[2]?.hasAttribute('fill')).toBe(false);
    expect(paths[3]?.hasAttribute('style')).toBe(false);
    expect(paths[4]?.hasAttribute('fill')).toBe(false);
    expect(paths[5]?.hasAttribute('fill')).toBe(false);
  });

  it('should scope ids and same-document references when an id prefix is provided', () => {
    const icon =
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 24 24">' +
      '<defs><linearGradient id="grad"><stop offset="0" stop-color="#fff" /></linearGradient>' +
      '<clipPath id="clip"><rect width="24" height="24" /></clipPath></defs>' +
      '<path d="M0 0" fill="url(#grad)" clip-path="url(#clip)" style="stroke: url(\'#grad\') #fff" />' +
      '<use href="#grad" /><use xlink:href="#clip" /></svg>';

    const sanitized = sanitizeAppSwitcherSvg(icon, document, 'icon-a-');

    expect(sanitized).not.toBeNull();
    if (!sanitized) throw new Error('Expected sanitized SVG');

    expect(sanitized).toContain('id="icon-a-grad"');
    expect(sanitized).toContain('id="icon-a-clip"');
    expect(sanitized).toContain('fill="url(#icon-a-grad)"');
    expect(sanitized).toContain('clip-path="url(#icon-a-clip)"');
    expect(sanitized).toContain("stroke: url('#icon-a-grad') #fff;");
    expect(sanitized).toContain('href="#icon-a-grad"');
    expect(sanitized).toContain('xlink:href="#icon-a-clip"');
    expect(sanitizeAppSwitcherSvg(sanitized, document)).toBe(sanitized);

    expect(sanitizeAppSwitcherSvg(icon, document, '1invalid')).toBeNull();
  });
});

describe('safeAppSwitcherUrl', () => {
  it('should allow relative, fragment and HTTP(S) URLs', () => {
    const urls = [
      '/app/1',
      './app',
      '../app',
      'https://example.com/app',
      'http://example.com',
    ];

    for (const url of urls) {
      expect(safeAppSwitcherUrl(url, 'link')).toBe(url);
      expect(safeAppSwitcherUrl(url, 'image')).toBe(url);
    }

    expect(safeAppSwitcherUrl('#current', 'link')).toBe('#current');
    expect(safeAppSwitcherUrl('#current', 'image')).toBeUndefined();
  });

  it('should reject active, obfuscated and data schemes', () => {
    const urls = [
      'javascript:alert(1)',
      'java\tscript:alert(1)',
      ' data:image/png;base64,AAAA',
      'vbscript:msgbox(1)',
      '',
      '   ',
      undefined,
    ];

    for (const url of urls) {
      expect(safeAppSwitcherUrl(url, 'link')).toBeUndefined();
      expect(safeAppSwitcherUrl(url, 'image')).toBeUndefined();
    }
  });

  it('should reject leading, trailing and embedded ASCII control characters', () => {
    const controls = ['\u0000', '\u0001', '\u001f', '\u007f', '\t', '\n', '\r'];
    const bases = ['/app/1', 'https://example.com/app'];

    for (const control of controls) {
      for (const base of bases) {
        for (const candidate of [
          `${control}${base}`,
          `${base}${control}`,
          `${base.slice(0, 2)}${control}${base.slice(2)}`,
        ]) {
          expect(safeAppSwitcherUrl(candidate, 'link')).toBeUndefined();
          expect(safeAppSwitcherUrl(candidate, 'image')).toBeUndefined();
        }
      }

      expect(safeAppSwitcherUrl(control, 'link')).toBeUndefined();
    }
  });
});
