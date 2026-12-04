'use client'

import { useEffect, useMemo, useRef } from 'react'

export interface Select2Option {
  value: string
  label: string
  disabled?: boolean
}

let select2LoaderPromise: Promise<JQueryStatic> | null = null

function loadSelect2(): Promise<JQueryStatic> {
  if (select2LoaderPromise) return select2LoaderPromise
  select2LoaderPromise = (async () => {
    const jqMod = await import('jquery')
    const jq = ((jqMod as unknown as { default?: JQueryStatic }).default || jqMod) as JQueryStatic
    const win = window as unknown as { jQuery?: JQueryStatic; $?: JQueryStatic }
    if (!win.jQuery) win.jQuery = jq
    if (!win.$) win.$ = jq

    if (typeof (jq.fn as unknown as { select2?: unknown }).select2 !== 'function') {
      const s2Mod = await import('select2')
      const s2Factory = (s2Mod as unknown as { default?: unknown }).default || s2Mod
      if (typeof s2Factory === 'function') {
        ;(s2Factory as (root: Window, jQuery: JQueryStatic) => unknown)(window, jq)
      }
    }
    return jq
  })()
  return select2LoaderPromise
}

export default function Select2Field({
  id,
  name,
  value,
  onChange,
  options,
  placeholder = 'Select Option',
  disabled = false,
  allowClear = false,
  showSearch = true,
  className = '',
  compact = false,
}: {
  id?: string
  name?: string
  value: string
  onChange: (value: string) => void
  options: Select2Option[]
  placeholder?: string
  disabled?: boolean
  allowClear?: boolean
  showSearch?: boolean
  className?: string
  compact?: boolean
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const selectElRef = useRef<HTMLSelectElement | null>(null)
  const jqRef = useRef<JQueryStatic | null>(null)
  const onChangeRef = useRef(onChange)
  const valueRef = useRef(value)
  const disabledRef = useRef(disabled)
  const isSyncingRef = useRef(false)

  onChangeRef.current = onChange
  valueRef.current = value
  disabledRef.current = disabled

  const optionsKey = useMemo(
    () => JSON.stringify(options.map((o) => [o.value, o.label, Boolean(o.disabled)])),
    [options]
  )

  useEffect(() => {
    let cancelled = false

    const setup = async () => {
      const $ = await loadSelect2()
      if (cancelled || !containerRef.current) return
      jqRef.current = $

      // Clean up any existing Select2 instance inside this isolated host node
      if (selectElRef.current) {
        const $prev = $(selectElRef.current)
        $prev.off('.s2react')
        if ($prev.hasClass('select2-hidden-accessible')) {
          try {
            $prev.select2('destroy')
          } catch {
            // ignore teardown mismatch
          }
        }
      }

      const host = containerRef.current
      host.innerHTML = ''

      const selectEl = document.createElement('select')
      selectEl.className = 'select2 js-example-basic-single select-label form-control w-100'
      if (id) selectEl.id = id
      if (name) selectEl.name = name
      selectEl.disabled = Boolean(disabledRef.current)

      const hasEmptyOpt = options.some((o) => o.value === '')
      if (!hasEmptyOpt && placeholder !== undefined) {
        const emptyOpt = document.createElement('option')
        emptyOpt.value = ''
        emptyOpt.textContent = placeholder
        selectEl.appendChild(emptyOpt)
      }

      for (const opt of options) {
        const o = document.createElement('option')
        o.value = opt.value
        o.textContent = opt.label
        if (opt.disabled) o.disabled = true
        selectEl.appendChild(o)
      }

      host.appendChild(selectEl)
      selectElRef.current = selectEl

      const $el = $(selectEl)
      const s2Options: Record<string, unknown> = {
        width: '100%',
        dropdownParent: $(host),
        minimumResultsForSearch: showSearch ? 0 : Infinity,
      }
      if (placeholder) {
        s2Options.placeholder = placeholder
      }
      if (allowClear && placeholder) {
        s2Options.allowClear = true
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ;($el as any).select2(s2Options)

      $el.on('select2:open.s2react', () => {
        setTimeout(() => {
          const searchField =
            (host.querySelector('.select2-search__field') as HTMLElement | null) ||
            (document.querySelector('.select2-container--open .select2-search__field') as HTMLElement | null)
          if (searchField && document.activeElement !== searchField) {
            try {
              searchField.focus({ preventScroll: true })
            } catch {
              searchField.focus()
            }
          }
        }, 30)
      })

      $el.on('change.s2react', () => {
        if (isSyncingRef.current) return
        const raw = $el.val()
        const nextVal = raw == null ? '' : String(raw)
        onChangeRef.current(nextVal)
      })

      isSyncingRef.current = true
      $el.val(valueRef.current).trigger('change.select2')
      isSyncingRef.current = false
    }

    setup()

    return () => {
      cancelled = true
      const $ = jqRef.current
      const el = selectElRef.current
      if ($ && el) {
        const $el = $(el)
        $el.off('.s2react')
        if ($el.hasClass('select2-hidden-accessible')) {
          try {
            $el.select2('destroy')
          } catch {
            // ignore
          }
        }
      }
      selectElRef.current = null
      if (containerRef.current) {
        containerRef.current.innerHTML = ''
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [optionsKey, placeholder, allowClear, showSearch, id, name])

  useEffect(() => {
    const $ = jqRef.current
    const el = selectElRef.current
    if (!$ || !el) return
    const $el = $(el)
    isSyncingRef.current = true
    $el.prop('disabled', Boolean(disabled))
    if (String($el.val() ?? '') !== String(value ?? '')) {
      $el.val(value).trigger('change.select2')
    } else {
      $el.trigger('change.select2')
    }
    isSyncingRef.current = false
  }, [value, disabled])

  return (
    <div
      ref={containerRef}
      className={`select2-host w-100 ${compact ? 'select2-sm' : ''} ${className}`.trim()}
      style={{ position: 'relative', minHeight: compact ? 31 : 35 }}
    />
  )
}
