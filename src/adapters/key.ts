/** Where the browser keeps this. A branch published under a path of the site shares its storage: it keeps its own sky, and never touches the real one. */
export const keyOf = (name: string) => `${/branches\/.*/.exec(import.meta.env.BASE_URL) ?? ""}constellation:${name}`;
