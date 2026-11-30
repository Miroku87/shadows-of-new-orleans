// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-02-19
//


export class HTTPError extends Error {
    status: number;
    path: string | undefined;

    constructor(message: string, status: number, path?: string) {
        super(message);
        this.name = 'HTTPError'; // Give it a distinct name
        this.status = status;
        this.path = path;
    }
}