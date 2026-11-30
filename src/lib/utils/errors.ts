import { browser } from "$app/environment";

export const dispatchError = (error: string) => {
    if (!browser) return;

    document.dispatchEvent(
        new CustomEvent("error", {
            detail: {
                message: error
            }
        })
    );
}