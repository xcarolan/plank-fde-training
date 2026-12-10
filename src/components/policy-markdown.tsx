import Link from "next/link";
import Markdown, { type Components } from "react-markdown";

// react-markdown builds React elements (no raw HTML), and the project has no
// typography plugin, so each element gets its styles here.
const components: Components = {
  h2: ({ children }) => (
    <h2 className="mt-8 mb-3 text-lg font-semibold">{children}</h2>
  ),
  h3: ({ children }) => <h3 className="mt-6 mb-2 font-semibold">{children}</h3>,
  p: ({ children }) => <p className="my-3 leading-7">{children}</p>,
  ul: ({ children }) => (
    <ul className="my-3 list-disc space-y-1 pl-6 leading-7">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="my-3 list-decimal space-y-1 pl-6 leading-7">{children}</ol>
  ),
  strong: ({ children }) => (
    <strong className="font-semibold">{children}</strong>
  ),
  a: ({ href = "", children }) =>
    // Links between policies stay in the app; anything else opens normally.
    // `//host/path` is another site, so it is not an in-app link.
    href.startsWith("/") && !href.startsWith("//") ? (
      <Link href={href} className="underline underline-offset-4">
        {children}
      </Link>
    ) : (
      <a href={href} className="underline underline-offset-4">
        {children}
      </a>
    ),
};

/** A policy's Markdown body, rendered as styled React elements. */
export function PolicyMarkdown({ children }: { children: string }) {
  return <Markdown components={components}>{children}</Markdown>;
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeZone: "UTC",
});

/** A policy's `updated` date, e.g. "2 November 2026". */
export function formatPolicyDate(date: Date) {
  return dateFormat.format(date);
}
