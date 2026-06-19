export interface SourceImage {
	id: string;
	file: File;
	url: string;
	name: string; // base filename without extension, used for output naming
	width: number;
	height: number;
}

// captions[locale][imageIndex] = caption text for that image in that locale
export type CaptionsJson = Record<string, string[]>;

/**
 * All position/size values are fractions (0-1) of the image's natural width/height,
 * so the same style looks consistent across differently-sized source images and the
 * Konva stage can be scaled freely between preview and full-resolution export.
 */
export interface TextStyle {
	fontSize: number; // px, relative to a 1000px-wide reference image
	color: string;
	fontFamily: string;
	fontStyle: 'normal' | 'italic' | 'bold' | 'italic bold'; // Konva's fontStyle format
	align: 'left' | 'center' | 'right';
	xPct: number; // 0-1, center of text box
	yPct: number; // 0-1, center of text box
	widthPct: number; // 0-1, wrapping width relative to image width
	rotation: number; // degrees
	strokeColor: string;
	strokeWidth: number; // px, relative to the 1000px reference
	backgroundColor: string; // '' for none
	backgroundPaddingPx: number; // px, relative to the 1000px reference
	lineHeight: number; // multiplier
}

export const DEFAULT_STYLE: TextStyle = {
	fontSize: 64,
	color: '#ffffff',
	fontFamily: 'Inter',
	fontStyle: 'bold',
	align: 'center',
	xPct: 0.5,
	yPct: 0.12,
	widthPct: 0.85,
	rotation: 0,
	strokeColor: '#000000',
	strokeWidth: 0,
	backgroundColor: '',
	backgroundPaddingPx: 16,
	lineHeight: 1.2
};

/** A curated, broadly-licensed set of Google Fonts covering distinct styles. Loaded on demand. */
export const FONT_OPTIONS = [
	'Inter',
	'Roboto',
	'Open Sans',
	'Montserrat',
	'Poppins',
	'Lato',
	'Nunito',
	'Playfair Display',
	'Merriweather',
	'Oswald',
	'Bebas Neue',
	'Anton',
	'Raleway',
	'Source Sans 3',
	'Work Sans',
	'DM Sans',
	'Noto Sans',
	'Noto Sans JP',
	'Noto Sans KR',
	'Noto Sans SC',
	'Noto Sans Devanagari',
	'Noto Sans Arabic'
] as const;

// One editable "job" = one image x one locale combination
export interface RenderJob {
	id: string; // `${imageId}__${locale}`
	imageId: string;
	imageIndex: number;
	locale: string;
	caption: string;
	style: TextStyle;
}
