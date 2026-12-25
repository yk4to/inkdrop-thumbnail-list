import type { Environment, NoteSearchHighlights } from '@inkdropapp/types'
import classNames from 'classnames'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import { extractImgUrl } from 'extract-img-url'
import type { Note, TemplateBookId } from 'inkdrop-model'
import type React from 'react'
import { useCallback } from 'react'
import matter from 'white-matter'

import { getEnv } from './env'

dayjs.extend(relativeTime)

const TEMPLATE_BOOK_ID: TemplateBookId = 'template'
const NOTE_CONTENT_CACHE_LIMIT = 500
const noteContentCache = new Map<string, NoteContent>()

interface NoteContent {
  data: Record<string, unknown>
  imageUrl?: string
}

interface ThumbnailNoteListItemViewProps {
  listSortKey: string
  note: Note
  /** Where a keyword search matched the note's title and body */
  highlights?: NoteSearchHighlights
  focused: boolean
  active: boolean
  onClick?: (e: React.MouseEvent, note: Note) => void
  onMiddleClick?: (e: React.MouseEvent, note: Note) => void
  onDblClick?: (e: React.MouseEvent, note: Note) => void
  onContextMenu?: (e: React.MouseEvent, note: Note) => void
  onTagListItemClick?: (e: React.MouseEvent, tagId: string) => void
}

function normalizeImageUrl(imageUrl: string | undefined) {
  return imageUrl?.replace(/^inkdrop:\/\/file:/, 'inkdrop-file://')
}

function readNoteContent(note: Note): NoteContent {
  const cacheKey = note._rev ?? note.body ?? ''
  const cached = noteContentCache.get(cacheKey)
  if (cached) {
    noteContentCache.delete(cacheKey)
    noteContentCache.set(cacheKey, cached)
    return cached
  }

  const body = note.body ?? ''
  const { data } = matter(body)
  const content = {
    data,
    imageUrl: normalizeImageUrl(extractImgUrl(body))
  }

  noteContentCache.set(cacheKey, content)
  if (noteContentCache.size > NOTE_CONTENT_CACHE_LIMIT) {
    const oldestKey = noteContentCache.keys().next().value
    if (oldestKey !== undefined) noteContentCache.delete(oldestKey)
  }

  return content
}

export function ThumbnailNoteListItemView(props: ThumbnailNoteListItemViewProps) {
  const { components, config } = getEnv()
  const StreamlineIcon = components.getComponentClass('StreamlineIcon')!
  const NoteStatusIcon = components.getComponentClass('NoteStatusIcon')!
  const HighlightedText = components.getComponentClass('HighlightedText')!
  const NoteListItemShareStatusView = components.getComponentClass('NoteListItemShareStatusView')!
  const TaskProgressView = components.getComponentClass('TaskProgressView')!
  const TagList = components.getComponentClass('TagList')!
  const NoteListItemSummaryView = components.getComponentClass('NoteListItemSummaryView')!

  const {
    listSortKey,
    active,
    focused,
    note,
    highlights,
    onClick,
    onDblClick,
    onContextMenu,
    onMiddleClick,
    onTagListItemClick
  } = props
  const {
    _rev,
    title = 'Untitled',
    body,
    bookId,
    status,
    updatedAt,
    createdAt,
    share,
    numOfTasks,
    numOfCheckedTasks,
    tags,
    pinned,
    _conflicts
  } = note

  const isTemplate = bookId === TEMPLATE_BOOK_ID
  const { data, imageUrl: extractedImageUrl } = readNoteContent(note)

  const showEmoji = config.get('thumbnail-list.showEmoji')
  const emojiKey = config.get('thumbnail-list.emojiKeyName') ?? 'emoji'
  const configuredEmoji = showEmoji ? data[String(emojiKey)] : undefined
  const emoji = typeof configuredEmoji === 'string' ? configuredEmoji : undefined

  let imageUrl = extractedImageUrl
  const thumbnailKey = config.get('thumbnail-list.keyName') ?? 'thumbnail'
  const configuredThumbnail = data[String(thumbnailKey)]
  if (typeof configuredThumbnail === 'string') imageUrl = configuredThumbnail

  const imageStyle = config.get('thumbnail-list.imageStyle')
  const showSummary = config.get('thumbnail-list.showSummary')
  const bgColor = config.get('thumbnail-list.bgColor')

  const classes = classNames({
    'thumbnail-note-list-item-view': true,
    'note-list-item-view': true,
    active,
    focused,
    'is-template': isTemplate,
    'is-official-template': isTemplate && !_rev,
    task: status !== 'none',
    'has-thumbnail': !!imageUrl
  })

  const timestamp = listSortKey === 'createdAt' ? createdAt : updatedAt
  const fmt = dayjs(timestamp)
  const date =
    updatedAt >= +new Date() - 1000 * 60 * 60 * 24 * 37
      ? fmt.fromNow(true)
      : fmt.format('YYYY-MM-DD')
  const taskState = status ? `task-${status}` : ''
  const isTask = typeof numOfTasks === 'number' && numOfTasks > 0

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      onClick?.(e, note)
      e.preventDefault()
      e.stopPropagation()
    },
    [onClick, note]
  )

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.button === 1) {
        onMiddleClick?.(e, note)
        e.preventDefault()
        e.stopPropagation()
      }
    },
    [onMiddleClick, note]
  )

  const handleDblClick = useCallback(
    (e: React.MouseEvent) => {
      onDblClick?.(e, note)
      e.preventDefault()
      e.stopPropagation()
    },
    [onDblClick, note]
  )

  const handleContextMenu = useCallback(
    (e: React.MouseEvent) => {
      onContextMenu?.(e, note)
      e.preventDefault()
    },
    [onContextMenu, note]
  )

  return (
    <div
      className={`${classes} ${taskState}`}
      onClick={handleClick}
      onContextMenu={handleContextMenu}
      onDoubleClick={handleDblClick}
      onMouseDown={handleMouseDown}
    >
      <div className="content">
        <div className="header">
          {_conflicts && (
            <StreamlineIcon name="warning-bold" className="note-conflicted-icon inline" />
          )}
          {pinned && <StreamlineIcon name="pin-bold" className="note-pin-icon inline" />}
          <NoteStatusIcon status={status} />
          <NoteListItemShareStatusView visibility={share} />
          {emoji && `${emoji} `}
          {highlights ? (
            <HighlightedText highlights={highlights.titleHighlights}>{title}</HighlightedText>
          ) : (
            title
          )}
        </div>
        <div className="description">
          <div className="meta">
            {!isTemplate && <span className="date">{date}</span>}
            {isTask && (
              <TaskProgressView
                numOfTasks={numOfTasks || 0}
                numOfCheckedTasks={numOfCheckedTasks || 0}
              />
            )}
            <TagList tagIds={tags} onClickItem={onTagListItemClick} />
          </div>
          {showSummary && (
            <NoteListItemSummaryView
              revId={_rev || ''}
              body={body}
              highlights={highlights?.bodyHighlights}
            />
          )}
        </div>
      </div>
      {imageUrl && (
        <div className="thumbnail">
          <div className="wrapper" style={{ backgroundColor: String(bgColor) }}>
            <img className={`image ${imageStyle}`} src={imageUrl} />
          </div>
        </div>
      )}
    </div>
  )
}

export function registerAsNoteListItemView(env: Environment) {
  env.components.registerClass(
    ThumbnailNoteListItemView as React.ComponentType,
    'CustomNoteListItemView'
  )
}

export function unregisterAsNoteListItemView(env: Environment) {
  env.components.deleteClass(
    ThumbnailNoteListItemView as React.ComponentType,
    'CustomNoteListItemView'
  )
}
