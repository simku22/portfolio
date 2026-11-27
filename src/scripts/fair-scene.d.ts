/**
 * Draws the 1962 fairgrounds model into the canvas inside `host`.
 * Pass `built` to start with the Needle already standing instead of playing its construction.
 * Returns a function that stops the model and releases the GPU.
 */
export function mount(host: HTMLElement, built?: boolean): () => void;
