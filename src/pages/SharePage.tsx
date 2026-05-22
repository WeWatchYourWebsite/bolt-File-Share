import { useEffect, useState } from 'react';
import { Download, Share2, Clock, AlertTriangle, FileX, ExternalLink } from 'lucide-react';
import { supabase, SharedFile } from '../lib/supabase';
import { formatBytes, formatDate, isExpired } from '../lib/utils';
import FileIcon from '../components/FileIcon';

type Props = {
  token: string;
};

export default function SharePage({ token }: Props) {
  const [file, setFile] = useState<SharedFile | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    loadFile();
  }, [token]);

  async function loadFile() {
    const { data, error } = await supabase
      .from('shared_files')
      .select('*')
      .eq('share_token', token)
      .maybeSingle();

    if (error || !data) {
      setNotFound(true);
    } else {
      setFile(data);
      if (data.mime_type.startsWith('image/') && !isExpired(data.expires_at)) {
        const { data: urlData } = supabase.storage
          .from('shared-files')
          .getPublicUrl(data.storage_path);
        setPreviewUrl(urlData.publicUrl);
      }
    }
    setLoading(false);
  }

  async function handleDownload() {
    if (!file) return;
    setDownloading(true);

    try {
      const { data, error } = await supabase.storage
        .from('shared-files')
        .download(file.storage_path);

      if (error) throw error;

      const url = URL.createObjectURL(data);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      await supabase
        .from('shared_files')
        .update({ download_count: file.download_count + 1 })
        .eq('id', file.id);

      setFile((prev) => prev ? { ...prev, download_count: prev.download_count + 1 } : prev);
    } catch {
      alert('Download failed. Please try again.');
    } finally {
      setDownloading(false);
    }
  }

  const expired = file ? isExpired(file.expires_at) : false;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-800 px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center gap-2">
          <div className="w-7 h-7 bg-sky-500 rounded-lg flex items-center justify-center">
            <Share2 size={14} className="text-white" />
          </div>
          <span className="text-white font-semibold">FileShare</span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        {loading ? (
          <div className="flex items-center gap-3 text-slate-400">
            <span className="w-6 h-6 border-2 border-slate-600 border-t-sky-500 rounded-full animate-spin" />
            Loading file...
          </div>
        ) : notFound ? (
          <div className="text-center">
            <div className="w-20 h-20 bg-slate-800 rounded-3xl flex items-center justify-center mx-auto mb-6">
              <FileX size={36} className="text-slate-500" />
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">File Not Found</h1>
            <p className="text-slate-400">This link may be invalid or the file has been deleted.</p>
          </div>
        ) : expired ? (
          <div className="text-center">
            <div className="w-20 h-20 bg-red-500/10 rounded-3xl flex items-center justify-center mx-auto mb-6">
              <Clock size={36} className="text-red-400" />
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">Link Expired</h1>
            <p className="text-slate-400 mb-2">This share link expired on</p>
            <p className="text-slate-300">{formatDate(file!.expires_at!)}</p>
          </div>
        ) : (
          <div className="w-full max-w-lg">
            <div className="bg-slate-800/60 backdrop-blur-sm border border-slate-700/50 rounded-2xl overflow-hidden shadow-2xl">
              {/* Image preview */}
              {previewUrl && (
                <div className="bg-slate-900/60 border-b border-slate-700/50">
                  <img
                    src={previewUrl}
                    alt={file!.filename}
                    className="w-full max-h-72 object-contain"
                  />
                </div>
              )}

              <div className="p-8">
                {/* File info */}
                <div className="flex items-start gap-4 mb-8">
                  <div className={`w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0 ${
                    file!.mime_type.startsWith('image/') ? 'bg-sky-500/20' :
                    file!.mime_type === 'application/pdf' ? 'bg-red-500/20' :
                    'bg-emerald-500/20'
                  }`}>
                    <FileIcon
                      mimeType={file!.mime_type}
                      size={24}
                      className={
                        file!.mime_type.startsWith('image/') ? 'text-sky-400' :
                        file!.mime_type === 'application/pdf' ? 'text-red-400' :
                        'text-emerald-400'
                      }
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h1 className="text-white font-semibold text-lg leading-tight break-all mb-1">
                      {file!.filename}
                    </h1>
                    <div className="flex items-center gap-3 text-sm text-slate-400 flex-wrap">
                      <span>{formatBytes(file!.file_size)}</span>
                      <span>·</span>
                      <span className="flex items-center gap-1">
                        <Download size={12} />
                        {file!.download_count} downloads
                      </span>
                    </div>
                    <p className="text-slate-500 text-xs mt-1">
                      Shared on {formatDate(file!.created_at)}
                    </p>
                  </div>
                </div>

                {file!.expires_at && (
                  <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl px-4 py-3 flex items-center gap-3 mb-6">
                    <AlertTriangle size={16} className="text-amber-400 flex-shrink-0" />
                    <p className="text-amber-300 text-sm">
                      This link expires on <span className="font-medium">{formatDate(file!.expires_at)}</span>
                    </p>
                  </div>
                )}

                <button
                  onClick={handleDownload}
                  disabled={downloading}
                  className="w-full bg-sky-500 hover:bg-sky-400 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3.5 rounded-xl transition-all duration-200 flex items-center justify-center gap-2 shadow-lg shadow-sky-500/20"
                >
                  {downloading ? (
                    <>
                      <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Downloading...
                    </>
                  ) : (
                    <>
                      <Download size={18} />
                      Download File
                    </>
                  )}
                </button>

                {file!.mime_type === 'application/pdf' && (
                  <a
                    href={supabase.storage.from('shared-files').getPublicUrl(file!.storage_path).data.publicUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full mt-3 border border-slate-600 hover:border-slate-500 text-slate-300 hover:text-white font-medium py-3 rounded-xl transition-all duration-200 flex items-center justify-center gap-2"
                  >
                    <ExternalLink size={16} />
                    View in Browser
                  </a>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="text-center py-6 text-slate-600 text-sm">
        Powered by FileShare
      </footer>
    </div>
  );
}
