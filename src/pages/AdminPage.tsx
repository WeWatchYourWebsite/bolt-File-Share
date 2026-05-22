import { useEffect, useState } from 'react';
import { Trash2, Search, Shield, Download, Calendar, Users, HardDrive, FileUp } from 'lucide-react';
import { supabase, SharedFile } from '../lib/supabase';
import { formatBytes, formatDate, isExpired } from '../lib/utils';
import FileIcon from '../components/FileIcon';

type FileWithProfile = SharedFile & {
  profiles: { email: string };
};

export default function AdminPage() {
  const [files, setFiles] = useState<FileWithProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    loadAllFiles();
  }, []);

  async function loadAllFiles() {
    setLoading(true);
    const { data, error } = await supabase
      .from('shared_files')
      .select('*, profiles(email)')
      .order('created_at', { ascending: false });

    if (!error) setFiles((data as FileWithProfile[]) ?? []);
    setLoading(false);
  }

  async function deleteFile(file: FileWithProfile) {
    if (!confirm(`Delete "${file.filename}" uploaded by ${file.profiles?.email}? This cannot be undone.`)) return;

    setDeletingId(file.id);
    await supabase.storage.from('shared-files').remove([file.storage_path]);
    await supabase.from('shared_files').delete().eq('id', file.id);
    setFiles((prev) => prev.filter((f) => f.id !== file.id));
    setDeletingId(null);
  }

  const filtered = files.filter(
    (f) =>
      f.filename.toLowerCase().includes(search.toLowerCase()) ||
      f.profiles?.email?.toLowerCase().includes(search.toLowerCase())
  );

  const totalSize = files.reduce((sum, f) => sum + f.file_size, 0);
  const totalDownloads = files.reduce((sum, f) => sum + f.download_count, 0);
  const uniqueUsers = new Set(files.map((f) => f.user_id)).size;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex items-center gap-3 mb-8">
        <div className="w-10 h-10 bg-amber-500/20 rounded-xl flex items-center justify-center">
          <Shield size={20} className="text-amber-400" />
        </div>
        <div>
          <h1 className="text-white font-bold text-xl">Admin Panel</h1>
          <p className="text-slate-400 text-sm">Manage all uploaded files across all users</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total Files', value: files.length.toString(), icon: FileUp, color: 'text-sky-400 bg-sky-500/20' },
          { label: 'Total Size', value: formatBytes(totalSize), icon: HardDrive, color: 'text-emerald-400 bg-emerald-500/20' },
          { label: 'Total Downloads', value: totalDownloads.toLocaleString(), icon: Download, color: 'text-violet-400 bg-violet-500/20' },
          { label: 'Active Users', value: uniqueUsers.toString(), icon: Users, color: 'text-amber-400 bg-amber-500/20' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-5">
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center mb-3 ${color.split(' ')[1]}`}>
              <Icon size={18} className={color.split(' ')[0]} />
            </div>
            <div className="text-2xl font-bold text-white">{value}</div>
            <div className="text-slate-400 text-sm mt-0.5">{label}</div>
          </div>
        ))}
      </div>

      {/* Files table */}
      <div className="bg-slate-800/40 rounded-2xl border border-slate-700/50 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700/50">
          <h2 className="text-white font-semibold">All Files</h2>
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search files or users..."
              className="bg-slate-900/60 border border-slate-600 text-white placeholder-slate-500 rounded-lg pl-9 pr-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-amber-500 w-56"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <span className="w-8 h-8 border-2 border-slate-600 border-t-amber-500 rounded-full animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-slate-400">No files found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left border-b border-slate-700/50">
                  <th className="px-6 py-3 text-xs font-medium text-slate-400 uppercase tracking-wider">File</th>
                  <th className="px-6 py-3 text-xs font-medium text-slate-400 uppercase tracking-wider">Uploaded By</th>
                  <th className="px-6 py-3 text-xs font-medium text-slate-400 uppercase tracking-wider">Size</th>
                  <th className="px-6 py-3 text-xs font-medium text-slate-400 uppercase tracking-wider">Downloads</th>
                  <th className="px-6 py-3 text-xs font-medium text-slate-400 uppercase tracking-wider">Uploaded</th>
                  <th className="px-6 py-3 text-xs font-medium text-slate-400 uppercase tracking-wider">Expiry</th>
                  <th className="px-6 py-3 text-xs font-medium text-slate-400 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/30">
                {filtered.map((file) => {
                  const expired = isExpired(file.expires_at);
                  return (
                    <tr key={file.id} className={`hover:bg-slate-700/20 transition-colors ${expired ? 'opacity-60' : ''}`}>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                            file.mime_type.startsWith('image/') ? 'bg-sky-500/20' :
                            file.mime_type === 'application/pdf' ? 'bg-red-500/20' :
                            'bg-emerald-500/20'
                          }`}>
                            <FileIcon
                              mimeType={file.mime_type}
                              size={16}
                              className={
                                file.mime_type.startsWith('image/') ? 'text-sky-400' :
                                file.mime_type === 'application/pdf' ? 'text-red-400' :
                                'text-emerald-400'
                              }
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-white text-sm font-medium truncate max-w-[200px]">{file.filename}</p>
                            <p className="text-slate-500 text-xs truncate max-w-[200px] font-mono">{file.share_token.slice(0, 12)}...</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-slate-300 text-sm">{file.profiles?.email ?? '—'}</span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-slate-300 text-sm">{formatBytes(file.file_size)}</span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1.5">
                          <Download size={13} className="text-slate-500" />
                          <span className="text-slate-300 text-sm">{file.download_count}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-slate-400 text-sm">{formatDate(file.created_at)}</span>
                      </td>
                      <td className="px-6 py-4">
                        {file.expires_at ? (
                          <div className="flex items-center gap-1">
                            <Calendar size={12} className={expired ? 'text-red-400' : 'text-amber-400'} />
                            <span className={`text-xs ${expired ? 'text-red-400' : 'text-amber-400'}`}>
                              {expired ? 'Expired' : formatDate(file.expires_at)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-500 text-xs">Never</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <button
                          onClick={() => deleteFile(file)}
                          disabled={deletingId === file.id}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-red-400 hover:text-red-300 hover:bg-red-500/10 border border-red-500/20 hover:border-red-500/30 text-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {deletingId === file.id ? (
                            <span className="w-3.5 h-3.5 border border-red-400/30 border-t-red-400 rounded-full animate-spin" />
                          ) : (
                            <Trash2 size={14} />
                          )}
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
