// app/ui/comment-form.tsx

'use client'

import { useState } from 'react'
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
		<form onSubmit={handleSubmit} className="w-full">
			{error && (
				<div className="mb-3 p-3 bg-red-900/50 border border-red-700 text-red-300 rounded-lg text-sm">
					{error}
				</div>
			)}
			<div className="flex gap-2">
				<textarea
					value={content}
					onChange={(e) => setContent(e.target.value)}
					placeholder={placeholder}
					disabled={isSubmitting}
					className="flex-1 min-h-[80px] px-3 py-2 border border-gray-600 bg-gray-800 text-white rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent disabled:bg-gray-700 disabled:cursor-not-allowed placeholder:text-gray-500"
					rows={3}
				/>
			</div>
			<div className="mt-2 flex justify-end">
				<button
					type="submit"
					disabled={isSubmitting || !content.trim()}
					className="px-4 py-2 bg-sky-600 text-white rounded-lg hover:bg-sky-700 disabled:bg-gray-700 disabled:text-gray-500 disabled:cursor-not-allowed transition-colors"
				>
					{isSubmitting ? 'Posting...' : submitButtonText}
				</button>
			</div>
		</form>
	)
}
