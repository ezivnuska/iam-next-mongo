"use client";

import { useState } from "react";
import { ExclamationCircleIcon } from "@heroicons/react/24/outline";
import { uploadFile } from "@/app/lib/actions/upload";
import ImageUploadInput from "@/app/ui/image-upload-input";
import LinkPreviewCard from "@/app/ui/link-preview-card";
import { getBestVariant, IMAGE_SIZES } from "@/app/lib/utils/images";
import type { Entry } from "@/app/lib/definitions/entry";

interface CreateEntryFormProps {
  onSuccess: (entry: Entry) => void;
  onClose: () => void;
  editItem?: Entry;
}

const labelClass = 'block text-sm font-medium text-white mb-1.5';
const inputClass = 'block w-full rounded-md border border-white/40 bg-transparent text-white py-[9px] px-3 text-sm outline-2 placeholder:text-white/40';
const textareaClass = 'block w-full rounded-md border border-white/40 bg-transparent text-white py-2 px-3 text-sm outline-2 placeholder:text-white/40 resize-none';

export default function CreateEntryForm({ onSuccess, onClose, editItem }: CreateEntryFormProps) {
  const getLocalDateString = (dateString?: string) => {
    const d = dateString ? new Date(dateString) : new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const isEditing = !!editItem;
  const wasMemory = editItem?.contentType === 'memory';

  const [date, setDate] = useState(wasMemory ? getLocalDateString(editItem?.date) : '');
  const [title, setTitle] = useState(editItem?.title ?? '');
  const [showDateFields, setShowDateFields] = useState(wasMemory);
  const [content, setContent] = useState(editItem?.content ?? '');
  const [detectedLinkUrl, setDetectedLinkUrl] = useState<string | null>(editItem?.linkUrl ?? null);
  const [detectedPreview, setDetectedPreview] = useState<Entry['linkPreview'] | null>(editItem?.linkPreview ?? null);
  const [scanningLink, setScanningLink] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const contentType = date ? 'memory' : 'post';

  const existingImageUrl = !removeExistingImage
    ? getBestVariant(editItem?.image, IMAGE_SIZES.CARD)?.url
    : undefined;

  const handleShowDateFields = () => {
    setShowDateFields(true);
    if (!date) setDate(getLocalDateString());
  };

  const handleHideDateFields = () => {
    setShowDateFields(false);
    setDate('');
  };

  const handleContentBlur = async () => {
    if (contentType !== 'post') return;
    const urls = content.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/g) ?? [];
    if (urls.length === 0) {
      setDetectedLinkUrl(null);
      setDetectedPreview(null);
      return;
    }
    setScanningLink(true);
    try {
      for (const url of urls) {
        const res = await fetch(`/api/link-preview?url=${encodeURIComponent(url)}`);
        if (!res.ok) continue;
        const preview = await res.json();
        if (preview?.title && (preview.description || preview.image)) {
          setDetectedLinkUrl(url);
          setDetectedPreview(preview);
          return;
        }
      }
      setDetectedLinkUrl(null);
      setDetectedPreview(null);
    } finally {
      setScanningLink(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      let imageId: string | undefined;
      if (file) {
        const uploaded = await uploadFile(file);
        imageId = uploaded.id;
      }

      const url = isEditing ? `/api/entries/${editItem.id}` : '/api/entries';
      const method = isEditing ? 'PUT' : 'POST';

      const body: Record<string, unknown> = {
        contentType,
        content,
        ...(imageId !== undefined ? { imageId } : removeExistingImage ? { imageId: null } : {}),
      };
      if (contentType === 'memory') {
        body.date = new Date(date + 'T12:00:00').toISOString();
        body.title = title;
      }

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!response.ok) throw new Error(isEditing ? 'Failed to update entry' : 'Failed to create entry');

      onSuccess(await response.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save entry');
    } finally {
      setLoading(false);
    }
  };

  const canSubmit = contentType === 'memory'
    ? !!(content.trim() && date)
    : !!(content.trim() || file);

  return (
    <form onSubmit={handleSubmit} className='flex flex-col gap-4'>
      <div>
        <label htmlFor='content' className={labelClass}>
          {showDateFields ? 'What happened?' : 'Save something'}
        </label>
        <textarea
          id='content'
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onBlur={handleContentBlur}
          required={contentType === 'memory'}
          rows={showDateFields ? 6 : 4}
          maxLength={5000}
          placeholder={showDateFields ? 'Write about this memory...' : '...'}
          className={textareaClass}
        />
        <div className='text-xs text-white/40 mt-1'>{content.length}/5000</div>
        {contentType === 'post' && scanningLink && (
          <p className='text-xs text-white/40 mt-1'>Fetching link preview…</p>
        )}
        {contentType === 'post' && !scanningLink && detectedLinkUrl && detectedPreview && (
          <LinkPreviewCard linkUrl={detectedLinkUrl} linkPreview={detectedPreview} dark />
        )}
      </div>

      {showDateFields ? (
        <div className='flex flex-col gap-3'>
          <div>
            <label htmlFor='date' className={labelClass}>Date</label>
            <input
              id='date'
              type='date'
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor='title' className={labelClass}>Title (optional)</label>
            <input
              id='title'
              type='text'
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={100}
              placeholder='Untitled'
              className={inputClass}
            />
          </div>
          {!isEditing && (
            <button
              type='button'
              onClick={handleHideDateFields}
              className='text-xs text-white/40 hover:text-white/60 cursor-pointer text-left'
            >
              Remove date
            </button>
          )}
        </div>
      ) : (
        <button
          type='button'
          onClick={handleShowDateFields}
          className='text-sm text-white/40 hover:text-white/70 cursor-pointer text-left'
        >
          + Add date
        </button>
      )}

      <ImageUploadInput
        file={file}
        onFileChange={setFile}
        existingImageUrl={existingImageUrl}
        onRemoveExisting={() => setRemoveExistingImage(true)}
        dark
      />

      {error && (
        <div className='flex items-start gap-1'>
          <ExclamationCircleIcon className='h-4 w-4 text-red-400 mt-0.5 shrink-0' />
          <p className='text-xs text-red-400'>{error}</p>
        </div>
      )}

      <div className='flex flex-row gap-3 mt-2'>
        <button
          type='button'
          onClick={onClose}
          disabled={loading}
          className='flex-1 text-sm text-white/40 hover:text-white/70 transition-colors cursor-pointer disabled:opacity-50'
        >
          Cancel
        </button>
        <button
          type='submit'
          disabled={loading || !canSubmit}
          className='flex-1 rounded-md bg-gray-700 px-4 py-2 text-sm font-medium text-white hover:bg-gray-600 active:bg-gray-500 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-default'
        >
          {loading ? 'Saving...' : isEditing ? `Update ${contentType}` : `Save ${contentType}`}
        </button>
      </div>
    </form>
  );
}
