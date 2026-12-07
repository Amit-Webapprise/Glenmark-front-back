'use client'

import { useEffect, useRef } from 'react'
import { loadJQueryValidate, type JQueryValidatorInstance } from '@/lib/jquery-validate'

export function useModalJQueryValidator(
  formRef: React.RefObject<HTMLFormElement | null>,
  rules: Record<string, unknown>,
  messages: Record<string, unknown>,
  depKey: string | number
) {
  const validatorRef = useRef<JQueryValidatorInstance | null>(null)

  useEffect(() => {
    let mounted = true
    loadJQueryValidate().then(($) => {
      if (!mounted || !formRef.current) return
      const jqForm = $(formRef.current) as unknown as {
        validate: (opts: Record<string, unknown>) => JQueryValidatorInstance
      }
      validatorRef.current = jqForm.validate({
        ignore: [],
        rules,
        messages,
        errorElement: 'label',
        errorPlacement: (error: JQuery, element: JQuery) => {
          const uploadWrap = element.closest('.rs__new_upload_img, .rs_upload_img')
          if (uploadWrap.length) {
            error.insertAfter(uploadWrap)
          } else {
            error.insertAfter(element)
          }
        },
      })
    })

    return () => {
      mounted = false
      try {
        validatorRef.current?.destroy()
      } catch {
        // ignore unmount race
      }
      validatorRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [depKey])

  const validateNow = async (): Promise<boolean> => {
    if (!validatorRef.current) {
      await loadJQueryValidate()
    }
    if (!validatorRef.current) return true
    return validatorRef.current.form()
  }

  return { validateNow }
}
