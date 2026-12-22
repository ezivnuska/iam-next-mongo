// app/ui/comments/comment-panel.tsx

'use client'

import { useEffect, useState, useCallback } from 'react'
import { FormTextarea, Button } from '@iam/ui'
import FormOverlay from '@/app/ui/form-overlay'
import { useModal } from '@/app/lib/hooks/use-modal'
import CommentSection from '@/app/ui/comments/comment-section'
import { useComments } from '@/app/lib/hooks/use-comments'
import { useUser } from '@/app/lib/providers/user-provider'
import type { CommentRefType } from '@/app/lib/definitions/comment'

type CommentPanelProps = {
	expanded: boolean
	itemId: string
	itemType: CommentRefType
	initialCommentCount?: number
	onCommentCountChange?: (count: number) => void
}

export default function CommentPanel({
	expanded,
	itemId,
	itemType,
	initialCommentCount = 0,
	onCommentCountChange,
}: CommentPanelProps) {
	const { user } = useUser()
	const { isOpen: inputOpen, open: openInput, close: closeInput } = useModal()
	const [commentText, setCommentText] = useState('')
	const [isSubmitting, setIsSubmitting] = useState(false)

	const {
		comments,
		loadingComments,
		commentsLoaded,
		loadComments,
		createComment,
		deleteComment,
		resetComments,
	} = useComments({
		itemId,
		itemType,
		initialCommentCount,
		onCommentCountChange,
		currentUserId: user?.id,
	})

	// Reset when item changes
	useEffect(() => {
		closeInput()
		setCommentText('')
		resetComments()
	}, [itemId, resetComments, closeInput])

	// Collapse input when panel closes
	useEffect(() => {
		if (!expanded) {
			closeInput()
			setCommentText('')
		}
	}, [expanded, closeInput])

	// Load comments when panel first opens
	useEffect(() => {
		if (expanded && !commentsLoaded) loadComments()
	}, [expanded, commentsLoaded, loadComments])

	const handleOpenInput = useCallback(() => openInput(), [openInput])

	const handleCancelInput = useCallback(() => {
		closeInput()
		setCommentText('')
	}, [closeInput])

	const handleSubmit = useCallback(async (e: React.FormEvent) => {
		e.preventDefault()
		if (!commentText.trim() || isSubmitting) return
		setIsSubmitting(true)
		try {
			await createComment(commentText.trim())
			setCommentText('')
			closeInput()
		} finally {
			setIsSubmitting(false)
		}
	}, [commentText, isSubmitting, createComment])

	if (!expanded) return null

	return (
		<div className='flex flex-col max-h-[50vh] overflow-hidden border-b border-gray-700'>
			{inputOpen ? (
				<FormOverlay loading={isSubmitting}>
				<form onSubmit={handleSubmit} className='p-3 flex flex-col gap-2'>
					<FormTextarea
						value={commentText}
						onChange={e => setCommentText(e.target.value)}
						placeholder='Write a comment...'
						disabled={isSubmitting}
						autoFocus
						rows={3}
						className='w-full'
					/>
					<div className='flex justify-end gap-2'>
						<button
							type='button'
							onClick={handleCancelInput}
							className='px-3 py-1.5 text-sm text-gray-400 hover:text-white transition-colors'
						>
							Cancel
						</button>
						<Button type='submit' size='sm' disabled={isSubmitting || !commentText.trim()} className='bg-sky-600 text-white hover:bg-sky-700'>
							{isSubmitting ? 'Posting...' : 'Post'}
						</Button>
					</div>
				</form>
				</FormOverlay>
			) : (
				<>
					<button
						type='button'
						onClick={handleOpenInput}
						className='mx-3 mt-2 mb-1 px-3 py-1.5 text-left text-sm text-gray-500 border border-gray-700 rounded-full bg-gray-800 hover:bg-gray-700 transition-colors shrink-0'
					>
						Add a comment...
					</button>
					<div className='flex-1 overflow-y-auto'>
						<CommentSection
							comments={comments}
							loading={loadingComments}
							onDelete={deleteComment}
							loadingMessage='Loading comments...'
						/>
					</div>
				</>
			)}
		</div>
	)
}
