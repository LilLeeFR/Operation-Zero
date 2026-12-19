const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function isVisible(element, documentRef) {
  if (!element || element.hidden) return false;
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
    this.observer = null;
    this.installed = false;
    this.onKeyDown = event => this.handleKeyDown(event);
    this.sync = () => this.syncActiveDialog();
  }

  install() {
    if (this.installed || !this.document?.querySelectorAll) return false;
    this.installed = true;
    this.document.addEventListener('keydown', this.onKeyDown, true);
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
    return [...dialog.querySelectorAll(FOCUSABLE)].filter(element => !element.disabled && isVisible(element, this.document));
  }

  focusInitial(dialog) {
    const target = dialog.querySelector('[data-dialog-initial-focus], [autofocus]') || this.getFocusable(dialog)[0] || dialog;
    focusElement(target);
  }

  syncActiveDialog() {
    if (!this.installed) return;
    const visible = this.getVisibleDialogs();
    const next = visible[visible.length - 1] || null;
    if (next === this.activeDialog) return;
    if (!this.activeDialog && next) this.returnFocus = this.document.activeElement;
    this.activeDialog = next;
    if (next) this.focusInitial(next);
    else {
      const target = this.returnFocus;
      this.returnFocus = null;
      if (target?.isConnected && isVisible(target, this.document)) focusElement(target);
    }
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
    this.observer?.disconnect();
    this.observer = null;
    this.activeDialog = null;
    this.returnFocus = null;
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
