import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  ChevronRight,
  Code2,
  Download,
  File,
  FilePlus,
  Folder,
  FolderPlus,
  Grid,
  Home,
  Image as ImageIcon,
  List,
  Pencil,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useOS } from '../../os/kernel';
import { formatBytes, parentPath } from '../../os/vfsCore';
import { vfs } from '../../os/vfsStorage';
import type { VFSNode } from '../../types/os';

export const FileManagerApp: React.FC<{ initialPath?: string }> = ({ initialPath }) => {
  const { currentUser, vfsVersion, openApp, notify } = useOS();
  const [cwd, setCwd] = useState<string>(initialPath || currentUser.homeDir);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [search, setSearch] = useState('');
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [newItemMode, setNewItemMode] = useState<'file' | 'dir' | null>(null);
  const [newItemName, setNewItemName] = useState('');
  const [renameTarget, setRenameTarget] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const zipInputRef = useRef<HTMLInputElement>(null);

  const entries = useMemo(() => {
    void vfsVersion;
    try {
      const list = vfs.engine.readdir(cwd);
      if (!search.trim()) return list;
      const q = search.toLowerCase();
      return list.filter((n) => n.name.toLowerCase().includes(q));
    } catch {
      return [];
    }
  }, [cwd, search, vfsVersion]);

  const breadcrumbs = useMemo(() => {
    const parts = cwd.split('/').filter(Boolean);
    const crumbs: Array<{ label: string; path: string }> = [{ label: '/', path: '/' }];
    let acc = '';
    for (const part of parts) {
      acc += '/' + part;
      crumbs.push({ label: part, path: acc });
    }
    return crumbs;
  }, [cwd]);

  const openNode = (node: VFSNode) => {
    if (node.type === 'dir') {
      setCwd(node.path);
      setSelectedPath(null);
      return;
    }
    if (node.name.endsWith('.md')) {
      openApp('notes', node.path);
    } else if (/\.(png|jpg|jpeg|svg|webp)$/i.test(node.name)) {
      openApp('paint', node.path);
    } else if (node.name.endsWith('.html')) {
      openApp('browser', `vfs://${node.path}`);
    } else {
      openApp('editor', node.path);
    }
  };

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newItemName.trim();
    if (!clean) return;
    const target = `${cwd === '/' ? '' : cwd}/${clean}`;
    try {
      if (newItemMode === 'dir') {
        vfs.engine.mkdir(target, false, currentUser.username);
      } else {
        vfs.engine.writeFile(target, '', currentUser.username);
      }
      vfs.notifyMutation();
      setNewItemMode(null);
      setNewItemName('');
    } catch (err) {
      notify('Operation Failed', (err as Error).message, 'error');
    }
  };

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget || !renameValue.trim()) return;
    const dest = `${parentPath(renameTarget) === '/' ? '' : parentPath(renameTarget)}/${renameValue.trim()}`;
    try {
      vfs.engine.mv(renameTarget, dest, currentUser.username);
      vfs.notifyMutation();
      setRenameTarget(null);
      setRenameValue('');
    } catch (err) {
      notify('Rename Failed', (err as Error).message, 'error');
    }
  };

  const handleDelete = (node: VFSNode) => {
    try {
      vfs.engine.rm(node.path, true);
      vfs.notifyMutation();
      if (selectedPath === node.path) setSelectedPath(null);
      notify('Deleted', `Removed ${node.name}`, 'info');
    } catch (err) {
      notify('Delete Failed', (err as Error).message, 'error');
    }
  };

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    for (const file of Array.from(files)) {
      const target = `${cwd === '/' ? '' : cwd}/${file.name}`;
      if (file.type.startsWith('image/') || file.type.startsWith('audio/')) {
        const dataUrl = await new Promise<string>((res) => {
          const reader = new FileReader();
          reader.onload = () => res(String(reader.result || ''));
          reader.readAsDataURL(file);
        });
        vfs.engine.writeFile(target, dataUrl, currentUser.username, 'dataurl');
      } else {
        const text = await file.text();
        vfs.engine.writeFile(target, text, currentUser.username, 'utf8');
      }
    }
    vfs.notifyMutation();
    notify('Files Uploaded', `Imported ${files.length} file(s) to ${cwd}`, 'success');
    e.target.value = '';
  };

  const handleDownloadNode = (node: VFSNode) => {
    if (node.type === 'dir') return;
    const a = document.createElement('a');
    if (node.encoding === 'dataurl' && node.content) {
      a.href = node.content;
    } else {
      const blob = new Blob([node.content ?? ''], { type: node.mimeType });
      a.href = URL.createObjectURL(blob);
    }
    a.download = node.name;
    a.click();
  };

  const handleExportZip = async () => {
    const blob = await vfs.exportZipBlob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aetheros-vfs-${new Date().toISOString().slice(0, 10)}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    notify('ZIP Exported', 'Complete virtual disk archived.', 'success');
  };

  const handleImportZip = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const count = await vfs.importZipFile(file, currentUser.username);
    notify('ZIP Restored', `Imported ${count} file(s) into disk.`, 'success');
    e.target.value = '';
  };

  const quickPlaces = [
    { label: 'Home', path: currentUser.homeDir, icon: <Home size={14} /> },
    { label: 'Documents', path: `${currentUser.homeDir}/Documents`, icon: <Folder size={14} /> },
    { label: 'Projects', path: `${currentUser.homeDir}/Projects`, icon: <Code2 size={14} /> },
    { label: 'Pictures', path: `${currentUser.homeDir}/Pictures`, icon: <ImageIcon size={14} /> },
    { label: 'Desktop', path: `${currentUser.homeDir}/Desktop`, icon: <Folder size={14} /> },
    { label: 'Root /', path: '/', icon: <Folder size={14} /> },
  ];

  const selectedNode = entries.find((e) => e.path === selectedPath) ?? null;

  return (
    <div className="flex h-full text-xs">
      {/* Sidebar */}
      <aside className="w-44 shrink-0 border-r border-slate-200 dark:border-white/10 p-3 flex flex-col justify-between bg-slate-50/70 dark:bg-slate-900/50">
        <div>
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 px-2 mb-2">
            Locations
          </div>
          <nav className="space-y-0.5">
            {quickPlaces.map((place) => (
              <button
                key={place.path}
                type="button"
                onClick={() => {
                  if (vfs.engine.exists(place.path)) setCwd(place.path);
                }}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left transition-colors ${
                  cwd === place.path
                    ? 'bg-blue-600 text-white font-medium'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10'
                }`}
              >
                {place.icon}
                <span className="truncate">{place.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-1.5">
          <div className="text-[11px] text-slate-500 dark:text-slate-400 px-1">
            Disk: {vfs.backend}
          </div>
          <button
            type="button"
            onClick={handleExportZip}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-200/80 dark:bg-white/10 hover:bg-blue-600 hover:text-white transition-colors"
          >
            <Archive size={13} />
            <span className="whitespace-nowrap">Export ZIP</span>
          </button>
          <button
            type="button"
            onClick={() => zipInputRef.current?.click()}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-200/80 dark:bg-white/10 hover:bg-blue-600 hover:text-white transition-colors"
          >
            <Upload size={13} />
            <span className="whitespace-nowrap">Import ZIP</span>
          </button>
          <input ref={zipInputRef} type="file" accept=".zip" onChange={handleImportZip} className="hidden" />
        </div>
      </aside>

      {/* Main Browser */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Toolbar */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 dark:border-white/10 flex-wrap">
          <div className="flex items-center gap-1 min-w-0 overflow-x-auto os-scroll">
            {breadcrumbs.map((b, i) => (
              <React.Fragment key={b.path}>
                {i > 0 && <ChevronRight size={12} className="text-slate-400 shrink-0" />}
                <button
                  type="button"
                  onClick={() => setCwd(b.path)}
                  className="px-1.5 py-0.5 rounded hover:bg-slate-200 dark:hover:bg-white/10 font-mono text-[11px] whitespace-nowrap"
                >
                  {b.label}
                </button>
              </React.Fragment>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <div className="relative">
              <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter..."
                className="w-32 pl-7 pr-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs focus:outline-none focus:border-blue-500"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setNewItemMode('file');
                setNewItemName('');
              }}
              aria-label="New File"
              title="New File"
              className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10"
            >
              <FilePlus size={14} />
            </button>
            <button
              type="button"
              onClick={() => {
                setNewItemMode('dir');
                setNewItemName('');
              }}
              aria-label="New Folder"
              title="New Folder"
              className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10"
            >
              <FolderPlus size={14} />
            </button>
            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              aria-label="Upload file from device"
              title="Upload File"
              className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10"
            >
              <Upload size={14} />
            </button>
            <input ref={uploadInputRef} type="file" multiple onChange={handleUploadFiles} className="hidden" />

            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'list' ? 'grid' : 'list'))}
              aria-label="Toggle view mode"
              className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10"
            >
              {viewMode === 'list' ? <Grid size={14} /> : <List size={14} />}
            </button>
          </div>
        </div>

        {/* Inline Creation Form */}
        {newItemMode && (
          <form onSubmit={handleCreateItem} className="flex items-center gap-2 px-3 py-2 bg-blue-500/10 border-b border-blue-500/20">
            <span className="font-medium">New {newItemMode === 'dir' ? 'Folder' : 'File'}:</span>
            <input
              type="text"
              autoFocus
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              placeholder={newItemMode === 'dir' ? 'folder-name' : 'script.py'}
              className="flex-1 px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/15 focus:outline-none"
            />
            <button type="submit" className="px-3 py-1 rounded bg-blue-600 text-white font-medium">
              Create
            </button>
            <button type="button" onClick={() => setNewItemMode(null)} className="px-2 py-1 rounded hover:bg-white/10">
              Cancel
            </button>
          </form>
        )}

        {/* Inline Rename Form */}
        {renameTarget && (
          <form onSubmit={handleRenameSubmit} className="flex items-center gap-2 px-3 py-2 bg-amber-500/10 border-b border-amber-500/20">
            <span className="font-medium">Rename to:</span>
            <input
              type="text"
              autoFocus
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="flex-1 px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/15 focus:outline-none"
            />
            <button type="submit" className="px-3 py-1 rounded bg-blue-600 text-white font-medium">
              Save
            </button>
            <button type="button" onClick={() => setRenameTarget(null)} className="px-2 py-1 rounded hover:bg-white/10">
              Cancel
            </button>
          </form>
        )}

        {/* Entries */}
        <div className="flex-1 overflow-y-auto os-scroll p-3">
          {entries.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-2">
              <Folder size={28} />
              <p>This folder is empty.</p>
            </div>
          ) : viewMode === 'list' ? (
            <div className="divide-y divide-slate-200/70 dark:divide-white/5">
              {entries.map((node) => (
                <div
                  key={node.path}
                  className={`flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg transition-colors ${
                    selectedPath === node.path
                      ? 'bg-blue-600/15'
                      : 'hover:bg-slate-100 dark:hover:bg-white/5'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedPath(node.path)}
                    onDoubleClick={() => openNode(node)}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                  >
                    {node.type === 'dir' ? (
                      <Folder size={16} className="text-sky-400 shrink-0" />
                    ) : (
                      <File size={16} className="text-slate-400 shrink-0" />
                    )}
                    <span className="font-medium truncate">{node.name}</span>
                  </button>

                  <div className="flex items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                    <span className="hidden sm:inline font-mono">{node.permissions}</span>
                    <span className="tabular-nums w-16 text-right">
                      {node.type === 'dir' ? '—' : formatBytes(node.size)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openNode(node)}
                        className="px-2 py-0.5 rounded bg-slate-200/70 dark:bg-white/10 hover:bg-blue-600 hover:text-white transition-colors"
                      >
                        Open
                      </button>
                      {node.type === 'file' && (
                        <button
                          type="button"
                          onClick={() => handleDownloadNode(node)}
                          aria-label={`Download ${node.name}`}
                          className="p-1 rounded hover:bg-slate-200 dark:hover:bg-white/10"
                        >
                          <Download size={12} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setRenameTarget(node.path);
                          setRenameValue(node.name);
                        }}
                        aria-label={`Rename ${node.name}`}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-white/10"
                      >
                        <Pencil size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(node)}
                        aria-label={`Delete ${node.name}`}
                        className="p-1 rounded hover:bg-rose-500/20 text-rose-400"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
              {entries.map((node) => (
                <button
                  key={node.path}
                  type="button"
                  onClick={() => openNode(node)}
                  className="flex flex-col items-center gap-1.5 p-3 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 border border-transparent hover:border-slate-200 dark:hover:border-white/10 text-center transition-colors"
                >
                  {node.type === 'dir' ? (
                    <Folder size={28} className="text-sky-400" />
                  ) : (
                    <File size={28} className="text-slate-400" />
                  )}
                  <span className="font-medium truncate w-full">{node.name}</span>
                  <span className="text-[10px] text-slate-400 tabular-nums">
                    {node.type === 'dir' ? 'Folder' : formatBytes(node.size)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Footer Status */}
        <div className="px-3 py-1.5 border-t border-slate-200 dark:border-white/10 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span className="tabular-nums">{entries.length} items</span>
          {selectedNode && (
            <span className="truncate">
              {selectedNode.path} · {selectedNode.mimeType}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
