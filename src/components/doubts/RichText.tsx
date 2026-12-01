'use client'

import React from 'react'

/**
 * Very small markdown subset renderer used for doubt replies.
 * Supports: bold, italic, inline code, fenced code blocks, bullet lists,
 * numbered lists, links and paragraphs. No external dependency, no raw HTML.
 */

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = []
  const pattern = /(\*\*[^*]+\*\*)|(\*[^*]+\*)|(`[^`]+`)|(\[[^\]]+\]\([^)]+\))/g
  let last = 0
  let match: RegExpExecArray | null
  let i = 0

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index))
    const token = match[0]
    const key = `${keyPrefix}-i${i++}`

    if (token.startsWith('**')) {
      nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>)
    } else if (token.startsWith('`')) {
      nodes.push(
        <code key={key} className="px-1.5 py-0.5 rounded bg-[var(--surface-2)] text-[0.85em] font-mono">
          {token.slice(1, -1)}
        </code>,
      )
    } else if (token.startsWith('[')) {
      const m = /\[([^\]]+)\]\(([^)]+)\)/.exec(token)
      if (m) {
        nodes.push(
          <a key={key} href={m[2]} target="_blank" rel="noopener noreferrer" className="text-[var(--brand)] underline underline-offset-2 break-all">
            {m[1]}
          </a>,
        )
      } else {
        nodes.push(token)
      }
    } else {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>)
    }

    last = match.index + token.length
  }

  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

export function RichText({ text, className = '' }: { text: string; className?: string }) {
  const blocks = (text || '').split(/\r?\n/)
  const out: React.ReactNode[] = []
  let list: React.ReactNode[] = []
  let listType: 'ul' | 'ol' | null = null
  const codeBuffer: string[] = []
  let inCode = false

  const flushList = () => {
    if (!list.length || !listType) {
      list = []
      listType = null
      return
    }
    const items = list
    const Tag = listType
    out.push(
      <Tag key={`l-${out.length}`} className={listType === 'ol' ? 'list-decimal pl-5 space-y-1' : 'list-disc pl-5 space-y-1'}>
        {items}
      </Tag>,
    )
    list = []
    listType = null
  }

  blocks.forEach((line, idx) => {
    if (line.trim().startsWith('```')) {
      if (!inCode) {
        flushList()
        inCode = true
      } else {
        out.push(
          <pre key={`c-${idx}`} className="bg-[var(--surface-2)] rounded-[12px] p-3 overflow-x-auto text-xs font-mono">
            <code>{codeBuffer.join('\n')}</code>
          </pre>,
        )
        codeBuffer.length = 0
        inCode = false
      }
      return
    }

    if (inCode) {
      codeBuffer.push(line)
      return
    }

    const bullet = /^\s*[-*]\s+(.*)$/.exec(line)
    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line)

    if (bullet) {
      if (listType !== 'ul') {
        flushList()
        listType = 'ul'
      }
      list.push(<li key={`li-${idx}`}>{renderInline(bullet[1], `b${idx}`)}</li>)
      return
    }

    if (numbered) {
      if (listType !== 'ol') {
        flushList()
        listType = 'ol'
      }
      list.push(<li key={`li-${idx}`}>{renderInline(numbered[1], `n${idx}`)}</li>)
      return
    }

    flushList()

    if (!line.trim()) {
      out.push(<div key={`p-${idx}`} className="h-2" />)
      return
    }

    out.push(
      <p key={`p-${idx}`} className="whitespace-pre-wrap break-words">
        {renderInline(line, `p${idx}`)}
      </p>,
    )
  })

  if (inCode) {
    out.push(
      <pre key="c-end" className="bg-[var(--surface-2)] rounded-[12px] p-3 overflow-x-auto text-xs font-mono">
        <code>{codeBuffer.join('\n')}</code>
      </pre>,
    )
  }
  flushList()

  return <div className={className}>{out}</div>
}
