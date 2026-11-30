<script lang="ts">
    import { Button } from "@sveltestrap/sveltestrap";
    import QuillEditor from "$components/form/quill_editor.svelte";

    interface Props {
        onsubmit: (html: string, quoted_message_id?: number) => void;
        initial_html?: string;
        is_loading?: boolean;
        submit_label?: string;
        quoted_message_id?: number;
    }

    const {
        onsubmit,
        initial_html = "",
        is_loading = false,
        submit_label = "Invia",
        quoted_message_id
    }: Props = $props();

    const TOOLBAR_OPTIONS = [
        [{ header: [1, 2, 3, false] }],
        ["bold", "italic", "underline"],
        [{ list: "ordered" }, { list: "bullet" }],
        ["blockquote", "link", "image"],
        [{ color: [] }],
        ["clean"]
    ];

    let editor: QuillEditor | undefined = $state(undefined);

    /** Handle form submission */
    const handleSubmit = () => {
        if (!editor) return;
        const html = editor.getEditorHtml();
        if (!html) return;
        onsubmit(html, quoted_message_id);
        editor.clear();
    };

    /** Handle Ctrl+Enter to submit */
    const handleKeydown = (event: KeyboardEvent) => {
        if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            handleSubmit();
        }
    };
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<form
    class="message-form"
    onkeydown={handleKeydown}
    onsubmit={(e: SubmitEvent) => {
        e.preventDefault();
        handleSubmit();
    }}>
    <div class="editor-wrapper">
        <QuillEditor
            bind:this={editor}
            value={initial_html}
            toolbar={TOOLBAR_OPTIONS}
            placeholder="Scrivi il tuo messaggio..." />
    </div>
    <div class="form-footer">
        <small class="form-hint">Ctrl+Invio per inviare</small>
        <Button
            color="primary"
            size="sm"
            onclick={handleSubmit}
            disabled={is_loading || !editor?.getIsReady()}>
            {is_loading ? "Invio..." : submit_label}
        </Button>
    </div>
</form>

<style>
    .message-form {
        border: 1px solid var(--bs-border-color);
        border-radius: 0.375rem;
        overflow: hidden;
    }

    .editor-wrapper :global(.ql-toolbar) {
        border: none;
        border-bottom: 1px solid var(--bs-border-color);
    }

    .editor-wrapper :global(.ql-container) {
        --editor-font: var(--font-reading);
        --editor-font-weight: 400;
        border: none;
        min-height: 120px;
        font-size: 0.95rem;
    }

    .editor-wrapper :global(.ql-editor) {
        min-height: 120px;
    }

    .form-footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 0.5rem 0.75rem;
        border-top: 1px solid var(--bs-border-color);
        background-color: var(--bs-tertiary-bg);
    }

    .form-hint {
        color: var(--bs-secondary);
    }
</style>
