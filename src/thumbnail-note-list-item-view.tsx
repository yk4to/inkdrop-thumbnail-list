import type {
  Environment,
  NoteListItemLayout,
  NoteListItemViewProps,
  RelativeDateTimeProps
} from '@inkdropapp/types'
import classNames from 'classnames'
import { extractImgUrl } from 'extract-img-url'
import type { Note, TemplateBookId } from 'inkdrop-model'
import type React from 'react'
import { useCallback } from 'react'
import whiteMatter from 'white-matter'

import { getEnv } from './env'

const matter = (whiteMatter as unknown as { default: typeof whiteMatter }).default

const TEMPLATE_BOOK_ID: TemplateBookId = 'template'

const ABSOLUTE_DATE_AFTER_MS = 37 * 24 * 60 * 60 * 1000

const NOTE_CONTENT_CACHE_LIMIT = 500
const noteContentCache = new Map<string, NoteContent>()

interface NoteContent {
  data: Record<string, unknown>
  imageUrl?: string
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

// The components below come from Inkdrop's component registry, looked up on each render so
// other plugins can replace them; they are not created in render.
/* oxlint-disable react/static-components */
export function ThumbnailNoteListItemView(props: NoteListItemViewProps) {
  const { components, config, language } = getEnv()
  const StreamlineIcon = components.getComponentClass('StreamlineIcon')!
  const NoteStatusIcon = components.getComponentClass('NoteStatusIcon')!
  const HighlightedText = components.getComponentClass('HighlightedText')!
  const NoteListItemSummaryView = components.getComponentClass('NoteListItemSummaryView')!
  const NoteListItemShareStatusView = components.getComponentClass('NoteListItemShareStatusView')!
  const TaskProgressView = components.getComponentClass('TaskProgressView')!
  const TagList = components.getComponentClass('TagList')!
  const NoteListItemNotebookLabel = components.getComponentClass('NoteListItemNotebookLabel')
  const RelativeDateTime = components.getComponentClass<RelativeDateTimeProps>('RelativeDateTime')!
  const NoteListItemLayout = components.getComponentClass(
    'NoteListItemLayout'
  ) as NoteListItemLayout

  const {
    listSortKey,
    active,
    focused,
    note,
    highlights,
    unread,
    flash,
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

  const classes = classNames('thumbnail-note-list-item-view', status ? `task-${status}` : '', {
    'is-template': isTemplate,
    'is-official-template': isTemplate && !_rev,
    task: status !== 'none',
    'has-thumbnail': !!imageUrl
  })
  const timestamp = listSortKey === 'createdAt' ? createdAt : updatedAt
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
    <NoteListItemLayout
      className={classes}
      active={active}
      focused={focused}
      flash={flash}
      unread={unread}
      onClick={handleClick}
      onContextMenu={handleContextMenu}
      onDoubleClick={handleDblClick}
      onMouseDown={handleMouseDown}
    >
      <div className="main">
        {NoteListItemNotebookLabel && <NoteListItemNotebookLabel note={note} />}
        <NoteListItemLayout.Header>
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
        </NoteListItemLayout.Header>
        <NoteListItemLayout.Description>
          <NoteListItemLayout.Meta>
            {!isTemplate && (
              <NoteListItemLayout.Date>
                <RelativeDateTime
                  value={timestamp}
                  format="words"
                  absoluteAfterMs={ABSOLUTE_DATE_AFTER_MS}
                  locale={language}
                />
              </NoteListItemLayout.Date>
            )}
            {isTask && (
              <TaskProgressView
                numOfTasks={numOfTasks || 0}
                numOfCheckedTasks={numOfCheckedTasks || 0}
              />
            )}
            <TagList tagIds={tags} onClickItem={onTagListItemClick} />
          </NoteListItemLayout.Meta>
          {showSummary && (
            <NoteListItemSummaryView body={body} highlights={highlights?.bodyHighlights} />
          )}
        </NoteListItemLayout.Description>
      </div>
      {imageUrl && (
        <div className="thumbnail">
          <div className="wrapper" style={{ backgroundColor: String(bgColor) }}>
            <img className={`image ${imageStyle}`} src={imageUrl} />
          </div>
        </div>
      )}
    </NoteListItemLayout>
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
