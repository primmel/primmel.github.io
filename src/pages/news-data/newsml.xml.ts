// NewsML-G2 (IPTC 2.35) projection of published site content.
import { getCollection } from 'astro:content';
import { execSync } from 'node:child_process';
import type { APIRoute } from 'astro';
import { COLLECTIONS } from '../../lib/collections';
import { makeExcerpt } from '../../lib/reading-time';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getGitIsoDate(collection: string, id: string): string {
  const filePath = `src/content/${collection}/${id}.md`;
  try {
    const ts = execSync(`git log -1 --format=%ct -- "${filePath}"`, { encoding: 'utf8' }).trim();
    const num = Number.parseInt(ts, 10);
    if (!Number.isNaN(num) && num > 0) {
      return new Date(num * 1000).toISOString();
    }
  } catch {
    // git not available or file untracked — fall through to default
  }
  return '2026-01-01T00:00:00.000Z';
}

export const GET: APIRoute = async () => {
  const docs = await getCollection(COLLECTIONS.docs);
  const arch = await getCollection(COLLECTIONS.architecture);
  const examples = await getCollection(COLLECTIONS.examples);
  const entries = [...docs, ...arch, ...examples].filter((e) => e.id !== 'index');

  const items = entries.slice(0, 100).map((entry) => {
    const isoDate = getGitIsoDate(entry.collection, entry.id);
    const urn = `urn:primmel:${entry.collection}:${entry.id}`;
    const excerpt = entry.body ? makeExcerpt(entry.body) : '';
    return `    <newsItem xml:lang="en" standard="NewsML-G2" standardversion="2.35" conformance="power" guid="${escapeXml(urn)}" version="1">
      <itemMeta>
        <itemClass qcode="ninat:text"/>
        <provider qcode="nprov:ribose">
          <name>Ribose</name>
        </provider>
        <versionCreated>${isoDate}</versionCreated>
      </itemMeta>
      <contentMeta>
        <contentCreated>${isoDate}</contentCreated>
        <headline>${escapeXml(entry.data.title)}</headline>
        ${excerpt ? `<description>${escapeXml(excerpt)}</description>` : '<description/>'}
        <by>Ribose</by>
      </contentMeta>
    </newsItem>`;
  });

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<newsMessage xmlns="http://iptc.org/std/nar/2006-10-01/">
  <header>
    <sent>${new Date().toISOString()}</sent>
    <sender>Ribose</sender>
  </header>
  <itemSet>
${items.join('\n')}
  </itemSet>
</newsMessage>
`;

  return new Response(body, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
