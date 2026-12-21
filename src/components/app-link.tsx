// eslint-disable-next-line no-restricted-imports -- AppLink wraps Link for the whole app
import Link from "next/link";
import { type ComponentProps } from "react";

/**
 * Link to a page of the app, without prefetch. Every page is dynamic and has no
 * loading.js, so a prefetch fetched only the shell (running the layout and its session
 * check) and the click loaded the page anyway. Links in view were prefetched on every
 * page load and again after each router.refresh(); a table of stock links started dozens
 * of server renders at once.
 */
export function AppLink(props: Omit<ComponentProps<typeof Link>, "prefetch">) {
  return <Link {...props} prefetch={false} />;
}
