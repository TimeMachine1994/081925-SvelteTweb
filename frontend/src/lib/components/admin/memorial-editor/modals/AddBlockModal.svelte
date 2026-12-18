<script lang="ts">
	import type {
		BlockType,
		EmbedConfig,
		TextConfig,
		GalleryImage,
		GalleryVideoItem,
		ImageGalleryConfig,
		VideoGalleryConfig
	} from '$lib/types/memorial-blocks';
	import ImageGalleryEditor from '../blocks/ImageGalleryEditor.svelte';
	import VideoGalleryEditor from '../blocks/VideoGalleryEditor.svelte';
	import {
		AdminIcon,
		Alert,
		Button,
		Field,
		Modal,
		inputClass,
		selectClass,
		textareaClass
	} from '../../ui';
	import type { IconKey } from '$lib/admin/icons';

	interface Props {
		memorialId: string;
		streams?: any[];
		onClose: () => void;
		onAdd: (type: BlockType, config: any) => void;
	}

	let { memorialId, streams = [], onClose, onAdd }: Props = $props();

	// Step state
	let step = $state<'select' | 'configure'>('select');
	let selectedType = $state<BlockType | null>(null);

	// Livestream config
	let streamTitle = $state('');
	let streamDate = $state('');
	let streamTime = $state('');
	let streamSourceType = $state<'rtmp' | 'upload'>('rtmp');

	// Embed config
	let embedTitle = $state('');
	let embedCode = $state('');
	let embedType = $state<'video' | 'chat' | 'other'>('video');

	// Text config
	let textContent = $state('');
	let textStyle = $state<'paragraph' | 'heading' | 'note'>('paragraph');

	// Image gallery config
	let galleryTitle = $state('');
	let galleryImages = $state<GalleryImage[]>([]);

	// Video gallery config
	let videoGalleryTitle = $state('');
	let galleryVideos = $state<GalleryVideoItem[]>([]);

	// Inline validation message for the configure step.
	let formError = $state<string | null>(null);

	const blockTypes: Array<{ type: BlockType; icon: IconKey; name: string; desc: string }> = [
		{
			type: 'livestream',
			icon: 'live',
			name: 'Livestream',
			desc: 'Add a new scheduled livestream'
		},
		{
			type: 'embed',
			icon: 'link',
			name: 'Embed',
			desc: 'Add external video/chat embed (YouTube, Vimeo, etc.)'
		},
		{ type: 'text', icon: 'text', name: 'Text', desc: 'Add a text message or announcement' },
		{
			type: 'image-gallery',
			icon: 'image',
			name: 'Image Gallery',
			desc: 'Upload multiple photos in a masonry gallery with lightbox view'
		},
		{
			type: 'video-gallery',
			icon: 'video',
			name: 'Tribute Video Gallery',
			desc: 'Add multiple videos in a horizontally scrollable gallery'
		}
	];

	const titles: Record<string, string> = {
		livestream: 'Add Livestream',
		embed: 'Add Embed',
		text: 'Add Text',
		'image-gallery': 'Add Image Gallery',
		'video-gallery': 'Add Tribute Video Gallery'
	};

	function selectType(type: BlockType) {
		formError = null;
		selectedType = type;
		step = 'configure';
	}

	function goBack() {
		formError = null;
		step = 'select';
		selectedType = null;
	}

	function handleSubmit() {
		if (!selectedType) return;
		formError = null;

		switch (selectedType) {
			case 'livestream':
				if (!streamTitle.trim()) {
					formError = 'Please enter a stream title';
					return;
				}
				const scheduledStartTime =
					streamDate && streamTime ? `${streamDate}T${streamTime}:00` : null;
				onAdd('livestream', {
					title: streamTitle.trim(),
					scheduledStartTime,
					description: '',
					sourceType: streamSourceType
				});
				break;

			case 'embed':
				if (!embedCode.trim()) {
					formError = 'Please enter embed code';
					return;
				}
				onAdd('embed', {
					title: embedTitle.trim(),
					embedCode: embedCode.trim(),
					embedType
				} as EmbedConfig);
				break;

			case 'text':
				if (!textContent.trim()) {
					formError = 'Please enter text content';
					return;
				}
				const textConfig: TextConfig = {
					content: textContent.trim(),
					style: textStyle,
					fontSize: textStyle === 'heading' ? '2rem' : '1.125rem',
					fontColor: textStyle === 'note' ? '#92400e' : '#ffffff',
					lineHeight: textStyle === 'heading' ? '1.3' : '1.7',
					textAlign: 'center'
				};
				onAdd('text', textConfig);
				break;

			case 'image-gallery':
				onAdd('image-gallery', {
					title: galleryTitle.trim() || undefined,
					images: galleryImages
				} as ImageGalleryConfig);
				break;

			case 'video-gallery':
				if (galleryVideos.length === 0 || galleryVideos.every((v) => !v.embedCode.trim())) {
					formError = 'Please add at least one video embed';
					return;
				}
				onAdd('video-gallery', {
					title: videoGalleryTitle.trim() || undefined,
					videos: galleryVideos
				} as VideoGalleryConfig);
				break;
		}
	}
</script>

<Modal
	open
	title={step === 'select' ? 'Add Block' : (titles[selectedType ?? ''] ?? 'Add Block')}
	size={selectedType === 'image-gallery' || selectedType === 'video-gallery' ? 'xl' : 'lg'}
	{onClose}
>
	{#if step === 'select'}
		<p class="mb-4 text-sm text-slate-600">Select a block type to add:</p>

		<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
			{#each blockTypes as option (option.type)}
				<button
					type="button"
					class="flex items-start gap-3 rounded-lg border border-slate-200 p-4 text-left transition-colors hover:border-sky-300 hover:bg-sky-50"
					onclick={() => selectType(option.type)}
				>
					<span
						class="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-sky-50 text-sky-700"
					>
						<AdminIcon name={option.icon} size={18} />
					</span>
					<span class="flex flex-col gap-0.5">
						<span class="font-semibold text-slate-900">{option.name}</span>
						<span class="text-xs text-slate-500">{option.desc}</span>
					</span>
				</button>
			{/each}
		</div>
	{:else}
		<div class="flex flex-col gap-4">
			{#if formError}
				<Alert variant="danger">{formError}</Alert>
			{/if}

			{#if selectedType === 'livestream'}
				<div class="flex flex-col gap-1.5">
					<span class="text-sm font-semibold text-slate-700">Source</span>
					<div
						class="grid grid-cols-1 gap-2 sm:grid-cols-2"
						role="group"
						aria-label="Stream source"
					>
						<button
							type="button"
							class="flex items-center gap-2 rounded-md border px-3 py-2.5 text-left text-sm font-medium {streamSourceType ===
							'rtmp'
								? 'border-sky-500 bg-sky-50 text-sky-800'
								: 'border-slate-300 text-slate-700 hover:bg-slate-50'}"
							aria-pressed={streamSourceType === 'rtmp'}
							onclick={() => (streamSourceType = 'rtmp')}
						>
							<AdminIcon name="live" size={16} /> Live broadcast (OBS/RTMP)
						</button>
						<button
							type="button"
							class="flex items-center gap-2 rounded-md border px-3 py-2.5 text-left text-sm font-medium {streamSourceType ===
							'upload'
								? 'border-sky-500 bg-sky-50 text-sky-800'
								: 'border-slate-300 text-slate-700 hover:bg-slate-50'}"
							aria-pressed={streamSourceType === 'upload'}
							onclick={() => (streamSourceType = 'upload')}
						>
							<AdminIcon name="upload" size={16} /> Upload &amp; Schedule (Premiere)
						</button>
					</div>
					<p class="text-xs text-slate-500">
						{#if streamSourceType === 'rtmp'}
							Creates RTMP credentials for OBS/hardware encoders — you go live in real time.
						{:else}
							Upload a pre-recorded video after creating this block. It "premieres" for everyone at
							the scheduled time, then becomes a normal downloadable recording.
						{/if}
					</p>
				</div>

				<Field label="Stream Title" id="stream-title" required>
					<input
						id="stream-title"
						type="text"
						class={inputClass}
						bind:value={streamTitle}
						placeholder="e.g., Celebration of Life for John Smith"
					/>
				</Field>

				<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<Field label="Date" id="stream-date">
						<input id="stream-date" type="date" class={inputClass} bind:value={streamDate} />
					</Field>
					<Field label="Time" id="stream-time">
						<input id="stream-time" type="time" class={inputClass} bind:value={streamTime} />
					</Field>
				</div>
			{:else if selectedType === 'embed'}
				<Field label="Title (optional)" id="embed-title">
					<input
						id="embed-title"
						type="text"
						class={inputClass}
						bind:value={embedTitle}
						placeholder="e.g., YouTube Live Stream"
					/>
				</Field>

				<Field label="Embed Type" id="embed-type">
					<select id="embed-type" class={selectClass} bind:value={embedType}>
						<option value="video">Video</option>
						<option value="chat">Chat</option>
						<option value="other">Other</option>
					</select>
				</Field>

				<Field
					label="Embed Code or URL"
					id="embed-code"
					required
					hint="Supports YouTube, Vimeo, and other video platforms"
				>
					<textarea
						id="embed-code"
						class="{textareaClass} font-mono text-xs"
						bind:value={embedCode}
						placeholder="Paste iframe embed code or video URL..."
						rows="4"
					></textarea>
				</Field>
			{:else if selectedType === 'text'}
				<Field label="Style" id="text-style">
					<select id="text-style" class={selectClass} bind:value={textStyle}>
						<option value="paragraph">Paragraph</option>
						<option value="heading">Heading</option>
						<option value="note">Note</option>
					</select>
				</Field>

				<Field label="Content" id="text-content" required>
					<textarea
						id="text-content"
						class={textareaClass}
						bind:value={textContent}
						placeholder="Enter your text content..."
						rows="6"
					></textarea>
				</Field>
			{:else if selectedType === 'image-gallery'}
				<ImageGalleryEditor
					{memorialId}
					title={galleryTitle}
					images={galleryImages}
					onTitleChange={(t) => (galleryTitle = t)}
					onImagesChange={(imgs) => (galleryImages = imgs)}
				/>
			{:else if selectedType === 'video-gallery'}
				<VideoGalleryEditor
					{memorialId}
					{streams}
					title={videoGalleryTitle}
					videos={galleryVideos}
					onTitleChange={(t) => (videoGalleryTitle = t)}
					onVideosChange={(v) => (galleryVideos = v)}
				/>
			{/if}
		</div>
	{/if}

	{#snippet footer()}
		{#if step === 'configure'}
			<Button variant="ghost" icon="back" onclick={goBack}>Back</Button>
		{/if}
		<Button onclick={onClose}>Cancel</Button>
		{#if step === 'configure'}
			<Button variant="primary" icon="add" onclick={handleSubmit}>Add Block</Button>
		{/if}
	{/snippet}
</Modal>
