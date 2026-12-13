/**
 * The tabs on a 1999 project window (INFO and ARCH), in both modes. The chosen tab is written
 * on the window as `data-tab`, and the styles show its panel, so the page starts right before
 * this runs; without JavaScript there are no tabs and both panels simply show.
 */

/** Which tab a key moves to, or undefined for keys that are not the tab list's. */
export function nextTab(key: string, current: number, count: number): number | undefined {
  switch (key) {
    case 'ArrowRight':
      return (current + 1) % count;
    case 'ArrowLeft':
      return (current - 1 + count) % count;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return undefined;
  }
}

export function mountTabs(root: HTMLElement): () => void {
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')];

  const select = (tab: HTMLButtonElement) => {
    root.dataset.tab = tab.dataset.tabId;
    for (const other of tabs) {
      other.setAttribute('aria-selected', String(other === tab));
      other.tabIndex = other === tab ? 0 : -1;
    }
  };

  const onClick = (e: MouseEvent) => {
    const tab = (e.target as Element | null)?.closest<HTMLButtonElement>('[role="tab"]');
    if (tab) select(tab);
  };
  // Home and End would otherwise page the whole descent, so the keys handled here stop here.
  const onKeydown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    const current = tabs.indexOf(e.target as HTMLButtonElement);
    const tab = current < 0 ? undefined : tabs[nextTab(e.key, current, tabs.length) ?? -1];
    if (!tab) return;
    e.preventDefault();
    select(tab);
    tab.focus({ preventScroll: true });
  };

  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onKeydown);
  return () => {
    root.removeEventListener('click', onClick);
    root.removeEventListener('keydown', onKeydown);
  };
}
