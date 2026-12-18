<script lang="ts">
	import AdminPage from '$lib/components/admin/AdminPage.svelte';
	import {
		AdminIcon,
		Alert,
		Badge,
		Button,
		Field,
		Modal,
		Spinner,
		inputClass,
		selectClass,
		textareaClass
	} from '$lib/components/admin/ui';
	import { onMount } from 'svelte';
	import { page } from '$app/stores';
	import { resolveAnyReference, type ResolvedReference } from '$lib/admin/relationships';

	type CollectionConfig = {
		id: string;
		label: string;
		description: string;
		access: 'read-write' | 'read-only';
		softDelete: boolean;
		highRiskFields: string[];
	};

	type DatabaseDocument = {
		id: string;
		path: string;
		data: Record<string, any>;
	};

	let { data } = $props();

	let collections = $state<CollectionConfig[]>(data.collections || []);
	let selectedCollection = $state<CollectionConfig | null>(collections[0] || null);
	let documents = $state<DatabaseDocument[]>([]);
	let selectedDocument = $state<DatabaseDocument | null>(null);
	let subcollections = $state<string[]>([]);
	let collectionSearch = $state('');
	let documentSearch = $state('');
	let editorJson = $state('{}');
	let createDocumentId = $state('');
	let createJson = $state('{\n\t\n}');
	let deleteMode = $state<'soft' | 'hard'>('soft');
	let loading = $state(false);
	let saving = $state(false);
	let error = $state('');
	let notice = $state('');
	let showCreate = $state(false);
	let showDelete = $state(false);
	let loadedCollections = $state<Set<string>>(new Set());
	let navStack = $state<Array<{ collectionId: string | null; documentId: string | null }>>([]);

	let filteredCollections = $derived.by(() => {
		const query = collectionSearch.trim().toLowerCase();
		if (!query) return collections;
		return collections.filter((collection) => {
			return [collection.id, collection.label, collection.description]
				.join(' ')
				.toLowerCase()
				.includes(query);
		});
	});

	let filteredDocuments = $derived.by(() => {
		const query = documentSearch.trim().toLowerCase();
		if (!query) return documents;
		return documents.filter((doc) => {
			return `${doc.id} ${JSON.stringify(doc.data)}`.toLowerCase().includes(query);
		});
	});

	let documentReferences = $derived.by(() => {
		if (!selectedDocument) return [] as Array<{ key: string; ref: ResolvedReference }>;
		const refs: Array<{ key: string; ref: ResolvedReference }> = [];
		for (const [key, value] of Object.entries(selectedDocument.data)) {
			const ref = resolveAnyReference(key, value);
			if (ref) refs.push({ key, ref });
		}
		return refs;
	});

	function compactValue(value: any) {
		if (value === null || value === undefined) return '—';
		if (typeof value === 'object') {
			if (value.__type === 'timestamp') return value.value;
			if (value.__type === 'reference') return value.path;
			return JSON.stringify(value).slice(0, 80);
		}
		return String(value).slice(0, 80);
	}

	function previewFields(doc: DatabaseDocument) {
		return Object.entries(doc.data).slice(0, 4);
	}

	async function api(path: string, options: RequestInit = {}) {
		const response = await fetch(path, {
			...options,
			headers: {
				'Content-Type': 'application/json',
				...(options.headers || {})
			}
		});
		const payload = await response.json();
		if (!response.ok) {
			throw new Error(payload.error || 'Request failed');
		}
		return payload;
	}

	async function loadCollection(collection: CollectionConfig) {
		selectedCollection = collection;
		selectedDocument = null;
		subcollections = [];
		error = '';
		notice = '';
		loading = true;
		try {
			const payload = await api(
				`/api/admin/database?collection=${encodeURIComponent(collection.id)}&limit=50`
			);
			documents = payload.documents || [];
			loadedCollections = new Set([...loadedCollections, collection.id]);
		} catch (err: any) {
			documents = [];
			error = err.message;
		} finally {
			loading = false;
		}
	}

	async function selectDocument(doc: DatabaseDocument) {
		if (!selectedCollection) return;
		selectedDocument = doc;
		error = '';
		notice = '';
		loading = true;
		try {
			const payload = await api(
				`/api/admin/database?collection=${encodeURIComponent(selectedCollection.id)}&document=${encodeURIComponent(doc.id)}`
			);
			selectedDocument = payload.document;
			subcollections = payload.subcollections || [];
			editorJson = JSON.stringify(payload.document.data, null, '\t');
		} catch (err: any) {
			error = err.message;
		} finally {
			loading = false;
		}
	}

	async function openById(collection: CollectionConfig, id: string) {
		loading = true;
		error = '';
		try {
			const payload = await api(
				`/api/admin/database?collection=${encodeURIComponent(collection.id)}&document=${encodeURIComponent(id)}`
			);
			selectedDocument = payload.document;
			subcollections = payload.subcollections || [];
			editorJson = JSON.stringify(payload.document.data, null, '\t');
		} catch (err: any) {
			error = err.message;
		} finally {
			loading = false;
		}
	}

	async function openByField(collection: CollectionConfig, field: string, value: string) {
		loading = true;
		error = '';
		try {
			const payload = await api(
				`/api/admin/database?collection=${encodeURIComponent(collection.id)}&field=${encodeURIComponent(field)}&value=${encodeURIComponent(value)}`
			);
			selectedDocument = payload.document;
			subcollections = [];
			editorJson = JSON.stringify(payload.document.data, null, '\t');
		} catch (err: any) {
			error = err.message;
		} finally {
			loading = false;
		}
	}

	async function openReference(ref: ResolvedReference) {
		const target = collections.find((collection) => collection.id === ref.collection);
		if (!target) {
			error = `Collection "${ref.collection}" is not available in the database browser.`;
			return;
		}
		navStack = [
			...navStack,
			{ collectionId: selectedCollection?.id ?? null, documentId: selectedDocument?.id ?? null }
		];
		await loadCollection(target);
		if (ref.by === 'email') {
			await openByField(target, 'email', ref.value);
		} else {
			await openById(target, ref.value);
		}
	}

	async function goBack() {
		const prev = navStack[navStack.length - 1];
		navStack = navStack.slice(0, -1);
		if (!prev) return;
		const target = collections.find((collection) => collection.id === prev.collectionId);
		if (!target) return;
		await loadCollection(target);
		if (prev.documentId) {
			await openById(target, prev.documentId);
		}
	}

	async function saveDocument() {
		if (!selectedCollection || !selectedDocument) return;
		saving = true;
		error = '';
		notice = '';
		try {
			const parsed = JSON.parse(editorJson);
			await api('/api/admin/database', {
				method: 'PATCH',
				body: JSON.stringify({
					collection: selectedCollection.id,
					documentId: selectedDocument.id,
					data: parsed
				})
			});
			notice = 'Document saved.';
			await loadCollection(selectedCollection);
		} catch (err: any) {
			error = err.message;
		} finally {
			saving = false;
		}
	}

	async function createDocument() {
		if (!selectedCollection) return;
		saving = true;
		error = '';
		notice = '';
		try {
			const parsed = JSON.parse(createJson);
			const payload = await api('/api/admin/database', {
				method: 'POST',
				body: JSON.stringify({
					collection: selectedCollection.id,
					documentId: createDocumentId.trim() || undefined,
					data: parsed
				})
			});
			notice = `Document ${payload.documentId} created.`;
			showCreate = false;
			createDocumentId = '';
			createJson = '{\n\t\n}';
			await loadCollection(selectedCollection);
		} catch (err: any) {
			error = err.message;
		} finally {
			saving = false;
		}
	}

	async function deleteSelectedDocument() {
		if (!selectedCollection || !selectedDocument) return;
		saving = true;
		error = '';
		notice = '';
		try {
			await api('/api/admin/database', {
				method: 'DELETE',
				body: JSON.stringify({
					collection: selectedCollection.id,
					documentId: selectedDocument.id,
					mode: deleteMode
				})
			});
			notice = deleteMode === 'hard' ? 'Document permanently deleted.' : 'Document soft deleted.';
			showDelete = false;
			selectedDocument = null;
			await loadCollection(selectedCollection);
		} catch (err: any) {
			error = err.message;
		} finally {
			saving = false;
		}
	}

	onMount(() => {
		const params = $page.url.searchParams;
		const requested = params.get('collection');
		const target =
			(requested && collections.find((collection) => collection.id === requested)) ||
			collections[0] ||
			null;
		if (!target) return;
		loadCollection(target).then(() => {
			const field = params.get('field');
			const value = params.get('value');
			const documentId = params.get('document');
			if (field && value !== null) {
				return openByField(target, field, value);
			}
			if (documentId) {
				return openById(target, documentId);
			}
		});
	});
</script>

<AdminPage
	title="Database"
	subtitle="Browse and manage allowlisted Firestore collections"
	actions={[
		{
			label: 'Refresh',
			icon: 'refresh',
			onclick: () => selectedCollection && loadCollection(selectedCollection)
		},
		{
			label: 'Create Document',
			icon: 'add',
			onclick: () => (showCreate = true)
		}
	]}
>
	<div
		class="grid min-h-[calc(100vh-220px)] grid-cols-1 gap-4 md:grid-cols-[260px_1fr] 2xl:grid-cols-[280px_minmax(360px,1fr)_minmax(420px,0.9fr)]"
	>
		<!-- Collections -->
		<aside class="flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white">
			<div class="border-b border-slate-200 p-4">
				<h2 class="mb-2 text-sm font-semibold text-slate-900">Collections</h2>
				<input
					class={inputClass}
					type="search"
					aria-label="Search collections"
					bind:value={collectionSearch}
					placeholder="Search collections"
				/>
			</div>

			<div class="flex max-h-[70vh] flex-col gap-1 overflow-y-auto p-2">
				{#each filteredCollections as collection (collection.id)}
					<button
						class="flex items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors {selectedCollection?.id ===
						collection.id
							? 'bg-sky-50 text-sky-900 ring-1 ring-sky-200'
							: 'hover:bg-slate-50'}"
						onclick={() => loadCollection(collection)}
					>
						<span class="min-w-0">
							<strong class="block truncate font-medium">{collection.label}</strong>
							<span class="block truncate font-mono text-xs text-slate-500">{collection.id}</span>
						</span>
						<Badge variant={collection.access === 'read-only' ? 'warning' : 'neutral'}>
							{collection.access}
						</Badge>
					</button>
				{/each}
			</div>
		</aside>

		<!-- Documents -->
		<section class="flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white">
			<div class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 p-4">
				<div class="min-w-0">
					<h2 class="text-sm font-semibold text-slate-900">
						{selectedCollection?.label || 'Select a collection'}
					</h2>
					{#if selectedCollection?.description}
						<p class="text-xs text-slate-500">{selectedCollection.description}</p>
					{/if}
				</div>
				<input
					class="{inputClass} sm:max-w-60"
					type="search"
					aria-label="Search loaded documents"
					bind:value={documentSearch}
					placeholder="Search loaded documents"
				/>
			</div>

			<div class="flex flex-col gap-3 p-4">
				{#if error}
					<Alert variant="danger">{error}</Alert>
				{/if}
				{#if notice}
					<Alert variant="success">{notice}</Alert>
				{/if}
			</div>

			{#if loading}
				<div class="flex items-center justify-center gap-2 p-8 text-sm text-slate-500">
					<Spinner /> Loading database records...
				</div>
			{:else if filteredDocuments.length === 0}
				<div class="p-8 text-center text-sm text-slate-500">
					No documents found for this collection.
				</div>
			{:else}
				<div class="flex max-h-[70vh] flex-col gap-2 overflow-y-auto px-4 pb-4">
					{#each filteredDocuments as doc (doc.id)}
						<button
							class="rounded-md border px-3 py-2 text-left text-xs transition-colors {selectedDocument?.id ===
							doc.id
								? 'border-sky-300 bg-sky-50'
								: 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'}"
							onclick={() => selectDocument(doc)}
						>
							<div class="mb-1 truncate font-mono text-sm font-medium text-slate-900">{doc.id}</div>
							<div class="flex flex-col gap-0.5 text-slate-600">
								{#each previewFields(doc) as [key, value] (key)}
									<span class="truncate"
										><strong class="text-slate-700">{key}</strong>: {compactValue(value)}</span
									>
								{/each}
							</div>
						</button>
					{/each}
				</div>
			{/if}
		</section>

		<!-- Editor -->
		<section
			class="flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white md:col-span-2 2xl:col-span-1"
		>
			{#if selectedDocument && selectedCollection}
				<div class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 p-4">
					<div class="min-w-0">
						<h2 class="text-sm font-semibold text-slate-900">Document</h2>
						<p class="font-mono text-xs break-all text-slate-500">{selectedDocument.path}</p>
					</div>
					{#if navStack.length > 0}
						<Button size="sm" variant="ghost" icon="back" onclick={goBack} disabled={loading}
							>Back</Button
						>
					{/if}
				</div>

				<div class="flex flex-1 flex-col gap-3 p-4">
					{#if documentReferences.length > 0}
						<div>
							<strong
								class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-500 uppercase"
								>References</strong
							>
							<div class="flex flex-wrap gap-2">
								{#each documentReferences as { key, ref } (key)}
									<button
										class="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs text-sky-800 hover:bg-sky-100 disabled:opacity-60"
										onclick={() => openReference(ref)}
										disabled={loading}
										title={`Open ${ref.collection}/${ref.value}`}
									>
										<span class="font-mono">{key}</span>
										<AdminIcon name="chevron-right" size={12} />
										<span class="font-semibold">{ref.collection}</span>
									</button>
								{/each}
							</div>
						</div>
					{/if}

					{#if selectedCollection.highRiskFields.length > 0}
						<Alert variant="warning">
							High-risk fields: {selectedCollection.highRiskFields.join(', ')}
						</Alert>
					{/if}

					{#if subcollections.length > 0}
						<div class="flex flex-wrap items-center gap-2 text-xs">
							<strong class="font-semibold tracking-wide text-slate-500 uppercase"
								>Subcollections</strong
							>
							{#each subcollections as subcollection (subcollection)}
								<Badge>{subcollection}</Badge>
							{/each}
						</div>
					{/if}

					<textarea
						class="{textareaClass} min-h-[360px] flex-1 font-mono text-xs"
						aria-label="Document JSON"
						bind:value={editorJson}
						spellcheck="false"
					></textarea>

					<div class="flex flex-wrap justify-end gap-2">
						<Button onclick={() => selectDocument(selectedDocument!)} disabled={saving}
							>Reset</Button
						>
						<Button
							variant="danger"
							icon="delete"
							onclick={() => (showDelete = true)}
							disabled={saving || selectedCollection.access === 'read-only'}
						>
							Delete
						</Button>
						<Button
							variant="primary"
							icon="save"
							onclick={saveDocument}
							loading={saving}
							disabled={selectedCollection.access === 'read-only'}
						>
							Save
						</Button>
					</div>
				</div>
			{:else}
				<div class="flex flex-1 items-center justify-center p-8 text-sm text-slate-500">
					Select a document to view and edit JSON.
				</div>
			{/if}
		</section>
	</div>
</AdminPage>

<Modal
	open={showCreate && !!selectedCollection}
	title="Create document in {selectedCollection?.id ?? ''}"
	size="lg"
	onClose={() => (showCreate = false)}
>
	{#if selectedCollection?.access === 'read-only'}
		<Alert variant="danger">This collection is read-only.</Alert>
	{:else}
		<div class="flex flex-col gap-4">
			<Field label="Document ID (optional)" id="db-create-id">
				<input
					id="db-create-id"
					class={inputClass}
					bind:value={createDocumentId}
					placeholder="Leave blank to auto-generate"
				/>
			</Field>
			<Field label="JSON data" id="db-create-json">
				<textarea
					id="db-create-json"
					class="{textareaClass} min-h-[240px] font-mono text-xs"
					bind:value={createJson}
					spellcheck="false"
				></textarea>
			</Field>
		</div>
	{/if}
	{#snippet footer()}
		<Button onclick={() => (showCreate = false)}>Cancel</Button>
		{#if selectedCollection?.access !== 'read-only'}
			<Button variant="primary" icon="add" onclick={createDocument} loading={saving}>Create</Button>
		{/if}
	{/snippet}
</Modal>

<Modal
	open={showDelete && !!selectedDocument && !!selectedCollection}
	title="Delete {selectedDocument?.id ?? ''}"
	size="sm"
	onClose={() => (showDelete = false)}
>
	<div class="flex flex-col gap-4">
		<p class="text-sm text-slate-600">This action will be audit logged.</p>
		<Field label="Delete mode" id="db-delete-mode">
			<select id="db-delete-mode" class={selectClass} bind:value={deleteMode}>
				<option value="soft">Soft delete</option>
				<option value="hard">Hard delete</option>
			</select>
		</Field>
	</div>
	{#snippet footer()}
		<Button onclick={() => (showDelete = false)}>Cancel</Button>
		<Button variant="danger" onclick={deleteSelectedDocument} loading={saving}
			>Confirm Delete</Button
		>
	{/snippet}
</Modal>
