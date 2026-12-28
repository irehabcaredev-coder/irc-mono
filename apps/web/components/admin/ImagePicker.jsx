'use client'

import { useRef, useState } from 'react'
import { uploadBlogImage, blogImageUrl } from '@/lib/blogAdminApi'
import { errorText } from '@/components/admin/useAdminGuard'
import BusyLabel from '@/components/ui/BusyLabel'
import { secondaryBtn } from '@/components/admin/ui'

const MAX = 6 * 1024 * 1024

/** Shows an image and lets the admin replace it. Calls onChange(key) with the stored image key. */
export default function ImagePicker({ value, onChange, purpose = 'hero', alt = '', shape = 'wide' }) {
  const fileRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const pick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError('')
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return setError('Choose a JPG, PNG or WebP image.')
    if (file.size > MAX) return setError('The image must be 6 MB or smaller.')
    setBusy(true)
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const r = new FileReader()
        r.onload = () => resolve(r.result)
        r.onerror = reject
        r.readAsDataURL(file)
      })
      const { key } = await uploadBlogImage(dataUrl, purpose)
      onChange(key)
    } catch (err) {
      setError(errorText(err, 'The image could not be uploaded.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <div className={`overflow-hidden border border-line bg-subtle ${shape === 'round' ? 'h-28 w-28 rounded-full' : 'aspect-video w-full max-w-[480px] rounded-card'}`}>
        {value ? <img src={blogImageUrl(value)} alt={alt} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-[13px] text-muted">No image</div>}
      </div>
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} className="sr-only" aria-label={purpose === 'author' ? 'Choose a photo' : 'Choose an image'} />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className={secondaryBtn}>
          {busy ? <BusyLabel>Uploading...</BusyLabel> : value ? 'Replace image' : 'Upload image'}
        </button>
        {error && <span role="alert" className="text-[14px] text-error">{error}</span>}
      </div>
    </div>
  )
}
