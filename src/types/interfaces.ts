export interface IdPromise {
    params: Promise<{ id: string }>
}

export interface Params {
    params: { id: string };
}

export type SlugPromise = {
    params: Promise<{ slug: string; }>;
};