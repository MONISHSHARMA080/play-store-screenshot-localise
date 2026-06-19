import Konva from 'konva';
import { canvasToBlob, writeImageToLocaleDir } from './fsSave';
import { loadGoogleFont } from './fontLoader';
import type { RenderJob, SourceImage } from './types';

function loadImageElement(url: string): Promise<HTMLImageElement> {
	return new Promise((resolve, reject) => {
		const img = new window.Image();
		img.onload = () => resolve(img);
		img.onerror = reject;
		img.src = url;
	});
}

/**
 * Renders one job at the source image's full natural resolution using a headless
 * (off-DOM) Konva stage, mirroring exactly what the on-screen editor draws, then
 * returns a PNG blob. The stage is destroyed after rendering.
 */
export async function renderJobToBlob(job: RenderJob, image: SourceImage): Promise<Blob> {
	await loadGoogleFont(job.style.fontFamily);
	const img = await loadImageElement(image.url);

	const refScale = image.width / 1000;

	// Konva needs a container in the DOM to size correctly; use an offscreen one.
	const container = document.createElement('div');
	container.style.position = 'fixed';
	container.style.left = '-99999px';
	container.style.top = '0';
	document.body.appendChild(container);

	const stage = new Konva.Stage({
		container,
		width: image.width,
		height: image.height
	});
	const layer = new Konva.Layer();
	stage.add(layer);

	const konvaImage = new Konva.Image({
		image: img,
		x: 0,
		y: 0,
		width: image.width,
		height: image.height,
		listening: false
	});
	layer.add(konvaImage);

	if (job.caption) {
		const widthPx = job.style.widthPct * image.width;
		const text = new Konva.Text({
			text: job.caption,
			x: job.style.xPct * image.width,
			y: job.style.yPct * image.height,
			width: widthPx,
			offsetX: widthPx / 2,
			fontSize: job.style.fontSize * refScale,
			fontFamily: job.style.fontFamily,
			fontStyle: job.style.fontStyle,
			fill: job.style.color,
			align: job.style.align,
			rotation: job.style.rotation,
			lineHeight: job.style.lineHeight,
			wrap: 'word',
			stroke: job.style.strokeWidth > 0 ? job.style.strokeColor : undefined,
			strokeWidth: job.style.strokeWidth * refScale,
			fillAfterStrokeEnabled: true,
			padding: job.style.backgroundColor ? job.style.backgroundPaddingPx * refScale : 0
		});
		layer.add(text);
	}

	layer.draw();

	const canvas = stage.toCanvas({ pixelRatio: 1 });
	const blob = await canvasToBlob(canvas, 'image/png');

	stage.destroy();
	container.remove();

	return blob;
}

export interface ExportProgress {
	done: number;
	total: number;
	currentLabel: string;
}

/** Renders and writes every job to `<root>/<locale>/<imageName>.png`. */
export async function exportAllJobs(
	root: FileSystemDirectoryHandle,
	jobs: RenderJob[],
	imagesById: Map<string, SourceImage>,
	onProgress?: (p: ExportProgress) => void
): Promise<void> {
	let done = 0;
	for (const job of jobs) {
		const image = imagesById.get(job.imageId);
		if (!image) continue;
		onProgress?.({ done, total: jobs.length, currentLabel: `${job.locale}/${image.name}.png` });
		const blob = await renderJobToBlob(job, image);
		await writeImageToLocaleDir(root, job.locale, `${image.name}.png`, blob);
		done++;
		onProgress?.({ done, total: jobs.length, currentLabel: `${job.locale}/${image.name}.png` });
	}
}
