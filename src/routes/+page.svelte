<script lang="ts">
	import CaptionEditor from '$lib/components/CaptionEditor.svelte';
	import StyleControls from '$lib/components/StyleControls.svelte';
	import { DEFAULT_STYLE, type CaptionsJson, type RenderJob, type SourceImage } from '$lib/types';
	import { isFsAccessSupported, pickOutputDirectory } from '$lib/fsSave';
	import { exportAllJobs, type ExportProgress } from '$lib/exportRender';

	let images: SourceImage[] = $state([]);
	let jsonText = $state('');
	let jsonError = $state('');
	let captions: CaptionsJson | null = $state(null);

	let jobs: RenderJob[] = $state([]);
	let currentJobIndex = $state(0);

	let exporting = $state(false);
	let exportProgress: ExportProgress | null = $state(null);
	let exportError = $state('');
	let exportDone = $state(false);

	const fsSupported = isFsAccessSupported();

	function stripExt(filename: string): string {
		const idx = filename.lastIndexOf('.');
		return idx > 0 ? filename.slice(0, idx) : filename;
	}

	async function onFilesSelected(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const files = Array.from(input.files ?? []);
		const loaded: SourceImage[] = [];
		for (const file of files) {
			const url = URL.createObjectURL(file);
			const dims = await getImageDimensions(url);
			loaded.push({
				id: crypto.randomUUID(),
				file,
				url,
				name: stripExt(file.name),
				width: dims.width,
				height: dims.height
			});
		}
		images = loaded;
		rebuildJobsIfReady();
	}

	function getImageDimensions(url: string): Promise<{ width: number; height: number }> {
		return new Promise((resolve, reject) => {
			const img = new Image();
			img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
			img.onerror = reject;
			img.src = url;
		});
	}

	function parseJson() {
		jsonError = '';
		if (!jsonText.trim()) {
			captions = null;
			return;
		}
		try {
			const parsed = JSON.parse(jsonText);
			if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
				throw new Error('Top level must be an object: { "locale": ["caption1", "caption2", ...] }');
			}
			for (const [locale, arr] of Object.entries(parsed)) {
				if (!Array.isArray(arr) || !arr.every((x) => typeof x === 'string')) {
					throw new Error(`Locale "${locale}" must map to an array of strings`);
				}
			}
			captions = parsed as CaptionsJson;
			rebuildJobsIfReady();
		} catch (err) {
			jsonError = err instanceof Error ? err.message : 'Invalid JSON';
			captions = null;
		}
	}

	function rebuildJobsIfReady() {
		if (!captions || images.length === 0) {
			jobs = [];
			return;
		}
		const newJobs: RenderJob[] = [];
		const mismatches: string[] = [];
		for (const [locale, list] of Object.entries(captions)) {
			if (list.length !== images.length) {
				mismatches.push(`"${locale}" has ${list.length} caption(s), but you uploaded ${images.length} image(s)`);
			}
			images.forEach((img, i) => {
				newJobs.push({
					id: `${img.id}__${locale}`,
					imageId: img.id,
					imageIndex: i,
					locale,
					caption: list[i] ?? '',
					style: { ...DEFAULT_STYLE }
				});
			});
		}
		if (mismatches.length > 0) {
			jsonError = 'Count mismatch: ' + mismatches.join('; ');
		}
		jobs = newJobs;
		currentJobIndex = 0;
		exportDone = false;
	}

	let currentJob = $derived(jobs[currentJobIndex] as RenderJob | undefined);
	let currentImage = $derived(
		currentJob ? images.find((img) => img.id === currentJob.imageId) : undefined
	);
	let imagesById = $derived(new Map(images.map((img) => [img.id, img])));

	function updateCurrentStyle(style: import('$lib/types').TextStyle) {
		if (!currentJob) return;
		jobs = jobs.map((j) => (j.id === currentJob!.id ? { ...j, style } : j));
	}

	function applyStyleToAllInLocale() {
		if (!currentJob) return;
		const { locale, style } = currentJob;
		jobs = jobs.map((j) => (j.locale === locale ? { ...j, style: { ...style } } : j));
	}

	function applyStyleToAll() {
		if (!currentJob) return;
		const { style } = currentJob;
		jobs = jobs.map((j) => ({ ...j, style: { ...style } }));
	}

	function goPrev() {
		if (currentJobIndex > 0) currentJobIndex--;
	}
	function goNext() {
		if (currentJobIndex < jobs.length - 1) currentJobIndex++;
	}

	async function handleExport() {
		if (jobs.length === 0) return;
		exportError = '';
		exportDone = false;
		try {
			const root = await pickOutputDirectory();
			exporting = true;
			await exportAllJobs(root, jobs, imagesById, (p) => (exportProgress = p));
			exportDone = true;
		} catch (err) {
			if (err instanceof DOMException && err.name === 'AbortError') {
				// user cancelled the directory picker, no-op
			} else {
				exportError = err instanceof Error ? err.message : 'Export failed';
			}
		} finally {
			exporting = false;
			exportProgress = null;
		}
	}

	const exampleJson = `{
  "hi": ["कैप्शन एक", "कैप्शन दो"],
  "de": ["Untertitel eins", "Untertitel zwei"],
  "ja": ["キャプション 1", "キャプション 2"],
  "fr": ["Légende un", "Légende deux"]
}`;
</script>

<svelte:head>
	<title>Screenshot Localizer</title>
</svelte:head>

<main>
	<h1>Screenshot Caption Localizer</h1>
	<p class="subtitle">
		Upload your base screenshots, paste translated captions as JSON, position each caption, then
		export — one PNG per image per locale, organized into folders.
	</p>

	{#if !fsSupported}
		<div class="banner warn">
			Your browser doesn't support saving directly to a folder (File System Access API). Please
			use Chrome or Edge to export.
		</div>
	{/if}

	<section class="setup">
		<div class="setup-col">
			<h2>1. Upload screenshots</h2>
			<input type="file" accept="image/*" multiple onchange={onFilesSelected} />
			{#if images.length > 0}
				<p class="meta">{images.length} image(s) loaded, in this order:</p>
				<ol class="image-list">
					{#each images as img (img.id)}
						<li>{img.name} ({img.width}×{img.height})</li>
					{/each}
				</ol>
			{/if}
		</div>

		<div class="setup-col">
			<h2>2. Paste translated captions JSON</h2>
			<p class="meta">
				Format: <code>{'{ "locale": ["caption for image 1", "caption for image 2", ...] }'}</code>
				&mdash; caption order must match the image upload order above.
			</p>
			<textarea
				bind:value={jsonText}
				oninput={parseJson}
				placeholder={exampleJson}
				rows="8"
			></textarea>
			{#if jsonError}
				<p class="error">{jsonError}</p>
			{/if}
		</div>
	</section>

	{#if jobs.length > 0 && currentJob && currentImage}
		<section class="editor-section">
			<h2>3. Position & style each caption</h2>
			<div class="job-nav">
				<button onclick={goPrev} disabled={currentJobIndex === 0}>&larr; Prev</button>
				<span class="job-label">
					{currentJobIndex + 1} / {jobs.length} &mdash;
					<strong>{currentImage.name}</strong> &middot; locale: <strong>{currentJob.locale}</strong>
				</span>
				<button onclick={goNext} disabled={currentJobIndex === jobs.length - 1}>Next &rarr;</button>
			</div>

			<div class="job-body">
				<div class="preview-col">
					<CaptionEditor
						imageUrl={currentImage.url}
						naturalWidth={currentImage.width}
						naturalHeight={currentImage.height}
						caption={currentJob.caption}
						style={currentJob.style}
						onStyleChange={updateCurrentStyle}
					/>
					<label class="caption-edit">
						Caption text (editable here too)
						<textarea
							rows="2"
							value={currentJob.caption}
							oninput={(e) => {
								const val = e.currentTarget.value;
								jobs = jobs.map((j) => (j.id === currentJob!.id ? { ...j, caption: val } : j));
							}}
						></textarea>
					</label>
				</div>
				<div class="controls-col">
					<StyleControls
						style={currentJob.style}
						onChange={updateCurrentStyle}
						onApplyToAllInLocale={applyStyleToAllInLocale}
						onApplyToAll={applyStyleToAll}
					/>
				</div>
			</div>
		</section>

		<section class="export-section">
			<h2>4. Export</h2>
			<p class="meta">
				This will write <strong>{jobs.length}</strong> images into subfolders named after each locale
				({[...new Set(jobs.map((j) => j.locale))].join(', ')}) inside a folder you choose.
			</p>
			<button class="primary" onclick={handleExport} disabled={exporting || !fsSupported}>
				{exporting ? 'Exporting…' : 'Choose folder & export all'}
			</button>
			{#if exportProgress}
				<p class="meta">
					{exportProgress.done} / {exportProgress.total} &mdash; {exportProgress.currentLabel}
				</p>
			{/if}
			{#if exportDone}
				<p class="success">Done! All images saved.</p>
			{/if}
			{#if exportError}
				<p class="error">{exportError}</p>
			{/if}
		</section>
	{/if}
</main>

<style>
	main {
		max-width: 1100px;
		margin: 0 auto;
		padding: 2rem 1.25rem 4rem;
		font-family: system-ui, sans-serif;
		color: #1a1a1a;
	}
	h1 {
		font-size: 1.6rem;
		margin-bottom: 0.25rem;
	}
	.subtitle {
		color: #555;
		margin-top: 0;
		max-width: 65ch;
	}
	.banner.warn {
		background: #fff4e5;
		border: 1px solid #f0c36d;
		padding: 0.75rem 1rem;
		border-radius: 6px;
		margin-bottom: 1.5rem;
	}
	.setup {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 2rem;
		margin-bottom: 2rem;
	}
	@media (max-width: 800px) {
		.setup {
			grid-template-columns: 1fr;
		}
	}
	h2 {
		font-size: 1.05rem;
		margin-bottom: 0.5rem;
	}
	.meta {
		font-size: 0.82rem;
		color: #666;
	}
	.image-list {
		font-size: 0.82rem;
		color: #444;
		padding-left: 1.2rem;
	}
	textarea {
		width: 100%;
		font-family: ui-monospace, monospace;
		font-size: 0.8rem;
		padding: 0.5rem;
		border: 1px solid #ccc;
		border-radius: 6px;
		box-sizing: border-box;
	}
	.error {
		color: #c0392b;
		font-size: 0.82rem;
	}
	.success {
		color: #1e8449;
		font-size: 0.9rem;
		font-weight: 600;
	}
	.editor-section {
		border-top: 1px solid #eee;
		padding-top: 1.5rem;
		margin-bottom: 2rem;
	}
	.job-nav {
		display: flex;
		align-items: center;
		gap: 1rem;
		margin-bottom: 1rem;
	}
	.job-nav button {
		padding: 0.4rem 0.8rem;
		border-radius: 6px;
		border: 1px solid #ccc;
		background: white;
		cursor: pointer;
	}
	.job-nav button:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.job-label {
		font-size: 0.9rem;
		color: #333;
	}
	.job-body {
		display: grid;
		grid-template-columns: 1fr 280px;
		gap: 2rem;
		align-items: start;
	}
	@media (max-width: 800px) {
		.job-body {
			grid-template-columns: 1fr;
		}
	}
	.preview-col {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}
	.caption-edit {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		font-size: 0.82rem;
		color: #444;
	}
	.export-section {
		border-top: 1px solid #eee;
		padding-top: 1.5rem;
	}
	button.primary {
		background: #2d6cdf;
		color: white;
		border: none;
		padding: 0.65rem 1.2rem;
		border-radius: 6px;
		font-size: 0.95rem;
		cursor: pointer;
	}
	button.primary:disabled {
		opacity: 0.5;
		cursor: default;
	}
</style>
