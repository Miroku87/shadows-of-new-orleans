// Project : gm-ai-companion
//
// Author(s): Andrea Silvestri
//
// Date: 2025-03-03
//

import { translateRace, translateSubRace } from "./character";

export const capitalize = (str: string) => (str && str.charAt(0).toUpperCase() + str.slice(1)) || "";

export const sanitizeHTML = (html_str: string): string => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html_str, 'text/html');

    doc.querySelectorAll("iframe").forEach((e) => e.remove());
    doc.querySelectorAll("script").forEach((e) => e.remove());
    doc.querySelectorAll("style").forEach((e) => e.remove());
    doc.querySelectorAll("href").forEach((e) => e.remove());
    doc.querySelectorAll("a").forEach((e) => e.remove());

    // Remove all inline event handlers from all elements
    doc.querySelectorAll("*").forEach((element) => {
        // Get all attributes
        const attributes = Array.from(element.attributes);
        attributes.forEach((attr) => {
            // Remove any attribute that starts with "on" (onclick, onload, onerror, etc.)
            if (attr.name.toLowerCase().startsWith("on")) {
                element.removeAttribute(attr.name);
            }
        });
    });

    let str = doc.querySelector("html")?.innerHTML || '';
    str = str.replace(/<\/?head>/gi, "");
    str = str.replace(/<\/?body>/gi, "");
    str = str.replace(/<video/gi, "<video muted");
    str = str.replace(/<audio/gi, "<audio controls");
    str = str.replace(/(<audio.*?)autoplay(?:=(?:["'].*?['"]|\w+))?(.*?>)/gi, "$1$2");
    // Additional regex-based cleanup for any remaining inline event handlers
    // str = str.replace(/\s+on\w+\s*=\s*["'][^"']*["']/gi, "");
    // str = str.replace(/\s+on\w+\s*=\s*[^\s>]*/gi, "");

    return str;
}

export const removeHTML = (html_str: string): string => {
    html_str = html_str.replace(/</gi, "&lt;");
    html_str = html_str.replace(/>/gi, "&gt;");

    return html_str;
}

export const translateRequirement = (str: string): string => {
    const tmp_str = str.trim();
    const ability_num_matches = tmp_str.match(/^(\d+)\s+(\w+)\s+abilit(?:y|ies)$/i);

    if (ability_num_matches) {
        let translated_race = translateRace(ability_num_matches[2]);
        if (translated_race === ability_num_matches[2])
            translated_race = translateSubRace(ability_num_matches[2])

        if (translated_race === ability_num_matches[2])
            return str;

        return `${ability_num_matches[1]} abilità da ${capitalize(translated_race)}`;
    }

    return tmp_str;
}

/**
 * Truncates a string to a maximum length with ellipsis
 */
export const truncateString = (str: string, max_length: number): string => {
    if (str.length <= max_length) return str;
    return str.slice(0, max_length - 3) + "...";
};

/**
 * Formats last message preview with sender name
 */
export const formatLastMessagePreview = (
    sender_name: string,
    message: string,
    max_length: number = 50
): string => {
    const preview = `${sender_name}: ${message}`;
    return truncateString(preview, max_length);
};

/**
 * Formats participants list for display
 */
export const formatParticipantsList = (
    participants: Array<{ name: string }>,
    max_length: number = 50
): string => {
    const names = participants.map(p => p.name).join(", ");
    return truncateString(names, max_length);
};
/**
 * Normalizes text for loose comparisons: lowercase, no diacritics, straight apostrophes, single spaces
 */
export const normalizeForSearch = (str: string): string => {
    return str
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/[‘’]/g, "'")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();
};
