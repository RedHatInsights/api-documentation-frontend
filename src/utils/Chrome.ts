/**
 * Helpers for embedding the shared developers.redhat.com chrome (the universal
 * nav header and the unified footer) into this statically exported app.
 *
 * Drupal serves both as plain markup fragments, and two properties of those
 * fragments drive everything in this module:
 *
 * 1. They carry no executable JavaScript, so the custom element definitions
 *    they depend on have to be loaded by us. Those elements moved from the
 *    legacy `pfe-*` bundles to Red Hat Design System `rh-*` bundles, which is
 *    why the RHDS version below is pinned and must be kept in step with
 *    developers.redhat.com.
 * 2. The header ships its shadow DOM as declarative shadow DOM
 *    (`<template shadowrootmode="open">`). Declarative shadow DOM is only
 *    materialised by the HTML parser, so assigning a fragment through
 *    `innerHTML` leaves every template inert: no shadow roots attach, the
 *    styles inside them never apply, and the nav collapses into a flat column
 *    of unstyled light DOM. See `setChromeHtml` below.
 */

/** Drupal path serving the Red Hat Design System element bundles. */
const RHDS_ELEMENTS_BASE = '/modules/contrib/red_hat_shared_libs/dist/rhds-elements/4.2.1';

/**
 * Custom element bundles used by the header and footer fragments.
 *
 * Each bundle also registers its own sub-elements — `rh-navigation-primary`
 * registers `rh-navigation-primary-item` and `rh-navigation-primary-item-menu`,
 * `rh-footer` registers `rh-footer-universal`, `rh-footer-links` and friends —
 * so this stays at one entry per element that appears directly in a fragment.
 */
export const CHROME_ELEMENT_MODULES: readonly string[] = [
  'rh-navigation-primary',
  'rh-icon',
  'rh-cta',
  'rh-button',
  'rh-tile',
  'rh-avatar',
  'rh-footer',
].map((name) => `${RHDS_ELEMENTS_BASE}/${name}/${name}.js`);

/**
 * Light DOM styles for the nav. On developers.redhat.com these arrive inside
 * the aggregated Drupal theme stylesheet, which this app does not load, so we
 * pull the standalone copy instead. The footer fragment links its own light
 * DOM stylesheets inline, so it needs no equivalent here.
 */
export const CHROME_NAV_LIGHTDOM_STYLESHEET = `${RHDS_ELEMENTS_BASE}/rh-navigation-primary/rh-navigation-primary-lightdom.css`;

/** Drives the logged-in/logged-out state of the nav's account menu. */
export const CHROME_ACCOUNT_DROPDOWN_SCRIPT = '/modules/contrib/red_hat_universal_navigation/js/account-dropdown.js';

/** Endpoints serving the chrome fragments. */
export const CHROME_HEADER_PATH = '/api/chrome/rh-universal-nav-header';
export const CHROME_FOOTER_PATH = '/api/chrome/rh-unified-footer';

/**
 * Server-side include placeholders. nginx (`ssi on`) substitutes these at
 * serve time by proxying through the `/remote` location. They are the initial
 * content of the chrome containers; the client-side fetch replaces them once
 * it resolves.
 */
export const CHROME_HEADER_SSI_INCLUDE = `<!--#include virtual="/remote${CHROME_HEADER_PATH}" -->`;
export const CHROME_FOOTER_SSI_INCLUDE = `<!--#include virtual="/remote${CHROME_FOOTER_PATH}" -->`;

type HostWithSetHTMLUnsafe = HTMLElement & { setHTMLUnsafe?: (html: string) => void };

/**
 * Replace `host`'s content with a chrome fragment, materialising any
 * declarative shadow roots it contains.
 *
 * `setHTMLUnsafe` does this natively. Older browsers fall back to `innerHTML`
 * plus a manual walk, which is what the HTML parser would have done.
 */
export function setChromeHtml(host: HTMLElement, html: string): void {
  const target = host as HostWithSetHTMLUnsafe;

  if (typeof target.setHTMLUnsafe === 'function') {
    target.setHTMLUnsafe(html);
    return;
  }

  host.innerHTML = html;
  attachDeclarativeShadowRoots(host);
}

/**
 * Turn `<template shadowrootmode>` elements into real shadow roots, depth
 * first. Nested templates only become reachable once their parent's content is
 * in the tree, hence the recursion after each attach.
 */
function attachDeclarativeShadowRoots(root: ParentNode): void {
  root.querySelectorAll<HTMLTemplateElement>('template[shadowrootmode]').forEach((template) => {
    const shadowHost = template.parentElement;
    template.remove();

    // A host can only take one shadow root; the parser ignores later templates.
    if (!shadowHost || shadowHost.shadowRoot) {
      return;
    }

    const shadowRoot = shadowHost.attachShadow({
      mode: template.getAttribute('shadowrootmode') === 'closed' ? 'closed' : 'open',
      delegatesFocus: template.hasAttribute('shadowrootdelegatesfocus'),
    });
    shadowRoot.append(template.content);
    attachDeclarativeShadowRoots(shadowRoot);
  });
}

/**
 * Scope the nav's site search to the API catalog.
 *
 * The nav renders a plain `<form action="/search">` in light DOM; adding
 * `documentKind` makes developers.redhat.com return API catalog results rather
 * than searching the whole property.
 */
export function scopeNavSearchToApiCatalog(root: ParentNode): void {
  root.querySelectorAll<HTMLFormElement>('form[action$="/search"]').forEach((form) => {
    if (form.querySelector('input[name="documentKind"]')) {
      return;
    }

    const documentKind = document.createElement('input');
    documentKind.type = 'hidden';
    documentKind.name = 'documentKind';
    documentKind.value = 'api_catalog';
    form.append(documentKind);
  });
}
