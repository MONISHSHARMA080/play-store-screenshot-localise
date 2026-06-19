<script lang="ts">
	import { FONT_OPTIONS, type TextStyle } from '$lib/types';
	import { loadGoogleFont } from '$lib/fontLoader';

	interface Props {
		style: TextStyle;
		onChange: (style: TextStyle) => void;
		onApplyToAllInLocale?: () => void;
		onApplyToAll?: () => void;
	}

	let { style, onChange, onApplyToAllInLocale, onApplyToAll }: Props = $props();

	function update<K extends keyof TextStyle>(key: K, value: TextStyle[K]) {
		onChange({ ...style, [key]: value });
	}

	let fontQuery = $state('');
	let filteredFonts = $derived(
		fontQuery.trim()
			? FONT_OPTIONS.filter((f) => f.toLowerCase().includes(fontQuery.trim().toLowerCase()))
			: FONT_OPTIONS
	);

	function selectFont(family: string) {
		loadGoogleFont(family);
		update('fontFamily', family);
	}

	let isBold = $derived(style.fontStyle.includes('bold'));
	let isItalic = $derived(style.fontStyle.includes('italic'));

	function toggleBold() {
		const next = isItalic ? (isBold ? 'italic' : 'italic bold') : isBold ? 'normal' : 'bold';
		update('fontStyle', next as TextStyle['fontStyle']);
	}
	function toggleItalic() {
		const next = isBold ? (isItalic ? 'bold' : 'italic bold') : isItalic ? 'normal' : 'italic';
		update('fontStyle', next as TextStyle['fontStyle']);
	}
</script>

<div class="controls">
	<label>
		Font family
		<input type="text" class="font-search" placeholder="Search fonts…" bind:value={fontQuery} />
	</label>
	<div class="font-list">
		{#each filteredFonts as family (family)}
			<button
				type="button"
				class="font-option"
				class:active={style.fontFamily === family}
				style={`font-family: '${family}', sans-serif;`}
				onmouseenter={() => loadGoogleFont(family)}
				onclick={() => selectFont(family)}
			>
				{family}
			</button>
		{/each}
		{#if filteredFonts.length === 0}
			<p class="no-match">No fonts match "{fontQuery}"</p>
		{/if}
	</div>

	<div class="row">
		<button type="button" class="toggle" class:active={isBold} onclick={toggleBold}>Bold</button>
		<button type="button" class="toggle" class:active={isItalic} onclick={toggleItalic}>Italic</button>
	</div>

	<label>
		Font size: {style.fontSize}px
		<input
			type="range"
			min="16"
			max="160"
			value={style.fontSize}
			oninput={(e) => update('fontSize', Number(e.currentTarget.value))}
		/>
	</label>

	<label>
		Text box width: {Math.round(style.widthPct * 100)}%
		<input
			type="range"
			min="20"
			max="100"
			value={style.widthPct * 100}
			oninput={(e) => update('widthPct', Number(e.currentTarget.value) / 100)}
		/>
	</label>

	<label>
		Line height: {style.lineHeight.toFixed(2)}
		<input
			type="range"
			min="0.9"
			max="2"
			step="0.05"
			value={style.lineHeight}
			oninput={(e) => update('lineHeight', Number(e.currentTarget.value))}
		/>
	</label>

	<label>
		Rotation: {style.rotation}&deg;
		<input
			type="range"
			min="-45"
			max="45"
			value={style.rotation}
			oninput={(e) => update('rotation', Number(e.currentTarget.value))}
		/>
	</label>

	<div class="row">
		<label class="inline">
			Color
			<input type="color" value={style.color} oninput={(e) => update('color', e.currentTarget.value)} />
		</label>
		<label class="inline">
			Align
			<select value={style.align} onchange={(e) => update('align', e.currentTarget.value as TextStyle['align'])}>
				<option value="left">Left</option>
				<option value="center">Center</option>
				<option value="right">Right</option>
			</select>
		</label>
	</div>

	<div class="row">
		<label class="inline">
			Outline
			<input
				type="color"
				value={style.strokeColor}
				oninput={(e) => update('strokeColor', e.currentTarget.value)}
			/>
		</label>
		<label class="inline">
			Width: {style.strokeWidth}px
			<input
				type="range"
				min="0"
				max="10"
				value={style.strokeWidth}
				oninput={(e) => update('strokeWidth', Number(e.currentTarget.value))}
			/>
		</label>
	</div>

	<label class="inline">
		Background
		<input
			type="checkbox"
			checked={!!style.backgroundColor}
			onchange={(e) => update('backgroundColor', e.currentTarget.checked ? '#000000' : '')}
		/>
		{#if style.backgroundColor}
			<input
				type="color"
				value={style.backgroundColor}
				oninput={(e) => update('backgroundColor', e.currentTarget.value)}
			/>
		{/if}
	</label>

	<div class="position-grid">
		<span class="label">Position presets:</span>
		<div class="grid">
			{#each [0.12, 0.5, 0.88] as yPct (yPct)}
				{#each [0.2, 0.5, 0.8] as xPct (xPct)}
					<button
						type="button"
						class="dot"
						onclick={() => onChange({ ...style, xPct, yPct })}
						aria-label={`Set position ${xPct},${yPct}`}
					></button>
				{/each}
			{/each}
		</div>
	</div>

	{#if onApplyToAllInLocale || onApplyToAll}
		<div class="apply-buttons">
			{#if onApplyToAllInLocale}
				<button type="button" onclick={onApplyToAllInLocale}>Apply style to all images in this locale</button>
			{/if}
			{#if onApplyToAll}
				<button type="button" onclick={onApplyToAll}>Apply style to everything</button>
			{/if}
		</div>
	{/if}
</div>

<style>
	.controls {
		display: flex;
		flex-direction: column;
		gap: 0.85rem;
		font-size: 0.85rem;
	}
	label {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		color: #333;
	}
	label.inline {
		flex-direction: row;
		align-items: center;
		gap: 0.4rem;
	}
	.row {
		display: flex;
		gap: 1rem;
	}
	.row label {
		flex: 1;
	}
	input[type='range'] {
		width: 100%;
	}
	input[type='text'].font-search {
		padding: 0.35rem 0.5rem;
		border: 1px solid #ccc;
		border-radius: 4px;
		font-size: 0.85rem;
	}
	select,
	input[type='color'] {
		padding: 0.2rem;
	}
	.font-list {
		max-height: 150px;
		overflow-y: auto;
		border: 1px solid #eee;
		border-radius: 6px;
		display: flex;
		flex-direction: column;
	}
	.font-option {
		text-align: left;
		padding: 0.4rem 0.6rem;
		border: none;
		background: white;
		cursor: pointer;
		font-size: 0.95rem;
		border-bottom: 1px solid #f3f3f3;
	}
	.font-option:last-child {
		border-bottom: none;
	}
	.font-option:hover {
		background: #f5f5f5;
	}
	.font-option.active {
		background: #e8f0fe;
		font-weight: 600;
	}
	.no-match {
		padding: 0.5rem;
		color: #888;
		font-size: 0.8rem;
		margin: 0;
	}
	.toggle {
		flex: 1;
		padding: 0.4rem;
		border: 1px solid #ccc;
		border-radius: 4px;
		background: white;
		cursor: pointer;
	}
	.toggle.active {
		background: #2d6cdf;
		color: white;
		border-color: #2d6cdf;
	}
	.position-grid .label {
		display: block;
		margin-bottom: 0.3rem;
		color: #333;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.4rem;
		width: 90px;
	}
	.dot {
		width: 24px;
		height: 24px;
		border-radius: 50%;
		border: 1px solid #999;
		background: #f3f3f3;
		cursor: pointer;
	}
	.dot:hover {
		background: #ddd;
	}
	.apply-buttons {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
		margin-top: 0.5rem;
		padding-top: 0.75rem;
		border-top: 1px solid #eee;
	}
	.apply-buttons button {
		font-size: 0.78rem;
		padding: 0.4rem 0.6rem;
		border: 1px solid #ccc;
		border-radius: 4px;
		background: white;
		cursor: pointer;
	}
	.apply-buttons button:hover {
		background: #f5f5f5;
	}
</style>
