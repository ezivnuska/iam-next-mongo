"use client";

import { useState } from "react";
import { Button } from "@iam/ui";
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
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Content */}
      <div>
        <label htmlFor="content" className="block text-sm font-medium text-gray-700 mb-2">
          What's on your mind?
        </label>
        <textarea
          id="content"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onBlur={handleContentBlur}
          required={contentType === 'memory'}
          rows={showDateFields ? 6 : 4}
          maxLength={5000}
          placeholder={showDateFields ? 'Write about this memory...' : 'Share your thoughts...'}
          className="w-full px-3 py-2 border border-gray-300 bg-white text-gray-900 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder:text-gray-500"
        />
        <div className="text-sm text-gray-500 mt-1">{content.length}/5000</div>
        {contentType === 'post' && scanningLink && (
          <p className="text-xs text-gray-400 mt-1">Fetching link preview…</p>
        )}
        {contentType === 'post' && !scanningLink && detectedLinkUrl && detectedPreview && (
          <LinkPreviewCard linkUrl={detectedLinkUrl} linkPreview={detectedPreview} />
        )}
      </div>

      {/* Date fields */}
      {showDateFields ? (
        <div className="space-y-3">
          <div>
            <label htmlFor="date" className="block text-sm font-medium text-gray-700 mb-2">Date</label>
            <input
              id="date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-2">Title (optional)</label>
            <input
              id="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={100}
              placeholder="Untitled"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          {!isEditing && (
            <button
              type="button"
              onClick={handleHideDateFields}
              className="text-xs text-gray-400 hover:text-gray-600 cursor-pointer"
            >
              Remove date
            </button>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={handleShowDateFields}
          className="text-sm text-gray-500 hover:text-gray-700 cursor-pointer"
        >
          + Add date
        </button>
      )}

      <ImageUploadInput
        file={file}
        onFileChange={setFile}
        existingImageUrl={existingImageUrl}
        onRemoveExisting={() => setRemoveExistingImage(true)}
      />

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex gap-2 justify-end">
        <Button type="submit" disabled={loading || !canSubmit}>
          {loading ? 'Saving...' : isEditing ? `Update ${contentType}` : `Save ${contentType}`}
        </Button>
        <Button type="button" onClick={onClose} disabled={loading} variant="secondary">
          Cancel
        </Button>
      </div>
    </form>
  );
}
