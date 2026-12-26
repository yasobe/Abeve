import { project } from '@/project/content';
import { Frame, SourceLine } from '@/project/frame';
import { GlossarySearch } from '@/project/glossary-search';
import { adminTitle, requireAdmin } from '@/server/admin';

export const dynamic = 'force-dynamic';
export const generateMetadata = () => adminTitle('learn.glossary');

export default async function GlossaryPage() {
  await requireAdmin();
  return (
    <Frame area="learn" path="/learn/glossary" title="learn.glossary">
      <GlossarySearch words={project.glossary} />
      <SourceLine of={project.sources.glossary} />
    </Frame>
  );
}
