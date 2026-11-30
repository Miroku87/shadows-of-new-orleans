<script lang="ts">
    import { Button, ModalBody, ModalFooter, ModalHeader } from "@sveltestrap/sveltestrap";
    import QuillEditor from "$components/form/quill_editor.svelte";
    import type { ModalContext } from "$lib/types/view";

    interface Props {
        initial_html: string;
        modal_context: ModalContext<string>;
    }

    const { initial_html, modal_context }: Props = $props();

    const TOOLBAR_OPTIONS = [
        [{ header: [1, 2, 3, false] }],
        ["bold", "italic", "underline"],
        [{ list: "ordered" }, { list: "bullet" }],
        ["blockquote", "link", "image"],
        [{ color: [] }],
        ["clean"]
    ];

    let editor: QuillEditor | undefined = $state(undefined);
    let is_submitting = $state(false);

    /** Submit the edited HTML and close the modal */
    const handleSubmit = () => {
        if (!editor) return;
        const html = editor.getEditorHtml();
        if (!html) return;
        is_submitting = true;
        modal_context.resolve(html);
    };

    /** Cancel editing */
    const handleCancel = () => {
        modal_context.reject();
    };

    /** Handle Ctrl+Enter to submit */
    const handleKeydown = (event: KeyboardEvent) => {
        if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            handleSubmit();
        }
    };
</script>

<ModalHeader toggle={handleCancel}>Modifica messaggio</ModalHeader>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<form
    onkeydown={handleKeydown}
    onsubmit={(e) => {
        e.preventDefault();
        handleSubmit();
    }}>
    <ModalBody>
        <div class="editor-wrapper">
            <QuillEditor
                bind:this={editor}
                value={initial_html}
                toolbar={TOOLBAR_OPTIONS}
                placeholder="Scrivi il tuo messaggio..."
                min_height="200px" />
        </div>
        <small class="form-hint">Ctrl+Invio per salvare</small>
    </ModalBody>

    <ModalFooter>
        <Button color="secondary" onclick={handleCancel}>Annulla</Button>
        <Button
            color="primary"
            onclick={handleSubmit}
            disabled={is_submitting || !editor?.getIsReady()}>
            {is_submitting ? "Salvataggio..." : "Salva Modifiche"}
        </Button>
    </ModalFooter>
</form>

<style>
    .editor-wrapper {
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
        min-height: 200px;
        font-size: 0.95rem;
    }

    .editor-wrapper :global(.ql-editor) {
        min-height: 200px;
    }

    .form-hint {
        color: var(--bs-secondary);
        display: block;
        margin-top: 0.5rem;
    }
</style>
