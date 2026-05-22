import { FileImage, FileText, Film, Music, Archive, FileCode, File } from 'lucide-react';
import { getMimeIcon } from '../lib/utils';

type Props = {
  mimeType: string;
  size?: number;
  className?: string;
};

export default function FileIcon({ mimeType, size = 20, className = '' }: Props) {
  const type = getMimeIcon(mimeType);
  const props = { size, className };

  switch (type) {
    case 'image': return <FileImage {...props} />;
    case 'pdf': return <FileText {...props} />;
    case 'video': return <Film {...props} />;
    case 'audio': return <Music {...props} />;
    case 'zip': return <Archive {...props} />;
    case 'doc': return <FileCode {...props} />;
    default: return <File {...props} />;
  }
}
