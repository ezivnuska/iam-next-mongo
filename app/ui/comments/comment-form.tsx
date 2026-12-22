// app/ui/comment-form.tsx

'use client'

import { useState } from 'react'
import { Alert, FormTextarea, Button } from '@iam/ui'
import FormOverlay from '@/app/ui/form-overlay'
import type { CommentRefType } from '@/app/lib/definitions/comment'

type CommentFormProps = {
	refId: string
	refType: CommentRefType
	onSubmit?: (content: string) => void | Promise<void>
	onError?: (error: Error) => void
	placeholder?: string
	submitButtonText?: string
}

export default function CommentForm({
	refId,
	refType,
	onSubmit,
	onError,
	placeholder = 'Write a comment...',
	submitButtonText = 'Post',
}: CommentFormProps) {
	const [content, setContent] = useState('')
	const [isSubmitting, setIsSubmitting] = useState(false)
	const [error, setError] = useState<string | null>(null)

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault()

		if (!content.trim()) return

		setIsSubmitting(true)
		setError(null)
		try {
			if (onSubmit) {
				await onSubmit(content)
			}
			setContent('')
		} catch (err) {
			const error = err instanceof Error ? err : new Error('Failed to submit comment')
			console.error('Error submitting comment:', error)
			setError(error.message)
			onError?.(error)
		} finally {
			setIsSubmitting(false)
		}
	}

	return (
		<FormOverlay loading={isSubmitting}>
		<form onSubmit={handleSubmit} className="w-full">
			{error && <Alert className='mb-3'>{error}</Alert>}
			<div className="flex gap-2">
				<FormTextarea
					value={content}
					onChange={(e) => setContent(e.target.value)}
					placeholder={placeholder}
					disabled={isSubmitting}
					className="flex-1 min-h-[80px]"
					rows={3}
				/>
			</div>
			<div className="mt-2 flex justify-end">
				<Button type="submit" disabled={isSubmitting || !content.trim()} className="bg-sky-600 text-white hover:bg-sky-700">
					{isSubmitting ? 'Posting...' : submitButtonText}
				</Button>
			</div>
		</form>
		</FormOverlay>
	)
}
