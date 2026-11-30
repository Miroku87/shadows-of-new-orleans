<script lang="ts">
    import { FormGroup, Input, Label } from "@sveltestrap/sveltestrap";

    interface ImageInputProps {
        value: string | null;
        placeholder?: string;
        label?: string;
    }

    let { value = $bindable(null), placeholder, label }: ImageInputProps = $props();

    let image_load_error = $state(false);
    let is_loading = $state(false);

    /**
     * Handles image load success
     */
    const handleImageLoad = () => {
        image_load_error = false;
        is_loading = false;
    };

    /**
     * Handles image load error
     */
    const handleImageError = () => {
        image_load_error = true;
        is_loading = false;
    };

    /**
     * Handles input value change
     */
    const handleInputChange = (event: Event) => {
        const target = event.target as HTMLInputElement;
        value = target.value;

        if (value) {
            is_loading = true;
            image_load_error = false;
        }
    };

    /**
     * Checks if URL looks like an image URL
     */
    const isImageUrl = (url: string): boolean => {
        if (!url) return false;
        const image_extensions = [".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg"];
        const lower_url = url.toLowerCase();
        return (
            image_extensions.some((ext) => lower_url.includes(ext)) || lower_url.includes("image")
        );
    };
</script>

<FormGroup>
    {#if label}
        <Label>{label}</Label>
    {/if}

    <Input type="url" {placeholder} {value} oninput={handleInputChange} />

    {#if value && isImageUrl(value)}
        <div class="image-preview mt-2">
            {#if is_loading}
                <div class="loading-placeholder">Caricamento immagine...</div>
            {/if}

            {#if !image_load_error}
                <img
                    src={value}
                    alt="Preview immagine"
                    class="preview-image"
                    class:d-none={is_loading}
                    onload={handleImageLoad}
                    onerror={handleImageError} />
            {/if}

            {#if image_load_error && !is_loading}
                <div class="error-placeholder">
                    Impossibile caricare l'immagine. Verifica che l'URL sia corretto.
                </div>
            {/if}
        </div>
    {/if}
</FormGroup>

<style>
    .image-preview {
        max-width: 200px;
    }

    .preview-image {
        width: 100%;
        height: auto;
        max-height: 200px;
        object-fit: cover;
        border-radius: var(--radius-md);
        border: var(--stroke-hairline) solid var(--line);
    }

    .loading-placeholder,
    .error-placeholder {
        width: 100%;
        height: 120px;
        display: flex;
        align-items: center;
        justify-content: center;
        border: var(--stroke-hairline) dashed var(--line-strong);
        border-radius: var(--radius-md);
        color: var(--ink-muted);
        font-size: 0.875rem;
        text-align: center;
        padding: 1rem;
    }

    .error-placeholder {
        border-color: var(--blood-text);
        color: var(--blood-text);
        background-color: var(--blood-tint);
    }
</style>
