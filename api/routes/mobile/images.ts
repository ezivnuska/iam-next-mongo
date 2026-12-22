// api/routes/mobile/images.ts
// GET    /api/mobile/images           — list images
// POST   /api/mobile/images           — upload image
// DELETE /api/mobile/images/:id       — delete image + S3 files
// POST   /api/mobile/images/:id/like  — toggle like

import { Hono } from 'hono'
import sharp from 'sharp'
import { Types } from 'mongoose'
import { authMiddleware, TokenPayload } from '../../middleware/auth'
import { uploadRateLimit } from '../../middleware/rate-limit'
import { connectToDatabase } from '@/app/lib/mongoose'
import UserModel from '@/app/lib/models/user'
import ImageModel from '@/app/lib/models/image'
import Comment from '@/app/lib/models/comment'
import EntryModel from '@/app/lib/models/entry'
import { deleteS3File, uploadImageVariants } from '@/app/lib/aws/s3'
import type { ImageVariant } from '@iam/shared-types'

interface ImageLean {
  _id: { toString(): string }
  userId: { toString(): string }
  username?: string
  alt?: string
  variants?: ImageVariant[]
  likes?: { toString(): string }[]
  createdAt?: { toISOString(): string }
}

function serializeImage(img: ImageLean, currentUserId?: string) {
  return {
    id: img._id.toString(),
    userId: img.userId.toString(),
    username: img.username,
    alt: img.alt ?? '',
    variants: (img.variants ?? []).map((v) => ({ size: v.size, filename: v.filename, width: v.width, height: v.height, url: v.url })),
    likes: (img.likes ?? []).map((id) => id.toString()),
    likedByCurrentUser: currentUserId ? (img.likes ?? []).some((id) => id.toString() === currentUserId) : false,
    createdAt: img.createdAt?.toISOString() ?? new Date().toISOString(),
  }
}

const images = new Hono<{ Variables: { token: TokenPayload } }>()

images.get('/api/mobile/images', authMiddleware, async (c) => {
  const token = c.get('token')
  try {
    await connectToDatabase()
    const userId = c.req.query('userId') ?? token.id
    const imgs = await ImageModel.find({ userId, issueId: { $exists: false } }).sort({ createdAt: -1 }).limit(50).lean<ImageLean[]>()
    return c.json({ images: imgs.map((img) => serializeImage(img, token.id)) })
  } catch (err) {
    console.error('[mobile/images GET]', err)
    return c.json({ error: 'Failed to fetch images' }, 500)
  }
})

images.post('/api/mobile/images', authMiddleware, uploadRateLimit, async (c) => {
  const token = c.get('token')
  try {
    const formData = await c.req.formData()
    const file = formData.get('file') as File | null
    if (!file) return c.json({ error: 'No file provided' }, 400)

    const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
    if (!allowedMimeTypes.includes(file.type))
      return c.json({ error: 'Invalid file type' }, 400)

    const extension = file.name.split('.').pop()?.toLowerCase()
    const allowedExtensions = ['jpg', 'jpeg', 'png', 'gif', 'webp']
    if (!extension || !allowedExtensions.includes(extension))
      return c.json({ error: 'Invalid file extension' }, 400)

    if (file.size > 10 * 1024 * 1024)
      return c.json({ error: 'File exceeds 10MB limit' }, 400)

    const buffer = Buffer.from(await file.arrayBuffer())

    try {
      const meta = await sharp(buffer).metadata()
      if (!meta.format || !['jpeg', 'png', 'gif', 'webp'].includes(meta.format))
        return c.json({ error: 'Invalid image format' }, 400)
    } catch {
      return c.json({ error: 'File is not a valid image' }, 400)
    }

    await connectToDatabase()
    const userDoc = await UserModel.findById(token.id)
    if (!userDoc) return c.json({ error: 'User not found' }, 404)
    const username = userDoc.username as string

    const variants = await uploadImageVariants(buffer, extension, username)
    const newImage = await ImageModel.create({ userId: token.id, username, alt: file.name, variants, likes: [] })
    return c.json({ image: serializeImage(newImage, token.id) }, 201)
  } catch (err) {
    console.error('[mobile/images POST]', err)
    return c.json({ error: 'Upload failed' }, 500)
  }
})

images.delete('/api/mobile/images/:id', authMiddleware, async (c) => {
  const token = c.get('token')
  const imageId = c.req.param('id')
  if (!imageId || !/^[a-f\d]{24}$/i.test(imageId))
    return c.json({ error: 'Invalid image ID' }, 400)

  try {
    await connectToDatabase()
    const image = await ImageModel.findById(imageId)
    if (!image) return c.json({ error: 'Image not found' }, 404)

    const isOwner = image.userId.toString() === token.id
    const isAdmin = token.role === 'admin'
    if (!isOwner && !isAdmin) return c.json({ error: 'Forbidden' }, 403)

    const objectId = new Types.ObjectId(imageId)
    await Comment.deleteMany({ refId: objectId, refType: 'Image' })

    const user = await UserModel.findById(token.id)
    const wasAvatar = (user?.avatar as Types.ObjectId | null)?.toString() === imageId
    if (wasAvatar) {
      user!.avatar = null
      await user!.save()
    }

    const postsWithImage = await EntryModel.find({ image: objectId })
    const postsToDelete = postsWithImage.filter((p) => !p.content?.trim())
    if (postsToDelete.length > 0)
      await EntryModel.deleteMany({ _id: { $in: postsToDelete.map((p) => p._id) } })
    const postsToUpdate = postsWithImage.filter((p) => p.content?.trim())
    if (postsToUpdate.length > 0)
      await EntryModel.updateMany({ _id: { $in: postsToUpdate.map((p) => p._id) } }, { $unset: { image: '' } })

    for (const v of image.variants) {
      if (v.url) {
        const key = v.url.split(`https://${process.env.AWS_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/`)[1]
        if (key) await deleteS3File(key)
      }
    }

    await ImageModel.findByIdAndDelete(imageId)
    return c.json({ ok: true, avatarCleared: wasAvatar })
  } catch (err) {
    console.error('[mobile/images DELETE]', err)
    return c.json({ error: 'Failed to delete image' }, 500)
  }
})

images.post('/api/mobile/images/:id/like', authMiddleware, async (c) => {
  const token = c.get('token')
  const imageId = c.req.param('id')
  if (!imageId || !/^[a-f\d]{24}$/i.test(imageId))
    return c.json({ error: 'Invalid image ID' }, 400)

  try {
    await connectToDatabase()
    const userId_oid = new Types.ObjectId(token.id)
    const updated = await ImageModel.findByIdAndUpdate(
      imageId,
      [{ $set: { likes: { $cond: {
        if: { $in: [userId_oid, '$likes'] },
        then: { $filter: { input: '$likes', as: 'like', cond: { $ne: ['$$like', userId_oid] } } },
        else: { $concatArrays: ['$likes', [userId_oid]] },
      } } } }],
      { new: true, select: 'likes' }
    )
    if (!updated) return c.json({ error: 'Image not found' }, 404)
    const nowLiked = (updated.likes ?? []).some((id) => id.toString() === token.id)
    return c.json({ liked: nowLiked, likeCount: updated.likes?.length ?? 0 })
  } catch (err) {
    console.error('[mobile/images like POST]', err)
    return c.json({ error: 'Failed to toggle like' }, 500)
  }
})

export default images
