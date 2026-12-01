// app/ui/link-preview-card.tsx

interface LinkPreview {
  title?: string;
  description?: string;
  image?: string;
  siteName?: string;
}

interface LinkPreviewCardProps {
  linkUrl: string;
  linkPreview: LinkPreview;
  compact?: boolean;
  dark?: boolean;
  onClick?: (e: React.MouseEvent) => void;
}

export default function LinkPreviewCard({ linkUrl, linkPreview, compact = false, dark = false, onClick }: LinkPreviewCardProps) {
  const { title, description, siteName } = linkPreview;
  const image = linkPreview.image && /^https?:\/\//i.test(linkPreview.image) ? linkPreview.image : undefined;
  const domain = (() => {
    try { return new URL(linkUrl).hostname.replace(/^www\./, ''); } catch { return linkUrl; }
  })();

  return (
    <a
      href={linkUrl}
      target='_blank'
      rel='noopener noreferrer'
      onClick={onClick}
      className={`block rounded-lg overflow-hidden transition-colors mt-2 no-underline border ${dark ? 'border-white/20 hover:border-white/40' : 'border-gray-200 hover:border-gray-400'}`}
    >
      {!compact && image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt={title || 'Link preview'} className='w-full h-40 object-cover' />
      )}
      <div className={`px-3 py-2 ${compact ? 'flex items-center gap-3' : ''}`}>
        {compact && image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt='' className='w-12 h-12 object-cover rounded flex-shrink-0' />
        )}
        <div className='min-w-0'>
          <p className={`text-xs truncate ${dark ? 'text-white/40' : 'text-gray-500'}`}>{siteName || domain}</p>
          {title && <p className={`font-medium text-sm ${compact ? 'truncate' : ''} ${dark ? 'text-white' : 'text-gray-900'}`}>{title}</p>}
          {!compact && description && (
            <p className={`text-xs mt-0.5 line-clamp-2 ${dark ? 'text-white/60' : 'text-gray-600'}`}>{description}</p>
          )}
        </div>
      </div>
    </a>
  );
}
