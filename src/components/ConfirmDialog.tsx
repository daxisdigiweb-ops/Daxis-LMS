'use client'

import { useState } from 'react'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'

export function ConfirmDialog({ title, description, onConfirm, children }: { title: string; description?: string; onConfirm: () => void | Promise<void>; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const handleConfirm = async () => {
    await onConfirm()
    setOpen(false)
  }
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>
      <AlertDialogContent className="bg-white rounded-[16px] border-[var(--border)]">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="rounded-[12px]">Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleConfirm} className="rounded-[12px] bg-[var(--brand)] text-white">Confirm</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
