const loadedFonts = new Set<string>();
const loadingPromises = new Map<string, Promise<void>>();

/**
 * Injects a Google Fonts <link> for the given family (if not already present) and
 * waits for the font to actually be ready via the CSS Font Loading API. Konva/canvas
 * text will render with the fallback font until this resolves, so callers should
 * await it before drawing if precise output matters (e.g. before export).
 */
export function loadGoogleFont(family: string): Promise<void> {
	if (loadedFonts.has(family)) return Promise.resolve();
	if (loadingPromises.has(family)) return loadingPromises.get(family)!;

	const promise = (async () => {
		const linkId = `gfont-${family.replace(/\s+/g, '-')}`;
		if (!document.getElementById(linkId)) {
			const link = document.createElement('link');
			link.id = linkId;
			link.rel = 'stylesheet';
			const familyParam = family.replace(/\s+/g, '+');
			link.href = `https://fonts.googleapis.com/css2?family=${familyParam}:wght@400;700&display=swap`;
			document.head.appendChild(link);
		}

		// Force-load both weights we actually use so canvas doesn't fall back silently.
		try {
			await Promise.all([
				document.fonts.load(`400 16px "${family}"`),
				document.fonts.load(`700 16px "${family}"`),
				document.fonts.load(`italic 700 16px "${family}"`)
			]);
		} catch {
			// Some fonts may not have all variants; that's fine, browser will fall back.
		}
		loadedFonts.add(family);
	})();

	loadingPromises.set(family, promise);
	return promise;
}

export function isFontLoaded(family: string): boolean {
	return loadedFonts.has(family);
}
