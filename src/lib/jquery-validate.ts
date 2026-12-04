'use client'

let validatorLoaderPromise: Promise<JQueryStatic> | null = null

export interface JQueryValidatorInstance {
  form: () => boolean
  element: (selector: string | HTMLElement) => boolean
  resetForm: () => void
  checkForm: () => boolean
  destroy: () => void
}

export interface JQueryValidatePlugin {
  (options?: Record<string, unknown>): JQueryValidatorInstance
  validator: {
    methods: Record<string, unknown>
    addMethod: (
      name: string,
      method: (this: { optional: (el: HTMLElement) => boolean }, value: string, element: HTMLElement, param?: unknown) => boolean,
      message?: string | ((params: unknown, element: HTMLElement) => string)
    ) => void
  }
}

export function registerLaravelCustomValidators($: JQueryStatic) {
  const jq = $ as unknown as { validator?: JQueryValidatePlugin['validator'] }
  const validator = jq.validator
  if (!validator || (validator as unknown as { __glenmarkRegistered?: boolean }).__glenmarkRegistered) {
    return
  }
  ;(validator as unknown as { __glenmarkRegistered?: boolean }).__glenmarkRegistered = true

  validator.addMethod(
    'notOnlySpaces',
    function (value: string) {
      return String(value || '').trim().length > 0
    },
    'This field cannot contain only spaces.'
  )

  validator.addMethod(
    'noSpaces',
    function (value: string, element: HTMLElement) {
      return this.optional(element) || String(value || '').trim().length > 0
    },
    'Please enter valid text, not just spaces.'
  )

  validator.addMethod(
    'lettersOnly',
    function (value: string, element: HTMLElement) {
      return this.optional(element) || /^[A-Za-z\s]+$/.test(value)
    },
    'Please enter letters only.'
  )

  validator.addMethod(
    'alphanumeric',
    function (value: string, element: HTMLElement) {
      return this.optional(element) || /^[a-zA-Z0-9 ]+$/.test(value)
    },
    'Please enter only letters, numbers, and spaces.'
  )

  validator.addMethod(
    'noHtmlTags',
    function (value: string, element: HTMLElement) {
      return this.optional(element) || !/<[^>]*>/g.test(value)
    },
    'HTML tags are not allowed.'
  )

  validator.addMethod(
    'indianMobile',
    function (value: string, element: HTMLElement) {
      return this.optional(element) || /^[6-9]\d{9}$/.test(value)
    },
    'Please enter a valid mobile number.'
  )

  validator.addMethod(
    'strictEmail',
    function (value: string, element: HTMLElement) {
      return (
        this.optional(element) ||
        /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(value)
      )
    },
    'Please enter a valid email address.'
  )

  validator.addMethod(
    'numberWithPlus',
    function (value: string, element: HTMLElement) {
      return this.optional(element) || /^\+?[0-9]+$/.test(value)
    },
    'Please enter a valid number (can start with +).'
  )

  validator.addMethod(
    'extension',
    function (value: string, _element: HTMLElement, param: unknown) {
      if (!value) return true
      const extension = value.split('.').pop()?.toLowerCase() || ''
      const allowed = String(param || '')
        .split('|')
        .map((ext) => ext.trim().toLowerCase())
      return allowed.includes(extension)
    },
    'Please upload a file with a valid extension.'
  )

  validator.addMethod(
    'maxsize',
    function (_value: string, element: HTMLElement, param: unknown) {
      const input = element as HTMLInputElement
      if (input.files && input.files[0]) {
        return input.files[0].size <= Number(param || 0)
      }
      return true
    },
    'File is too large.'
  )
}

export async function loadJQueryValidate(): Promise<JQueryStatic> {
  if (validatorLoaderPromise) return validatorLoaderPromise
  validatorLoaderPromise = (async () => {
    const jqMod = await import('jquery')
    const jq = ((jqMod as unknown as { default?: JQueryStatic }).default || jqMod) as JQueryStatic
    const win = window as unknown as { jQuery?: JQueryStatic; $?: JQueryStatic }
    if (!win.jQuery) win.jQuery = jq
    if (!win.$) win.$ = jq

    if (typeof (jq.fn as unknown as { validate?: unknown }).validate !== 'function') {
      await import('jquery-validation')
    }
    registerLaravelCustomValidators(jq)
    if (win.jQuery && win.jQuery !== jq) {
      registerLaravelCustomValidators(win.jQuery)
    }
    return jq
  })()
  return validatorLoaderPromise
}
