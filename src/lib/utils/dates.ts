export const getYearMonth = (date: Date): string => {
    return date.toISOString().replaceAll(/(\d{4}-\d{2}).*/g, "$1");
}

export const getInputDate = (date: Date | string): string => {
    const real_date = typeof date === "string" ? new Date(date) : date;

    const month = `${real_date.getMonth() + 1}`.padStart(2, "0")
    return `${real_date.getFullYear()}-${month}-${real_date.getDate()}`;
}

export const getInputTime = (date: Date | string): string => {
    const real_date = typeof date === "string" ? new Date(date) : date;

    const hours = `${real_date.getHours()}`.padStart(2, "0")
    const minutes = `${real_date.getMinutes()}`.padStart(2, "0")
    const seconds = `${real_date.getSeconds()}`.padStart(2, "0")
    return `${hours}:${minutes}:${seconds}`;
}

/**
 * Calculates the age from a birthdate
 */
export const calculateAge = (birthdate: Date | string): number => {
    const birthdate_date = typeof birthdate === "string" ? new Date(birthdate) : birthdate;
    const today = new Date();
    let age = today.getFullYear() - birthdate_date.getFullYear();
    const month_diff = today.getMonth() - birthdate_date.getMonth();

    if (month_diff < 0 || (month_diff === 0 && today.getDate() < birthdate_date.getDate())) {
        age--;
    }

    return age;
}

/**
 * Formats date for display in Italian format
 */
export const formatDate = (date: Date): string => {
    return date.toLocaleDateString("it-IT", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
    });
};

/**
 * Converts an ISO string to datetime-local input format (YYYY-MM-DDTHH:MM, local timezone)
 */
export const toDatetimeLocal = (iso_string: string): string => {
    const date = new Date(iso_string);
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 16);
};

/**
 * Returns the current datetime formatted for datetime-local input (YYYY-MM-DDTHH:MM)
 */
export const getNowDatetimeLocal = (): string => {
    return toDatetimeLocal(new Date().toISOString());
};

/**
 * Formats date and time for display in Italian format (e.g. "01/03/2026 alle 14:30")
 */
export const formatDateTimeIT = (date: Date | string): string => {
    const real_date = typeof date === "string" ? new Date(date) : date;
    const date_str = real_date.toLocaleDateString("it-IT");
    const time_str = real_date.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
    return `${date_str} alle ${time_str}`;
};