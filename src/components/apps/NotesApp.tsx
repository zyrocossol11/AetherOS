import React, { useEffect, useMemo, useState } from 'react';
import { marked } from 'marked';
import { FilePlus, Save, Search, Trash2 } from 'lucide-react';
import { useOS } from '../../os/kernel';
import { vfs } from '../../os/vfsStorage';

function sanitizeBasicHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+="[^"]*"/gi, '')
    .replace(/\son\w+='[^']*'/gi, '');
}

export const NotesApp: React.FC<{ initialFile?: string }> = ({ initialFile }) => {
  const { currentUser, vfsVersion, notify } = useOS();
  const notesDir = `${currentUser.homeDir}/Documents/Notes`;
  const [search, setSearch] = useState('');
  const [selectedPath, setSelectedPath] = useState<string>(initialFile || '');
  const [content, setContent] = useState('');
  const [viewMode, setViewMode] = useState<'split' | 'edit' | 'preview'>('split');

  const notes = useMemo(() => {
    void vfsVersion;
    vfs.engine.ensureDir(notesDir, currentUser.username);
    return vfs.engine
      .listAllFiles()
      .filter((f) => f.name.endsWith('.md'))
      .filter((f) => !search.trim() || f.name.toLowerCase().includes(search.toLowerCase()))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [notesDir, currentUser.username, search, vfsVersion]);

  useEffect(() => {
    if (!selectedPath && notes.length > 0) {
      setSelectedPath(notes[0].path);
    }
  }, [notes, selectedPath]);

  useEffect(() => {
    if (!selectedPath) {
      setContent('');
      return;
    }
    try {
      setContent(vfs.engine.readText(selectedPath));
    } catch {
      setContent('');
    }
  }, [selectedPath]);

  const renderedHtml = useMemo(() => {
    const raw = marked.parse(content || '', { async: false }) as string;
    return sanitizeBasicHtml(raw);
  }, [content]);

  const handleSave = () => {
    if (!selectedPath) return;
    vfs.engine.writeFile(selectedPath, content, currentUser.username);
    vfs.notifyMutation();
    notify('Note Saved', selectedPath.split('/').pop() || 'Note saved', 'success');
  };

  const handleCreateNote = () => {
    const name = `Note_${new Date().toISOString().slice(11, 19).replace(/:/g, '')}.md`;
    const path = `${notesDir}/${name}`;
    const starter = `# ${name.replace('.md', '')}\n\nStart writing in Markdown...\n`;
    vfs.engine.writeFile(path, starter, currentUser.username);
    vfs.notifyMutation();
    setSelectedPath(path);
    setContent(starter);
  };

  const handleDeleteNote = (path: string) => {
    vfs.engine.rm(path);
    vfs.notifyMutation();
    if (selectedPath === path) {
      setSelectedPath('');
    }
  };

  return (
    <div className="flex h-full text-xs">
      {/* Notes List */}
      <aside className="w-52 shrink-0 border-r border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-slate-900/50 flex flex-col">
        <div className="p-2.5 border-b border-slate-200 dark:border-white/10 flex items-center gap-1.5">
          <div className="relative flex-1">
            <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes..."
              className="w-full pl-6 pr-2 py-1 rounded-md bg-white dark:bg-slate-950 border border-slate-200 dark:border-white/10 text-xs focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleCreateNote}
            aria-label="New Note"
            className="p-1.5 rounded-md bg-blue-600 text-white hover:bg-blue-500"
          >
            <FilePlus size={13} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto os-scroll p-1.5 space-y-0.5">
          {notes.length === 0 ? (
            <div className="p-4 text-center text-slate-400">No Markdown notes found.</div>
          ) : (
            notes.map((n) => (
              <div
                key={n.path}
                className={`group flex items-center justify-between gap-1 px-2.5 py-2 rounded-lg transition-colors ${
                  selectedPath === n.path
                    ? 'bg-blue-600 text-white'
                    : 'hover:bg-slate-200/70 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedPath(n.path)}
                  className="flex-1 text-left truncate font-medium"
                >
                  {n.name.replace(/\.md$/, '')}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteNote(n.path)}
                  aria-label={`Delete ${n.name}`}
                  className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-rose-500/20"
                >
                  <Trash2 size={11} />
                </button>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Editor + Preview */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 dark:border-white/10">
          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {selectedPath || 'Select or create a note'}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-200/70 dark:bg-white/10">
              {(['edit', 'split', 'preview'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setViewMode(m)}
                  className={`px-2 py-0.5 rounded-md capitalize ${
                    viewMode === m ? 'bg-white dark:bg-slate-800 shadow-sm font-medium' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleSave}
              disabled={!selectedPath}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium disabled:opacity-40"
            >
              <Save size={12} />
              <span>Save</span>
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 flex">
          {(viewMode === 'edit' || viewMode === 'split') && (
            <textarea
              aria-label="Markdown editor"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className={`h-full p-4 bg-transparent font-mono text-xs leading-relaxed resize-none focus:outline-none os-scroll ${
                viewMode === 'split' ? 'w-1/2 border-r border-slate-200 dark:border-white/10' : 'w-full'
              }`}
              placeholder="Write Markdown here..."
            />
          )}
          {(viewMode === 'preview' || viewMode === 'split') && (
            <div
              className={`h-full p-4 overflow-y-auto os-scroll prose prose-sm dark:prose-invert max-w-none [&_h1]:text-lg [&_h1]:font-bold [&_h1]:mb-2 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:mt-4 [&_h2]:mb-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_code]:font-mono [&_code]:bg-slate-200/60 [&_code]:dark:bg-white/10 [&_code]:px-1 [&_code]:rounded ${
                viewMode === 'split' ? 'w-1/2' : 'w-full'
              }`}
              dangerouslySetInnerHTML={{ __html: renderedHtml }}
            />
          )}
        </div>
      </div>
    </div>
  );
};
