import type { Project } from '../db';
import { Empty } from '../components/ui';

// GERÜST – wird von Auftrag N (ui-designer) umgesetzt. Default-Export und Props bleiben.
export default function ExpenseTab({ project: _project }: { project: Project }) {
  return <Empty icon="box" title="Auslagen" text="Folgt." />;
}
