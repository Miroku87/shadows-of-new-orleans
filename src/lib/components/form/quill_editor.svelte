<script lang="ts">
    import { onDestroy } from "svelte";
    import { modalsManager } from "$lib/managers/modals_manager.svelte";
    import { normalizeQuillHtml } from "$lib/utils/html";

    type ToolbarOption =
        | string
        | Record<string, string | string[] | number | boolean | (number | boolean | string)[]>;

    interface Props {
        value?: string | null;
        placeholder?: string;
        toolbar?: ToolbarOption[][];
        min_height?: string;
        onchange?: (html: string) => void;
    }

    let {
        value = $bindable(""),
        placeholder = "",
        toolbar = [
            [{ header: [1, 2, 3, false] }],
            ["bold", "italic", "underline"],
            [{ list: "ordered" }, { list: "bullet" }],
            ["blockquote", "link"],
            [{ color: [] }],
            ["clean"]
        ],
        min_height = "120px",
        onchange
    }: Props = $props();

    let editor_container: HTMLDivElement | undefined = $state(undefined);
    let quill_instance: unknown = $state(null);
    let is_ready = $state(false);
    let is_internal_update = false;

    const QUILL_CSS_ID = "quill-snow-css";
    const QUILL_CSS_URL = "https://cdn.jsdelivr.net/npm/quill@2/dist/quill.snow.css";

    /** Load Quill CSS stylesheet dynamically */
    const loadQuillCss = () => {
        if (document.getElementById(QUILL_CSS_ID)) return;
        const link = document.createElement("link");
        link.id = QUILL_CSS_ID;
        link.rel = "stylesheet";
        link.href = QUILL_CSS_URL;
        document.head.appendChild(link);
    };

    // getText() ignores embeds, so media must be detected separately
    const MEDIA_CONTENT_SELECTOR = "img";

    /** Extract HTML from the Quill instance, empty string if it has neither text nor media */
    const getHtml = (): string => {
        if (!quill_instance) return "";
        const quill = quill_instance as { root: HTMLElement; getText: () => string };
        const has_text = quill.getText().trim() !== "";
        const has_media = quill.root.querySelector(MEDIA_CONTENT_SELECTOR) !== null;
        if (!has_text && !has_media) return "";
        return normalizeQuillHtml(quill.root.innerHTML);
    };

    /** Set HTML content in the Quill instance */
    const setHtml = (html: string) => {
        if (!quill_instance) return;
        const quill = quill_instance as {
            root: HTMLElement;
            clipboard: { dangerouslyPasteHTML: (html: string) => void };
            setText: (text: string) => void;
        };
        if (!html) {
            quill.setText("");
        } else {
            quill.clipboard.dangerouslyPasteHTML(html);
        }
    };

    /** Clear editor content */
    export const clear = () => {
        if (!quill_instance) return;
        const quill = quill_instance as { setText: (text: string) => void };
        is_internal_update = true;
        quill.setText("");
        value = null;
        is_internal_update = false;
    };

    /** Get current HTML content */
    export const getEditorHtml = (): string => getHtml();

    /** Check if the editor is ready */
    export const getIsReady = (): boolean => is_ready;

    const SOFTBREAK_BLOT_NAME = "softbreak";
    let custom_blots_registered = false;

    /** Register custom Blots (soft break + resizable image + external link) */
    const registerCustomBlots = (Quill: typeof import("quill").default) => {
        if (custom_blots_registered) return;

        // Soft break blot: Enter inserts <br>
        const Embed = Quill.import("blots/embed") as typeof import("parchment").EmbedBlot;
        const SoftBreakBlot = class extends Embed {
            static blotName = SOFTBREAK_BLOT_NAME;
            static tagName = "br";
        };
        Quill.register(SoftBreakBlot);

        // External link blot: always opens in new tab
        const BaseLink = Quill.import("formats/link") as typeof import("parchment").InlineBlot & {
            sanitize: (url: string) => string;
        };
        const ExternalLinkBlot = class extends BaseLink {
            static blotName = "link";
            static tagName = "A";

            static create(value: string): HTMLElement {
                const node = super.create(value) as HTMLAnchorElement;
                node.setAttribute("target", "_blank");
                node.setAttribute("rel", "noopener noreferrer");
                return node;
            }
        };
        Quill.register(ExternalLinkBlot, true);

        // Resizable image blot: preserves width/height attributes
        const BaseImage = Quill.import("formats/image") as typeof import("parchment").EmbedBlot;
        const ResizableImage = class extends BaseImage {
            static blotName = "image";
            static tagName = "IMG";

            static create(value: string): HTMLElement {
                const node = super.create(value) as HTMLImageElement;
                if (typeof value === "string") {
                    node.setAttribute("src", value);
                }
                return node;
            }

            static formats(node: HTMLElement): Record<string, string> {
                const formats: Record<string, string> = {};
                const src = node.getAttribute("src");
                if (src) formats.src = src;
                const width = node.getAttribute("width");
                if (width) formats.width = width;
                const height = node.getAttribute("height");
                if (height) formats.height = height;
                const alt = node.getAttribute("alt");
                if (alt) formats.alt = alt;
                return formats;
            }

            format(name: string, value: string | null) {
                if (name === "width" || name === "height" || name === "alt") {
                    if (value) {
                        (this as unknown as { domNode: HTMLElement }).domNode.setAttribute(
                            name,
                            value
                        );
                    } else {
                        (this as unknown as { domNode: HTMLElement }).domNode.removeAttribute(name);
                    }
                } else {
                    super.format(name, value);
                }
            }
        };
        Quill.register(ResizableImage, true);

        custom_blots_registered = true;
    };

    /** Override the image toolbar handler to only accept URLs (no file upload) */
    const configureImageHandler = (quill: import("quill").default) => {
        const toolbar = quill.getModule("toolbar") as {
            addHandler: (format: string, handler: () => void) => void;
        };
        toolbar.addHandler("image", async () => {
            try {
                const url = await modalsManager.openModal<string>("text_input", "sm", {
                    title: "Inserisci immagine",
                    label: "URL immagine",
                    placeholder: "https://esempio.com/immagine.png",
                    min_length: 1,
                    max_length: 2000
                });
                if (!url) return;
                const range = quill.getSelection(true);
                quill.insertEmbed(range.index, "image", url, "user");
                quill.setSelection(range.index + 1, 0, "silent");
            } catch {
                // Modal cancelled
            }
        });
    };

    /** Block base64 images from paste/drop events */
    const blockBase64Images = (container: HTMLElement) => {
        container.addEventListener("drop", (event: DragEvent) => {
            const files = event.dataTransfer?.files;
            if (files && files.length > 0) {
                event.preventDefault();
                event.stopPropagation();
            }
        });

        container.addEventListener("paste", (event: ClipboardEvent) => {
            const items = event.clipboardData?.items;
            if (!items) return;
            for (const item of items) {
                if (item.type.startsWith("image/")) {
                    event.preventDefault();
                    event.stopPropagation();
                    return;
                }
            }
        });
    };

    /** Add click-to-resize on images inside the editor */
    const configureImageResize = (quill: import("quill").default) => {
        const editor_el = quill.root;
        editor_el.addEventListener("click", async (event: MouseEvent) => {
            const target = event.target as HTMLElement;
            if (target.tagName !== "IMG") return;

            const img = target as HTMLImageElement;
            const current_width = img.getAttribute("width") || "";

            try {
                const new_width = await modalsManager.openModal<string>("text_input", "sm", {
                    title: "Ridimensiona immagine",
                    label: 'Larghezza (es. "300" per 300px, "50%" per 50%). Vuoto = dimensione originale.',
                    placeholder: "300",
                    min_length: 0,
                    max_length: 20,
                    initial_value: current_width
                });

                const blot = Quill.find(img) as {
                    format: (name: string, value: string | null) => void;
                } | null;
                if (!blot) return;

                if (new_width.trim() === "") {
                    blot.format("width", null);
                    blot.format("height", null);
                } else {
                    blot.format("width", new_width.trim());
                    blot.format("height", null);
                }
            } catch {
                // Modal cancelled
            }
        });
    };

    /** Reference to Quill constructor for image resize click handler */
    let Quill: typeof import("quill").default;

    /**
     * Insert a soft line break (<br>) at the current cursor position.
     * If the cursor is at the end of a block, two <br> are needed
     * (one to break the line, one to create the visible empty line).
     */
    const insertSoftBreak = (quill: import("quill").default) => {
        const range = quill.getSelection();
        if (!range) return;

        const [current_leaf] = quill.getLeaf(range.index);
        const next_index = range.index + 1;
        const [next_leaf] = next_index <= quill.getLength() ? quill.getLeaf(next_index) : [null, 0];

        quill.insertEmbed(range.index, SOFTBREAK_BLOT_NAME, true, "user");

        /* At the end of a block, a second <br> is needed to actually move the cursor down */
        const is_at_block_end = next_leaf === null || current_leaf?.parent !== next_leaf?.parent;
        if (is_at_block_end) {
            quill.insertEmbed(range.index, SOFTBREAK_BLOT_NAME, true, "user");
        }

        quill.setSelection(range.index + 1, 0, "silent");
    };

    /** Initialize Quill editor (SSR-safe) */
    $effect(() => {
        if (!editor_container) return;

        const initQuill = async () => {
            loadQuillCss();

            const QuillModule = await import("quill");
            Quill = QuillModule.default;

            registerCustomBlots(Quill);

            const Delta = Quill.import("delta") as unknown as new () => {
                insert: (v: Record<string, boolean>) => unknown;
            };

            const instance = new Quill(editor_container!, {
                theme: "snow",
                placeholder,
                modules: {
                    toolbar,
                    keyboard: {
                        bindings: {
                            /*
                             * Enter inserts a <br> instead of a new <p>,
                             * unless the cursor is inside a list item (let Quill handle it natively).
                             */
                            enter: {
                                key: "Enter",
                                handler: () => {
                                    const range = instance.getSelection();
                                    if (range) {
                                        const formats = instance.getFormat(range.index);
                                        if (formats.list) return true;
                                    }
                                    insertSoftBreak(instance);
                                    return false;
                                }
                            }
                        }
                    },
                    clipboard: {
                        matchers: [
                            ["BR", () => new Delta().insert({ [SOFTBREAK_BLOT_NAME]: true })]
                        ]
                    }
                }
            });

            // Override image handler to URL-only and configure resize
            configureImageHandler(instance);
            blockBase64Images(editor_container!);
            configureImageResize(instance);

            // Set initial value
            if (value) {
                instance.clipboard.dangerouslyPasteHTML(value);
            }

            // Sync changes back to the bound value
            instance.on("text-change", () => {
                is_internal_update = true;
                const html = getHtml();
                value = html || null;
                onchange?.(html);
                is_internal_update = false;
            });

            quill_instance = instance;
            is_ready = true;
        };

        initQuill();
    });

    /** Sync external value changes into the editor */
    $effect(() => {
        if (!quill_instance || !is_ready || is_internal_update) return;

        const current_html = getHtml();
        const normalized_value = value || "";
        if (normalized_value !== current_html) {
            setHtml(normalized_value);
        }
    });

    onDestroy(() => {
        quill_instance = null;
    });
</script>

<div class="quill-editor" style:--editor-min-height={min_height}>
    <div bind:this={editor_container}></div>
</div>

<style>
    .quill-editor :global(.ql-toolbar) {
        border: none;
        border-bottom: var(--stroke-hairline) solid var(--line);
    }

    .quill-editor :global(.ql-toolbar .ql-stroke) {
        stroke: var(--ink);
    }

    .quill-editor :global(.ql-toolbar .ql-fill) {
        fill: var(--ink);
    }

    .quill-editor :global(.ql-toolbar .ql-picker-label) {
        color: var(--ink);
    }

    .quill-editor :global(.ql-container) {
        border: none;
        min-height: var(--editor-min-height, 120px);
        font-family: var(--editor-font, var(--font-body));
        font-weight: var(--editor-font-weight, 500);
        font-size: 1rem;
    }

    .quill-editor :global(.ql-editor.ql-blank::before) {
        color: var(--ink-disabled);
    }

    .quill-editor :global(.ql-toolbar .ql-picker) {
        font-family: var(--font-ui);
    }

    .quill-editor :global(.ql-editor) {
        min-height: var(--editor-min-height, 120px);
    }

    .quill-editor :global(.ql-editor.ql-blank::before) {
        color: var(--bs-secondary);
    }

    .quill-editor :global(.ql-editor img) {
        cursor: pointer;
        max-width: 100%;
        height: auto;
    }
</style>
