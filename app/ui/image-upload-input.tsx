// app/ui/image-upload-input.tsx

"use client";

import { useFilePreview } from "@/app/lib/hooks/useFilePreview";

interface ImageUploadInputProps {
    file: File | null;
    onFileChange: (file: File | null) => void;
    existingImageUrl?: string;
    onRemoveExisting?: () => void;
    id?: string;
    dark?: boolean;
}

export default function ImageUploadInput({ file, onFileChange, existingImageUrl, onRemoveExisting, id = "image", dark = false }: ImageUploadInputProps) {
    const newPreview = useFilePreview(file);
    const preview = newPreview || (!file ? existingImageUrl : undefined);
    const isExisting = !newPreview && !!existingImageUrl && !file;

    return (
        <div>
            <div className="flex flex-row flex-wrap items-center gap-3">
                <input
                    id={id}
                    type="file"
                    accept="image/*"
                    onChange={(e) => onFileChange(e.target.files?.[0] || null)}
                    className="hidden"
                />
                <label
                    htmlFor={id}
                    className={`cursor-pointer rounded-lg px-4 py-1 text-sm font-medium border transition-colors ${
                        dark
                            ? 'border-white/40 text-white/60 hover:text-white hover:bg-white/10'
                            : 'border-blue-500 text-blue-500 hover:text-white hover:bg-blue-500'
                    }`}
                >
                    {file?.name || 'Attach image'}
                </label>
                {preview && (
                    <button
                        type="button"
                        onClick={() => {
                            onFileChange(null);
                            if (isExisting) onRemoveExisting?.();
                        }}
                        className={`cursor-pointer text-sm ${dark ? 'text-red-400 hover:text-red-300' : 'text-red-600 hover:text-red-700'}`}
                    >
                        Remove image
                    </button>
                )}
            </div>
            {preview && (
                <div className="mt-2">
                    <img
                        src={preview}
                        alt="Preview"
                        className={`max-h-48 rounded-md border ${dark ? 'border-white/20' : 'border-gray-200'}`}
                    />
                </div>
            )}
        </div>
    );
}
