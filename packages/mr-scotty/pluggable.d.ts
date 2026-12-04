// `@plone/layout` publishes `Pluggable` as plain JavaScript without types,
// and TypeScript doesn't read the types of JavaScript in `node_modules`.
// This declares the part Mr. Scotty uses.
declare module '@plone/layout/components/Pluggable' {
  export function Plug(props: {
    pluggable: string;
    id: string;
    dependencies?: import('react').DependencyList;
    children?:
      | import('react').ReactNode
      | ((args: Record<string, unknown>) => import('react').ReactNode);
    [option: string]: unknown;
  }): null;
}
