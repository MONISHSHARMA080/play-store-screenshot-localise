// Minimal ambient types for the File System Access API (not yet in lib.dom.d.ts everywhere)
declare global {
	interface Window {
		showDirectoryPicker: (options?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
	}
}

export function isFsAccessSupported(): boolean {
	return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

export async function pickOutputDirectory(): Promise<FileSystemDirectoryHandle> {
	return await window.showDirectoryPicker({ mode: 'readwrite' });
}

async function getOrCreateSubdir(
	root: FileSystemDirectoryHandle,
	name: string
): Promise<FileSystemDirectoryHandle> {
	return await root.getDirectoryHandle(name, { create: true });
}

/** Writes a blob as `<locale>/<filename>` under the chosen root directory. */
export async function writeImageToLocaleDir(
	root: FileSystemDirectoryHandle,
	locale: string,
	filename: string,
	blob: Blob
): Promise<void> {
	const localeDir = await getOrCreateSubdir(root, sanitizeSegment(locale));
	const fileHandle = await localeDir.getFileHandle(filename, { create: true });
	const writable = await fileHandle.createWritable();
	await writable.write(blob);
	await writable.close();
}

function sanitizeSegment(segment: string): string {
	return segment.replace(/[\\/:*?"<>|]/g, '_').trim() || 'untitled';
}

export function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/png'): Promise<Blob> {
	return new Promise((resolve, reject) => {
		canvas.toBlob((blob) => {
			if (blob) resolve(blob);
			else reject(new Error('Failed to encode canvas to blob'));
		}, type);
	});
}
