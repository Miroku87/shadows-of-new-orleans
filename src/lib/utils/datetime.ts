import { SERVER_TIMEZONE } from "$config/weather";
import type { ItalianDateTime } from "$lib/types/weather";


/**
 * Get the current date and hour in Italian timezone (Europe/Rome).
 * Returns a plain object to avoid ambiguity with Date's internal UTC representation.
 */
export const getItalianDateTime = (): ItalianDateTime => {
    const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: SERVER_TIMEZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        hour12: false,
    });
    const parts = formatter.formatToParts(new Date());
    const get = (type: Intl.DateTimeFormatPartTypes): number =>
        Number(parts.find(p => p.type === type)!.value);

    return { year: get('year'), month: get('month'), day: get('day'), hour: get('hour') };
};

/** Convert ItalianDateTime to a Date using UTC to avoid server timezone dependency */
export const italianDateTimeToDate = (dt: ItalianDateTime): Date => {
    const pad = (n: number): string => String(n).padStart(2, '0');
    return new Date(`${dt.year}-${pad(dt.month)}-${pad(dt.day)}T${pad(dt.hour)}:00:00Z`);
};

/** Format a Date as YYYY-MM-DD using UTC components */
export const getDateString = (date: Date): string => {
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export const getItalianDateString = (): string => {
    return getDateString(italianDateTimeToDate(getItalianDateTime()));
}

