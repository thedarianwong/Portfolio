// Lazy story loader (m2-c-content). The markdown files are bundled as raw strings in their own chunk, so
// they stay out of the entry graph. The prerender never imports this file; it reads content/ itself.
const files = import.meta.glob('../../content/*.md', { query: '?raw', import: 'default' }) as Record<
  string,
  () => Promise<string>
>;

/** The markdown for one exhibit id, or null when there is no content/<id>.md. */
export async function loadStory(id: string): Promise<string | null> {
  const load = files[`../../content/${id}.md`];
  return load ? load() : null;
}
