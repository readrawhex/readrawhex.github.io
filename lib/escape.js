/** Escaping for text placed into HTML or XML. */

/** Characters that mean something in markup, and their escaped forms. */
const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/**
 * Escapes text so it is safe inside HTML/XML content or a quoted attribute.
 * @param {string} text
 */
export function escapeHtml(text) {
	return String(text).replace(/[&<>"']/g, (char) => ESCAPES[char]);
}
