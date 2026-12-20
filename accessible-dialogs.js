const FOCUSABLE = 'a[href], area[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), iframe, object, embed, [contenteditable="true"], audio[controls], video[controls], summary, [tabindex]:not([tabindex="-1"])';

function isVisible(element, documentRef) {
  if (!element || element.hidden || element.disabled || element.matches?.(':disabled') ||
      element.closest?.('[hidden], [inert], [aria-hidden="true"]')) return false;
  const view = documentRef.defaultView;
  const style = view?.getComputedStyle?.(element);
  if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
  return typeof element.getClientRects !== 'function' || element.getClientRects().length > 0;
}

function focusElement(element) {
  if (!element?.focus) return false;
  try { element.focus({ preventScroll: true }); }
  catch { element.focus(); }
  return true;
}

export class AccessibleDialogFocus {
  constructor(documentRef = globalThis.document) {
    this.document = documentRef;
    this.activeDialog = null;
    this.returnFocus = null;
    this.dialogReturnFocus = new WeakMap();
    this.inertedElements = new Map();
    this.observer = null;
    this.installed = false;
    this.onKeyDown = event => this.handleKeyDown(event);
    this.onFocusIn = event => this.handleFocusIn(event);
    this.sync = () => this.syncActiveDialog();
  }

  install() {
    if (this.installed || !this.document?.querySelectorAll) return false;
    this.installed = true;
    this.document.addEventListener('keydown', this.onKeyDown, true);
    this.document.addEventListener('focusin', this.onFocusIn, true);
    const Observer = this.document.defaultView?.MutationObserver || globalThis.MutationObserver;
    if (Observer && this.document.body) {
      this.observer = new Observer(this.sync);
      this.observer.observe(this.document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'style', 'aria-hidden'] });
    }
    this.syncActiveDialog();
    return true;
  }

  getVisibleDialogs() {
    return [...this.document.querySelectorAll('[role="dialog"][aria-modal="true"]')].filter(element => isVisible(element, this.document));
  }

  getFocusable(dialog = this.activeDialog) {
    if (!dialog?.querySelectorAll) return [];
    return [...dialog.querySelectorAll(FOCUSABLE)].filter(element =>
      isVisible(element, this.document) && (!Number.isFinite(element.tabIndex) || element.tabIndex >= 0));
  }

  focusInitial(dialog) {
    const preferred = dialog.querySelector('[data-dialog-initial-focus], [autofocus]');
    const preferredTabIndex = Number.isFinite(preferred?.tabIndex) ? preferred.tabIndex : 0;
    const target = preferred && typeof preferred.focus === 'function' && preferredTabIndex >= 0 &&
      isVisible(preferred, this.document) ? preferred : this.getFocusable(dialog)[0] || dialog;
    focusElement(target);
  }

  syncModalIsolation(dialog) {
    this.restoreModalIsolation();
    if (!dialog) return;
    let current = dialog;
    while (current && current !== this.document.body) {
      const parent = current.parentElement;
      if (!parent) break;
      for (const sibling of Array.from(parent.children || [])) {
        if (sibling === current || sibling.contains?.(dialog)) continue;
        if (!this.inertedElements.has(sibling)) this.inertedElements.set(sibling, {
          inert: Boolean(sibling.inert),
          inertAttribute: sibling.hasAttribute?.('inert') ? sibling.getAttribute('inert') : null,
          ariaHidden: sibling.hasAttribute?.('aria-hidden') ? sibling.getAttribute('aria-hidden') : null,
        });
        sibling.inert = true;
        sibling.setAttribute?.('inert', '');
        sibling.setAttribute?.('aria-hidden', 'true');
      }
      current = parent;
    }
  }

  restoreModalIsolation() {
    for (const [element, previous] of this.inertedElements) {
      element.inert = previous.inert;
      if (previous.inertAttribute === null) element.removeAttribute?.('inert');
      else element.setAttribute?.('inert', previous.inertAttribute);
      if (previous.ariaHidden === null) element.removeAttribute?.('aria-hidden');
      else element.setAttribute?.('aria-hidden', previous.ariaHidden);
    }
    this.inertedElements.clear();
  }

  syncActiveDialog() {
    if (!this.installed) return;
    const visible = this.getVisibleDialogs();
    const next = visible[visible.length - 1] || null;
    if (next === this.activeDialog) return;
    const previous = this.activeDialog;
    if (!previous && next) this.returnFocus = this.document.activeElement;
    if (previous && next && previous !== next) {
      const returnTarget = this.dialogReturnFocus.get(previous);
      this.activeDialog = next;
      this.syncModalIsolation(next);
      if (returnTarget?.isConnected && next.contains(returnTarget) && isVisible(returnTarget, this.document)) {
        this.dialogReturnFocus.delete(previous);
        focusElement(returnTarget);
      } else {
        this.dialogReturnFocus.set(next, this.document.activeElement);
        this.focusInitial(next);
      }
      return;
    }
    this.activeDialog = next;
    this.syncModalIsolation(next);
    if (next) this.focusInitial(next);
    else {
      const target = this.returnFocus;
      this.returnFocus = null;
      if (target?.isConnected && isVisible(target, this.document)) focusElement(target);
    }
  }

  handleFocusIn(event) {
    const dialog = this.activeDialog;
    if (!dialog || !isVisible(dialog, this.document) ||
        (dialog.contains(event.target) && isVisible(event.target, this.document))) return;
    const target = this.getFocusable(dialog)[0] || dialog;
    focusElement(target);
  }

  handleKeyDown(event) {
    const dialog = this.activeDialog;
    if (!dialog || !isVisible(dialog, this.document)) return;
    if (event.key === 'Escape') {
      const escape = dialog.querySelector('[data-dialog-escape]');
      if (escape && !escape.disabled) {
        event.preventDefault();
        event.stopImmediatePropagation?.();
        escape.click();
      } else {
        event.preventDefault();
        event.stopImmediatePropagation?.();
      }
      return;
    }
    if (event.key !== 'Tab') return;
    const items = this.getFocusable(dialog);
    if (!items.length) {
      event.preventDefault();
      focusElement(dialog);
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && (this.document.activeElement === first || !dialog.contains(this.document.activeElement))) {
      event.preventDefault();
      focusElement(last);
    } else if (!event.shiftKey && (this.document.activeElement === last || !dialog.contains(this.document.activeElement))) {
      event.preventDefault();
      focusElement(first);
    }
  }

  dispose() {
    if (!this.installed) return;
    this.document.removeEventListener('keydown', this.onKeyDown, true);
    this.document.removeEventListener('focusin', this.onFocusIn, true);
    this.observer?.disconnect();
    this.observer = null;
    this.restoreModalIsolation();
    this.activeDialog = null;
    this.returnFocus = null;
    this.dialogReturnFocus = new WeakMap();
    this.installed = false;
  }
}

let installedManager = null;
export function installAccessibleDialogFocus(documentRef = globalThis.document) {
  if (installedManager?.document === documentRef) return installedManager;
  installedManager?.dispose();
  installedManager = new AccessibleDialogFocus(documentRef);
  installedManager.install();
  return installedManager;
}
