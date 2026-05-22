import { useState, useEffect, useRef, DragEvent, ChangeEvent } from 'react';
import {
  Upload, Link2, Trash2, Calendar, Download, Copy, Check,
  Cloud, X, Clock, ExternalLink, Search
} from 'lucide-react';
import { supabase, SharedFile } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatBytes, formatDate, isExpired } from '../lib/utils';
import FileIcon from '../components/FileIcon';

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

export default function DashboardPage() {
  const { user } = useAuth();
  const [files, setFiles] = useState<SharedFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [expiryMap, setExpiryMap] = useState<Record<string, string>>({});
  const [showExpiryFor, setShowExpiryFor] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user) loadFiles();
  }, [user]);

  async function loadFiles() {
    setLoading(true);
    const { data, error } = await supabase
      .from('shared_files')
      .select('*')
      .eq('user_id', user!.id)
      .order('created_at', { ascending: false });
    if (!error) setFiles(data ?? []);
    setLoading(false);
  }

  async function handleUpload(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const file = fileList[0];

    if (file.size > MAX_FILE_SIZE) {
      setError(`File is too large. Maximum size is ${formatBytes(MAX_FILE_SIZE)}.`);
      return;
    }

    setError('');
    setUploading(true);
    setUploadProgress(10);

    try {
      const ext = file.name.split('.').pop();
      const storagePath = `${user!.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

      setUploadProgress(30);
      const { error: storageError } = await supabase.storage
        .from('shared-files')
        .upload(storagePath, file, { cacheControl: '3600', upsert: false });

      if (storageError) throw storageError;

      setUploadProgress(70);
      const { error: dbError } = await supabase.from('shared_files').insert({
        user_id: user!.id,
        filename: file.name,
        storage_path: storagePath,
        file_size: file.size,
        mime_type: file.type || 'application/octet-stream',
      });

      if (dbError) throw dbError;

      setUploadProgress(100);
      await loadFiles();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setTimeout(() => { setUploading(false); setUploadProgress(0); }, 500);
    }
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragOver(false);
    handleUpload(e.dataTransfer.files);
  }

  function onFileChange(e: ChangeEvent<HTMLInputElement>) {
    handleUpload(e.target.files);
    e.target.value = '';
  }

  function shareUrl(token: string) {
    return `${window.location.origin}/share/${token}`;
  }

  async function copyLink(file: SharedFile) {
    await navigator.clipboard.writeText(shareUrl(file.share_token));
    setCopiedId(file.id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  async function deleteFile(file: SharedFile) {
    if (!confirm(`Delete "${file.filename}"? This cannot be undone.`)) return;

    await supabase.storage.from('shared-files').remove([file.storage_path]);
    await supabase.from('shared_files').delete().eq('id', file.id);
    setFiles((prev) => prev.filter((f) => f.id !== file.id));
  }

  async function setExpiry(fileId: string, expiryDate: string) {
    const expiresAt = expiryDate ? new Date(expiryDate).toISOString() : null;
    const { error } = await supabase
      .from('shared_files')
      .update({ expires_at: expiresAt })
      .eq('id', fileId);
    if (!error) {
      setFiles((prev) => prev.map((f) => f.id === fileId ? { ...f, expires_at: expiresAt } : f));
      setShowExpiryFor(null);
      setExpiryMap((prev) => ({ ...prev, [fileId]: '' }));
    }
  }

  const filtered = files.filter((f) =>
    f.filename.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Upload zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`relative border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all duration-200 mb-8 ${
          dragOver
            ? 'border-sky-400 bg-sky-500/10'
            : 'border-slate-700 hover:border-slate-500 bg-slate-800/40 hover:bg-slate-800/60'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={onFileChange}
          accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip,.rar,.mp4,.mp3"
        />

        {uploading ? (
          <div className="space-y-4">
            <div className="w-16 h-16 bg-sky-500/20 rounded-2xl flex items-center justify-center mx-auto">
              <Cloud size={28} className="text-sky-400 animate-bounce" />
            </div>
            <div>
              <p className="text-white font-medium">Uploading...</p>
              <div className="w-48 h-1.5 bg-slate-700 rounded-full mt-3 mx-auto overflow-hidden">
                <div
                  className="h-full bg-sky-500 rounded-full transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 transition-colors ${dragOver ? 'bg-sky-500/20' : 'bg-slate-700/60'}`}>
              <Upload size={28} className={dragOver ? 'text-sky-400' : 'text-slate-400'} />
            </div>
            <p className="text-white font-semibold text-lg mb-1">
              {dragOver ? 'Drop file to upload' : 'Upload a file'}
            </p>
            <p className="text-slate-400 text-sm">
              Drag & drop or click to browse · Max 50 MB
            </p>
            <p className="text-slate-500 text-xs mt-2">
              Images, PDFs, Documents, Videos, Audio, Archives
            </p>
          </>
        )}
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-red-400 text-sm flex items-center gap-2 mb-6">
          <X size={16} />
          {error}
          <button onClick={() => setError('')} className="ml-auto text-red-400/60 hover:text-red-400">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Files list */}
      <div className="bg-slate-800/40 rounded-2xl border border-slate-700/50 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700/50">
          <h2 className="text-white font-semibold">
            Your Files
            {files.length > 0 && (
              <span className="ml-2 bg-slate-700 text-slate-300 text-xs px-2 py-0.5 rounded-full">{files.length}</span>
            )}
          </h2>
          {files.length > 0 && (
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search files..."
                className="bg-slate-900/60 border border-slate-600 text-white placeholder-slate-500 rounded-lg pl-9 pr-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-sky-500 w-48"
              />
            </div>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <span className="w-8 h-8 border-2 border-slate-600 border-t-sky-500 rounded-full animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-16 h-16 bg-slate-700/60 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Cloud size={28} className="text-slate-500" />
            </div>
            <p className="text-slate-400 font-medium">
              {search ? 'No files match your search' : 'No files uploaded yet'}
            </p>
            <p className="text-slate-500 text-sm mt-1">Upload a file above to get started</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-700/50">
            {filtered.map((file) => {
              const expired = isExpired(file.expires_at);
              return (
                <li key={file.id} className={`px-6 py-4 hover:bg-slate-700/20 transition-colors ${expired ? 'opacity-60' : ''}`}>
                  <div className="flex items-start gap-4">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                      expired ? 'bg-slate-700' :
                      file.mime_type.startsWith('image/') ? 'bg-sky-500/20' :
                      file.mime_type === 'application/pdf' ? 'bg-red-500/20' :
                      'bg-emerald-500/20'
                    }`}>
                      <FileIcon
                        mimeType={file.mime_type}
                        size={18}
                        className={expired ? 'text-slate-500' :
                          file.mime_type.startsWith('image/') ? 'text-sky-400' :
                          file.mime_type === 'application/pdf' ? 'text-red-400' :
                          'text-emerald-400'
                        }
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-white font-medium text-sm truncate max-w-xs">{file.filename}</span>
                        {expired && (
                          <span className="bg-red-500/20 text-red-400 text-xs px-2 py-0.5 rounded-full border border-red-500/30 flex items-center gap-1">
                            <Clock size={10} />
                            Expired
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-xs text-slate-400 flex-wrap">
                        <span>{formatBytes(file.file_size)}</span>
                        <span>·</span>
                        <span>{formatDate(file.created_at)}</span>
                        <span>·</span>
                        <span className="flex items-center gap-1">
                          <Download size={11} />
                          {file.download_count} downloads
                        </span>
                        {file.expires_at && !expired && (
                          <>
                            <span>·</span>
                            <span className="flex items-center gap-1 text-amber-400">
                              <Calendar size={11} />
                              Expires {formatDate(file.expires_at)}
                            </span>
                          </>
                        )}
                      </div>

                      {/* Expiry editor */}
                      {showExpiryFor === file.id && (
                        <div className="mt-3 flex items-center gap-2">
                          <input
                            type="datetime-local"
                            value={expiryMap[file.id] || ''}
                            onChange={(e) => setExpiryMap((prev) => ({ ...prev, [file.id]: e.target.value }))}
                            className="bg-slate-900 border border-slate-600 text-white text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-sky-500"
                          />
                          <button
                            onClick={() => setExpiry(file.id, expiryMap[file.id] || '')}
                            className="bg-sky-500 hover:bg-sky-400 text-white text-xs px-3 py-1.5 rounded-lg transition-colors"
                          >
                            Save
                          </button>
                          {file.expires_at && (
                            <button
                              onClick={() => setExpiry(file.id, '')}
                              className="text-slate-400 hover:text-red-400 text-xs px-3 py-1.5 rounded-lg border border-slate-600 hover:border-red-500/30 transition-colors"
                            >
                              Remove expiry
                            </button>
                          )}
                          <button
                            onClick={() => setShowExpiryFor(null)}
                            className="text-slate-500 hover:text-slate-300"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <a
                        href={shareUrl(file.share_token)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg text-slate-400 hover:text-sky-400 hover:bg-sky-500/10 transition-all"
                        title="Open share link"
                      >
                        <ExternalLink size={16} />
                      </a>
                      <button
                        onClick={() => copyLink(file)}
                        className="p-2 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-emerald-500/10 transition-all"
                        title="Copy link"
                      >
                        {copiedId === file.id ? (
                          <Check size={16} className="text-emerald-400" />
                        ) : (
                          <Copy size={16} />
                        )}
                      </button>
                      <button
                        onClick={() => setShowExpiryFor(showExpiryFor === file.id ? null : file.id)}
                        className={`p-2 rounded-lg transition-all ${
                          showExpiryFor === file.id
                            ? 'text-amber-400 bg-amber-500/10'
                            : 'text-slate-400 hover:text-amber-400 hover:bg-amber-500/10'
                        }`}
                        title="Set expiry"
                      >
                        <Calendar size={16} />
                      </button>
                      <button
                        onClick={() => deleteFile(file)}
                        className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-all"
                        title="Delete file"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  {/* Share link row */}
                  {!expired && (
                    <div className="mt-3 ml-14 flex items-center gap-2">
                      <div className="flex-1 bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-1.5 flex items-center gap-2 min-w-0">
                        <Link2 size={12} className="text-slate-500 flex-shrink-0" />
                        <span className="text-slate-400 text-xs truncate font-mono">
                          {shareUrl(file.share_token)}
                        </span>
                      </div>
                      <button
                        onClick={() => copyLink(file)}
                        className="text-xs text-sky-400 hover:text-sky-300 flex items-center gap-1 flex-shrink-0 transition-colors"
                      >
                        {copiedId === file.id ? (
                          <><Check size={12} /> Copied</>
                        ) : (
                          <><Copy size={12} /> Copy</>
                        )}
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
