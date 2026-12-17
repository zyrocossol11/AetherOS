import JSZip from 'jszip';
import type { VFSNode } from '../types/os';
import { createInitialNodes, normalizePath, VFSEngine } from './vfsCore';

const DB_NAME = 'aether_os_storage_v1';
const DB_VERSION = 1;
const STORE_VFS = 'vfs_snapshot';
const STORE_KV = 'kv_store';
const OPFS_SNAPSHOT_FILE = 'aether_vfs_disk.json';

export type StorageBackendLabel = 'OPFS + IndexedDB' | 'IndexedDB';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_VFS)) {
        db.createObjectStore(STORE_VFS);
      }
      if (!db.objectStoreNames.contains(STORE_KV)) {
        db.createObjectStore(STORE_KV);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet<T>(storeName: string, key: string): Promise<T | undefined> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

async function idbSet<T>(storeName: string, key: string, value: T): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function readFromOPFS(): Promise<Record<string, VFSNode> | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.getDirectory) {
    return null;
  }
  try {
    const root = await navigator.storage.getDirectory();
    const fileHandle = await root.getFileHandle(OPFS_SNAPSHOT_FILE);
    const file = await fileHandle.getFile();
    const text = await file.text();
    if (!text) return null;
    const parsed = JSON.parse(text) as Record<string, VFSNode>;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

async function writeToOPFS(nodes: Record<string, VFSNode>): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.getDirectory) {
    return false;
  }
  try {
    const root = await navigator.storage.getDirectory();
    const fileHandle = await root.getFileHandle(OPFS_SNAPSHOT_FILE, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(JSON.stringify(nodes));
    await writable.close();
    return true;
  } catch {
    return false;
  }
}

export class PersistentVFS {
  public readonly engine: VFSEngine;
  public backend: StorageBackendLabel = 'IndexedDB';
  private listeners = new Set<() => void>();
  private channel: BroadcastChannel | null = null;
  private persistTimer: number | null = null;

  constructor() {
    this.engine = new VFSEngine();
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel('aether-vfs-sync');
      this.channel.onmessage = (ev) => {
        if (ev.data?.type === 'vfs-updated' && ev.data?.nodes) {
          this.engine.loadSnapshot(ev.data.nodes);
          this.emit();
        }
      };
    }
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit(): void {
    for (const fn of this.listeners) {
      fn();
    }
  }

  public async init(): Promise<void> {
    try {
      const opfsNodes = await readFromOPFS();
      if (opfsNodes && Object.keys(opfsNodes).length > 0) {
        this.engine.loadSnapshot(opfsNodes);
        this.backend = 'OPFS + IndexedDB';
        await idbSet(STORE_VFS, 'root_nodes', opfsNodes).catch(() => {});
        this.emit();
        return;
      }

      const idbNodes = await idbGet<Record<string, VFSNode>>(STORE_VFS, 'root_nodes').catch(() => undefined);
      if (idbNodes && Object.keys(idbNodes).length > 0) {
        this.engine.loadSnapshot(idbNodes);
        const opfsOk = await writeToOPFS(idbNodes);
        this.backend = opfsOk ? 'OPFS + IndexedDB' : 'IndexedDB';
        this.emit();
        return;
      }

      const seeded = createInitialNodes();
      this.engine.loadSnapshot(seeded);
      await this.flush();
    } catch {
      const seeded = createInitialNodes();
      this.engine.loadSnapshot(seeded);
      this.emit();
    }
  }

  public notifyMutation(): void {
    this.emit();
    if (this.persistTimer !== null) {
      window.clearTimeout(this.persistTimer);
    }
    this.persistTimer = window.setTimeout(() => {
      void this.flush();
    }, 120);
  }

  public async flush(): Promise<void> {
    const snap = this.engine.snapshot();
    const opfsOk = await writeToOPFS(snap);
    this.backend = opfsOk ? 'OPFS + IndexedDB' : 'IndexedDB';
    await idbSet(STORE_VFS, 'root_nodes', snap).catch(() => {});
    this.channel?.postMessage({ type: 'vfs-updated', nodes: snap });
  }

  public async resetDisk(): Promise<void> {
    const seeded = createInitialNodes();
    this.engine.loadSnapshot(seeded);
    await this.flush();
    this.emit();
  }

  public async exportZipBlob(): Promise<Blob> {
    const zip = new JSZip();
    const snap = this.engine.snapshot();
    for (const node of Object.values(snap)) {
      const rel = node.path.replace(/^\/+/, '');
      if (!rel) continue;
      if (node.type === 'dir') {
        zip.folder(rel);
      } else {
        const content = node.content ?? '';
        if (node.encoding === 'dataurl' && content.includes(',')) {
          const b64 = content.slice(content.indexOf(',') + 1);
          zip.file(rel, b64, { base64: true });
        } else {
          zip.file(rel, content);
        }
      }
    }
    return await zip.generateAsync({ type: 'blob' });
  }

  public async importZipFile(file: File, owner = 'alex'): Promise<number> {
    const zip = await JSZip.loadAsync(file);
    let count = 0;
    const entries = Object.values(zip.files);
    for (const entry of entries) {
      const targetPath = normalizePath('/' + entry.name);
      if (targetPath === '/') continue;
      if (entry.dir) {
        this.engine.ensureDir(targetPath, owner);
      } else {
        const ext = targetPath.split('.').pop()?.toLowerCase() || '';
        const isBinary = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'wav', 'mp3', 'ogg', 'pdf', 'zip'].includes(ext);
        if (isBinary) {
          const b64 = await entry.async('base64');
          const mime = ext === 'png' ? 'image/png' : ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : 'application/octet-stream';
          this.engine.writeFile(targetPath, `data:${mime};base64,${b64}`, owner, 'dataurl');
        } else {
          const text = await entry.async('string');
          this.engine.writeFile(targetPath, text, owner, 'utf8');
        }
        count++;
      }
    }
    await this.flush();
    this.emit();
    return count;
  }

  public async getKV<T>(key: string): Promise<T | undefined> {
    try {
      return await idbGet<T>(STORE_KV, key);
    } catch {
      const raw = localStorage.getItem(`aether_kv_${key}`);
      return raw ? (JSON.parse(raw) as T) : undefined;
    }
  }

  public async setKV<T>(key: string, value: T): Promise<void> {
    try {
      await idbSet(STORE_KV, key, value);
    } catch {
      localStorage.setItem(`aether_kv_${key}`, JSON.stringify(value));
    }
  }
}

export const vfs = new PersistentVFS();
