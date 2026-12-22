'use client';

import { useRef, useState, useTransition } from 'react';
import { Button, FormInput, FormTextarea, Alert } from '@iam/ui';
import FormOverlay from '@/app/ui/form-overlay';
import ImageUploadInput from '@/app/ui/image-upload-input';
import { createProduct, updateProduct } from '@/app/eats/lib/actions/shop-products';
import type { ApiProduct } from '@iam/shared-types';
import { getImageUrl } from '@/app/lib/utils/images';

interface ProductFormProps {
  product?: ApiProduct;
  onSaved: (product: ApiProduct) => void;
  onCancel: () => void;
}

export default function ProductForm({ product, onSaved, onCancel }: ProductFormProps) {
  const [imageFile, setImageFile]   = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [error, setError]           = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  const existingImageUrl = getImageUrl(product?.image, 'sm') ?? undefined;

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (imageFile) fd.set('image', imageFile);
    if (removeImage) fd.set('removeImage', 'true');

    setError(null);
    startTransition(async () => {
      const result = product ? await updateProduct(product.id, fd) : await createProduct(fd);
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
    <FormOverlay loading={isPending}>
    <form ref={formRef} onSubmit={handleSubmit} className='flex flex-col gap-3 p-4 bg-gray-900 rounded-xl border border-gray-700'>
      <h2 className='text-white font-semibold text-sm uppercase tracking-wide'>
        {product ? 'Edit Product' : 'New Product'}
      </h2>

      <FormInput name='title' defaultValue={product?.title ?? ''} placeholder='Title' required className='w-full' />
      <FormInput name='price' type='number' step='0.01' min='0.01' defaultValue={product?.price ?? ''} placeholder='Price (e.g. 9.99)' required className='w-full' />
      <FormInput name='category' defaultValue={product?.category ?? ''} placeholder='Category (optional)' className='w-full' />
      <FormTextarea name='blurb' defaultValue={product?.blurb ?? ''} placeholder='Short description' rows={2} className='w-full' />
      <FormTextarea name='desc' defaultValue={product?.desc ?? ''} placeholder='Full description (optional)' rows={3} className='w-full' />

      <ImageUploadInput
        file={imageFile}
        onFileChange={(f) => { setImageFile(f); if (f) setRemoveImage(false); }}
        existingImageUrl={!removeImage ? existingImageUrl : undefined}
        onRemoveExisting={() => setRemoveImage(true)}
        dark
      />

      {error && <Alert>{error}</Alert>}

      <div className='flex gap-2 pt-1'>
        <Button type='submit' variant='active' disabled={isPending} size='sm' className='flex-1'>
          {isPending ? 'Saving…' : 'Save'}
        </Button>
        <Button type='button' variant='secondary' size='sm' onClick={onCancel} disabled={isPending}>
          Cancel
        </Button>
      </div>
    </form>
    </FormOverlay>
  );
}
