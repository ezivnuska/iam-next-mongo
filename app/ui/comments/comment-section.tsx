// app/ui/comments/comment-section.tsx

'use client'

import CommentList from '@/app/ui/comments/comment-list'
import { EmptyState } from '@iam/ui'
import type { Comment } from '@/app/lib/definitions/comment'

type CommentSectionProps = {
  comments: Comment[]
  loading: boolean
  onDelete?: (commentId: string) => void
  emptyMessage?: string
  loadingMessage?: string
  className?: string
}

export default function CommentSection({
  comments,
  loading,
  onDelete,
  emptyMessage = 'No comments yet. Be the first to comment!',
  loadingMessage = 'Loading comments...',
  className = '',
}: CommentSectionProps) {
  if (loading) {
    return (
      <div className={`text-center py-4 text-gray-400 ${className}`}>
        {loadingMessage}
      </div>
    )
  }

  if (comments.length === 0) {
    return <EmptyState message={emptyMessage} className={`py-4 text-gray-400 ${className}`} />
  }

  return (
    <div className={className}>
      <CommentList
        comments={comments}
        onDelete={onDelete}
      />
    </div>
  )
}
