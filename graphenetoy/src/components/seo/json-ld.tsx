// Structured data (schema.org) for search engines and AI answer engines. Server component:
// renders one JSON-LD <script>. "<" is escaped so catalogue text can never close the tag.

export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
