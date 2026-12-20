import { addIcon } from 'obsidian';
import './RefindIcon.css';

/** Prefixed with the plugin id so it cannot clash with another plugin's icon. */
export const REFIND_ICON_ID = 'refind';

/**
 * An R whose bowl is a lens and whose leg is the handle.
 *
 * `addIcon` wraps this in `<svg viewBox="0 0 100 100">`, so it carries no `<svg>` tag.
 * It sets no stroke width: RefindIcon.css scales the theme's `--icon-stroke`, so the
 * icon weighs the same as the Lucide icons next to it.
 */
const REFIND_ICON_SVG = `<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
  <line x1="24" y1="12" x2="24" y2="88"/>
  <circle cx="46" cy="32" r="20"/>
  <line x1="57.5" y1="48.4" x2="84" y2="86"/>
</g>`;

export function registerRefindIcon(): void {
  addIcon(REFIND_ICON_ID, REFIND_ICON_SVG);
}
