<script lang="ts">
	import Stage from 'svelte-konva/Stage.svelte';
	import Layer from 'svelte-konva/Layer.svelte';
	import KImage from 'svelte-konva/Image.svelte';
	import KText from 'svelte-konva/Text.svelte';
	import Transformer from 'svelte-konva/Transformer.svelte';
	import { loadGoogleFont } from '$lib/fontLoader';
	import type { TextStyle } from '$lib/types';

	interface Props {
		imageUrl: string;
		naturalWidth: number;
		naturalHeight: number;
		caption: string;
		style: TextStyle;
		onStyleChange: (style: TextStyle) => void;
	}

	let { imageUrl, naturalWidth, naturalHeight, caption, style, onStyleChange }: Props = $props();

	const PREVIEW_WIDTH = 380;
	let previewHeight = $derived(Math.round((naturalHeight / naturalWidth) * PREVIEW_WIDTH));
	// style values are authored against a 1000px-wide reference image; this maps that to preview px
	let refScale = $derived(PREVIEW_WIDTH / 1000);

	let imgEl: HTMLImageElement | undefined = $state();
	let fontReady = $state(false);

	$effect(() => {
		const img = new window.Image();
		img.onload = () => (imgEl = img);
		img.src = imageUrl;
	});

	$effect(() => {
		fontReady = false;
		loadGoogleFont(style.fontFamily).then(() => (fontReady = true));
	});

	// svelte-konva exposes the underlying Konva node as an `export const node`,
	// accessed via bind:this on the component instance (not bind:node).
	let textComponent: { node: import('konva/lib/shapes/Text').Text } | undefined = $state();
	let transformerComponent: { node: import('konva/lib/shapes/Transformer').Transformer } | undefined =
		$state();

	$effect(() => {
		if (textComponent && transformerComponent) {
			transformerComponent.node.nodes([textComponent.node]);
			transformerComponent.node.getLayer()?.batchDraw();
		}
	});

	// Two-way bound Konva props (preview-space px / degrees). svelte-konva syncs these
	// back automatically after drag/transform ends.
	let nodeX = $state(0);
	let nodeY = $state(0);
	let nodeRotation = $state(0);
	let nodeScaleX = $state(1);
	let nodeScaleY = $state(1);

	// Re-seed the bound values whenever the underlying style changes from outside
	// (locale switch, preset button, slider, etc.) so the node visually matches.
	$effect(() => {
		nodeX = style.xPct * PREVIEW_WIDTH;
		nodeY = style.yPct * previewHeight;
		nodeRotation = style.rotation;
		nodeScaleX = 1;
		nodeScaleY = 1;
	});

	let nodeWidth = $derived(style.widthPct * PREVIEW_WIDTH);
	let nodeFontSize = $derived(style.fontSize * refScale);

	function commitTransform() {
		if (!textComponent) return;
		const node = textComponent.node;
		// Resize handles change scale; fold that into widthPct/fontSize so text re-wraps
		// crisply instead of visually stretching, then reset scale to 1.
		const newWidthPx = nodeWidth * nodeScaleX;
		const newFontSizePx = nodeFontSize * nodeScaleY;
		node.scaleX(1);
		node.scaleY(1);
		nodeScaleX = 1;
		nodeScaleY = 1;

		onStyleChange({
			...style,
			xPct: nodeX / PREVIEW_WIDTH,
			yPct: nodeY / previewHeight,
			widthPct: newWidthPx / PREVIEW_WIDTH,
			fontSize: newFontSizePx / refScale,
			rotation: nodeRotation
		});
	}

	function onDragEnd() {
		onStyleChange({
			...style,
			xPct: nodeX / PREVIEW_WIDTH,
			yPct: nodeY / previewHeight
		});
	}
</script>

<div class="editor-wrap">
	<Stage width={PREVIEW_WIDTH} height={previewHeight}>
		<Layer>
			{#if imgEl}
				<KImage image={imgEl} x={0} y={0} width={PREVIEW_WIDTH} height={previewHeight} listening={false} />
			{/if}
			{#if fontReady}
				<KText
					bind:this={textComponent}
					bind:x={nodeX}
					bind:y={nodeY}
					bind:rotation={nodeRotation}
					bind:scaleX={nodeScaleX}
					bind:scaleY={nodeScaleY}
					text={caption}
					width={nodeWidth}
					fontSize={nodeFontSize}
					fontFamily={style.fontFamily}
					fontStyle={style.fontStyle}
					fill={style.color}
					align={style.align}
					lineHeight={style.lineHeight}
					stroke={style.strokeWidth > 0 ? style.strokeColor : undefined}
					strokeWidth={style.strokeWidth * refScale}
					fillAfterStrokeEnabled={true}
					padding={style.backgroundColor ? style.backgroundPaddingPx * refScale : 0}
					draggable={true}
					wrap="word"
					offsetX={nodeWidth / 2}
					ondragend={onDragEnd}
					ontransformend={commitTransform}
				/>
				<Transformer
					bind:this={transformerComponent}
					enabledAnchors={['middle-left', 'middle-right', 'top-center', 'bottom-center']}
					rotateEnabled={true}
					boundBoxFunc={(oldBox, newBox) => (newBox.width < 20 ? oldBox : newBox)}
				/>
			{/if}
		</Layer>
	</Stage>
	<p class="hint">Drag to move &middot; use handles to resize/rotate</p>
</div>

<style>
	.editor-wrap {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25rem;
	}
	.editor-wrap :global(canvas) {
		border: 1px solid #ddd;
		border-radius: 6px;
		max-width: 100%;
	}
	.hint {
		font-size: 0.75rem;
		color: #888;
		margin: 0;
	}
</style>
