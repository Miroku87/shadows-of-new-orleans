<script lang="ts">
    import { sanitizeHTML } from "$lib/utils/strings";

    interface Props {
        id?: string;
        src?: string;
        class?: string;
        width?: string;
        height?: string;
        style?: string;
    }

    let {
        id,
        src = "",
        width = "0",
        height = "0",
        style = "",
        class: className = ""
    }: Props = $props();

    let svg_inner_txt: string = $state("");
    let svg_attributes: Record<string, string> = $state({});

    $effect(() => {
        if (width.replace(/\d/g, "") !== "px" && width.replace(/\d/g, "") !== "") {
            throw new Error(`width ${width} must be in pixels`);
        }
    });

    $effect(() => {
        if (height.replace(/\d/g, "") !== "px" && height.replace(/\d/g, "") !== "") {
            throw new Error(`height ${height} must be in pixels`);
        }
    });

    const appendSVG = (svg_txt: string) => {
        let fname_split = src.split("/");
        let fname = fname_split[fname_split.length - 1].replace(/\.\w+$/, "");

        svg_txt = svg_txt.replace(/<\?xml.*?>/, "");

        let tmp = document.createElement("template");
        tmp.innerHTML = svg_txt.trim();

        let svg_tag = tmp.content.firstElementChild;
        if (!svg_tag) return;
        let attr: Attr;

        if (id) svg_attributes["id"] = id;

        for (let a in svg_tag.attributes) {
            attr = svg_tag.attributes[a];

            if (
                a.match(/\d+/) &&
                attr?.name &&
                attr.name != "width" &&
                attr.name != "height" &&
                attr.name != "style"
            ) {
                svg_attributes[attr.name] = attr.value;
            }
        }

        const styleElement = svg_tag.querySelector("style");
        if (styleElement && styleElement.textContent) {
            styleElement.textContent += " ";
            styleElement.textContent = styleElement.textContent.replaceAll(
                /[^\d\w](\.[^{, ]+)/g,
                `$1-${fname}`
            );

            svg_tag.querySelectorAll("*").forEach((el) => {
                if (el.className != "") {
                    el.classList.forEach((cl) => {
                        el.classList.replace(cl, `${cl}-${fname}`);
                    });
                }
            });
        }

        // Remove any script tags for security
        const clean_content = sanitizeHTML(svg_tag.innerHTML);
        svg_inner_txt = clean_content;
        // tmp cleanup is handled by garbage collector
    };

    $effect(() => {
        const current_src = src;
        if (!current_src) return;

        const loadSvg = async () => {
            const resp = await fetch(current_src);
            appendSVG(await resp.text());
        };

        loadSvg();
    });
</script>

<svg {...svg_attributes} class={className} {width} {height} {style} data-src={src}>
    <!-- eslint-disable-next-line svelte/no-at-html-tags -->
    {@html svg_inner_txt}
</svg>
