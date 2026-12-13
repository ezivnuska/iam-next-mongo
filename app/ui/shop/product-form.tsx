'use client';

import { useRef, useState, useTransition } from 'react';
import { Button } from '@iam/ui';
import ImageUploadInput from '@/app/ui/image-upload-input';
import { createProduct, updateProduct } from '@/app/lib/actions/shop-products';
import type { ApiProduct } from '@iam/shared-types';

interface ProductFormProps {
  product?: ApiProduct;
  onSaved: (product: ApiProduct) => void;
  onCancel: () => void;
}

export default function ProductForm({ product, onSaved, onCancel }: ProductFormProps) {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  const existingImageUrl = product?.image?.variants.find(v => v.size === 'small')?.url
    ?? product?.image?.variants[0]?.url;

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (imageFile) fd.set('image', imageFile);
    if (removeImage) fd.set('removeImage', 'true');

    setError(null);
    startTransition(async () => {
      const result = product
        ? await updateProduct(product.id, fd)
        : await createProduct(fd);

      if ('error' in result) {
        setError(result.error);
      } else {
        formRef.current?.reset();
        setImageFile(null);
        setRemoveImage(false);
        onSaved(result.product);
      }
    });
  };

  return (
    <form ref={formRef} onSubmit={handleSubmit} className='flex flex-col gap-3 p-4 bg-gray-900 rounded-xl border border-gray-700'>
      <h2 className='text-white font-semibold text-sm uppercase tracking-wide'>
        {product ? 'Edit Product' : 'New Product'}
      </h2>

      <input
        name='title'
        defaultValue={product?.title ?? ''}
        placeholder='Title'
        required
        className='h-10 rounded-lg bg-gray-800 border border-gray-700 px-3 text-white text-sm placeholder:text-gray-500 focus:outline-none focus:border-blue-500'
      />

      <input
        name='price'
        type='number'
        step='0.01'
        min='0.01'
        defaultValue={product?.price ?? ''}
        placeholder='Price (e.g. 9.99)'
        required
        className='h-10 rounded-lg bg-gray-800 border border-gray-700 px-3 text-white text-sm placeholder:text-gray-500 focus:outline-none focus:border-blue-500'
      />

      <input
        name='category'
        defaultValue={product?.category ?? ''}
        placeholder='Category (optional)'
        className='h-10 rounded-lg bg-gray-800 border border-gray-700 px-3 text-white text-sm placeholder:text-gray-500 focus:outline-none focus:border-blue-500'
      />

      <textarea
        name='blurb'
        defaultValue={product?.blurb ?? ''}
        placeholder='Short description (blurb)'
        rows={2}
        className='rounded-lg bg-gray-800 border border-gray-700 px-3 py-2 text-white text-sm placeholder:text-gray-500 focus:outline-none focus:border-blue-500 resize-none'
      />

      <textarea
        name='desc'
        defaultValue={product?.desc ?? ''}
        placeholder='Full description (optional)'
        rows={3}
        className='rounded-lg bg-gray-800 border border-gray-700 px-3 py-2 text-white text-sm placeholder:text-gray-500 focus:outline-none focus:border-blue-500 resize-none'
      />

      <ImageUploadInput
        file={imageFile}
        onFileChange={(f) => { setImageFile(f); if (f) setRemoveImage(false); }}
        existingImageUrl={!removeImage ? existingImageUrl : undefined}
        onRemoveExisting={() => setRemoveImage(true)}
        dark
      />

      {error && <p className='text-red-400 text-sm'>{error}</p>}

      <div className='flex gap-2 pt-1'>
        <Button type='submit' variant='active' disabled={isPending} size='sm' className='flex-1'>
          {isPending ? 'Saving…' : 'Save'}
        </Button>
        <Button type='button' variant='secondary' size='sm' onClick={onCancel} disabled={isPending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
