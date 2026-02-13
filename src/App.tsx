import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import './App.css'

type Message = {
  id: number
  sender: string
  subject: string
  preview: string
  isRead: boolean
  isArchived: boolean
}

type MessageRowProps = {
  item: Message
  selected: boolean
  onToggle: (id: number, checked: boolean, shiftPressed: boolean) => void
}

const TOTAL_MESSAGES = 50
const DEBUG_ROW_RENDERS = true
const SENDERS = [
  'Alex',
  'Priya',
  'Mina',
  'Jordan',
  'Kai',
  'Avery',
  'Noah',
  'Riley',
]
const TOPICS = [
  'Sprint planning',
  'Release notes',
  'Design feedback',
  'Deployment status',
  'Customer follow-up',
  'Security review',
  'Retrospective',
  'Hiring loop',
]

const createInitialMessages = (): Message[] =>
  Array.from({ length: TOTAL_MESSAGES }, (_, index) => {
    const id = index + 1
    const sender = SENDERS[index % SENDERS.length]
    const topic = TOPICS[index % TOPICS.length]
    return {
      id,
      sender,
      subject: `${topic} #${id}`,
      preview: `Action required for ${topic.toLowerCase()} with ticket #${1000 + id}.`,
      isRead: index % 3 === 0,
      isArchived: false,
    }
  })

const MessageRow = memo(function MessageRow({
  item,
  selected,
  onToggle,
}: MessageRowProps) {
  const renderCountRef = useRef(0)
  const shiftPressedRef = useRef(false)
  const previousSnapshotRef = useRef({
    selected,
    isRead: item.isRead,
    isArchived: item.isArchived,
  })

  useEffect(() => {
    renderCountRef.current += 1

    const previous = previousSnapshotRef.current
    const changedKeys: string[] = []
    if (previous.selected !== selected) {
      changedKeys.push('selected')
    }
    if (previous.isRead !== item.isRead) {
      changedKeys.push('isRead')
    }
    if (previous.isArchived !== item.isArchived) {
      changedKeys.push('isArchived')
    }

    if (DEBUG_ROW_RENDERS && import.meta.env.DEV && changedKeys.length > 0) {
      console.log(
        `MessageRow ${item.id} render #${renderCountRef.current} (${changedKeys.join(', ')})`,
      )
    }

    previousSnapshotRef.current = {
      selected,
      isRead: item.isRead,
      isArchived: item.isArchived,
    }
  }, [item.id, item.isArchived, item.isRead, selected])

  const handleCheckboxClick = useCallback(
    (event: React.MouseEvent<HTMLInputElement>) => {
      shiftPressedRef.current = event.shiftKey
    },
    [],
  )

  const handleCheckboxChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const shiftPressed = shiftPressedRef.current
      shiftPressedRef.current = false
      onToggle(item.id, event.currentTarget.checked, shiftPressed)
    },
    [item.id, onToggle],
  )

  return (
    <li className={`message-row ${selected ? 'selected' : ''}`}>
      <input
        className="message-checkbox"
        type="checkbox"
        aria-label={`Select message ${item.id}`}
        checked={selected}
        onClick={handleCheckboxClick}
        onChange={handleCheckboxChange}
      />
      <div className="message-content">
        <div className="message-topline">
          <p className="message-subject">{item.subject}</p>
          <div className="message-tags">
            <span className={`tag ${item.isRead ? 'read' : 'unread'}`}>
              {item.isRead ? 'Read' : 'Unread'}
            </span>
            {item.isArchived ? <span className="tag archived">Archived</span> : null}
          </div>
        </div>
        <p className="message-preview">{item.preview}</p>
        <p className="message-meta">{item.sender}</p>
      </div>
    </li>
  )
})

function App() {
  const [messages, setMessages] = useState<Message[]>(createInitialMessages)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set())

  const orderedMessageIds = useMemo(
    () => messages.map((message) => message.id),
    [messages],
  )
  const idToIndex = useMemo(() => {
    const lookup = new Map<number, number>()
    orderedMessageIds.forEach((id, index) => lookup.set(id, index))
    return lookup
  }, [orderedMessageIds])

  const orderedMessageIdsRef = useRef<number[]>(orderedMessageIds)
  const idToIndexRef = useRef<Map<number, number>>(idToIndex)
  const lastClickedIndexRef = useRef<number | null>(null)

  useLayoutEffect(() => {
    orderedMessageIdsRef.current = orderedMessageIds
    idToIndexRef.current = idToIndex
  }, [idToIndex, orderedMessageIds])

  const selectedCount = selectedIds.size
  const hasMessages = messages.length > 0
  const hasSelection = selectedCount > 0

  const toggleSelection = useCallback(
    (id: number, checked: boolean, shiftPressed: boolean) => {
      const clickedIndex = idToIndexRef.current.get(id)
      if (clickedIndex === undefined) {
        return
      }
      const anchorIndex = lastClickedIndexRef.current

      setSelectedIds((previous) => {
        const next = new Set(previous)
        let changed = false
        const applySelection = (targetId: number, shouldSelect: boolean) => {
          if (shouldSelect) {
            if (!next.has(targetId)) {
              next.add(targetId)
              changed = true
            }
            return
          }
          if (next.has(targetId)) {
            next.delete(targetId)
            changed = true
          }
        }

        const anchorId =
          anchorIndex !== null ? orderedMessageIdsRef.current[anchorIndex] : undefined
        const shouldAutoRange =
          !shiftPressed &&
          checked &&
          anchorIndex !== null &&
          anchorIndex !== clickedIndex &&
          anchorId !== undefined &&
          previous.size === 1 &&
          previous.has(anchorId) &&
          !previous.has(id)
        const shouldApplyRange = anchorIndex !== null && (shiftPressed || shouldAutoRange)

        if (shouldApplyRange) {
          const start = Math.min(anchorIndex, clickedIndex)
          const end = Math.max(anchorIndex, clickedIndex)
          for (let index = start; index <= end; index += 1) {
            const targetId = orderedMessageIdsRef.current[index]
            if (targetId !== undefined) {
              applySelection(targetId, checked)
            }
          }
        } else {
          applySelection(id, checked)
        }

        if (!changed) {
          return previous
        }
        return next
      })

      lastClickedIndexRef.current = clickedIndex
    },
    [],
  )

  const selectAll = useCallback(() => {
    setSelectedIds((previous) => {
      const next = new Set(orderedMessageIdsRef.current)
      if (next.size === previous.size) {
        let identical = true
        for (const id of next) {
          if (!previous.has(id)) {
            identical = false
            break
          }
        }
        if (identical) {
          return previous
        }
      }
      return next
    })
  }, [])

  const deselectAll = useCallback(() => {
    setSelectedIds((previous) => {
      if (previous.size === 0) {
        return previous
      }
      return new Set()
    })
  }, [])

  const invertSelection = useCallback(() => {
    setSelectedIds((previous) => {
      const next = new Set<number>()
      for (const id of orderedMessageIdsRef.current) {
        if (!previous.has(id)) {
          next.add(id)
        }
      }
      if (next.size === previous.size) {
        let identical = true
        for (const id of next) {
          if (!previous.has(id)) {
            identical = false
            break
          }
        }
        if (identical) {
          return previous
        }
      }
      return next
    })
  }, [])

  const markSelectedRead = useCallback(() => {
    if (!hasSelection) {
      return
    }
    setMessages((previous) => {
      let changed = false
      const next = previous.map((message) => {
        if (!selectedIds.has(message.id) || message.isRead) {
          return message
        }
        changed = true
        return { ...message, isRead: true }
      })
      if (!changed) {
        return previous
      }
      return next
    })
  }, [hasSelection, selectedIds])

  const archiveSelected = useCallback(() => {
    if (!hasSelection) {
      return
    }
    setMessages((previous) => {
      let changed = false
      const next = previous.map((message) => {
        if (!selectedIds.has(message.id) || message.isArchived) {
          return message
        }
        changed = true
        return { ...message, isArchived: true }
      })
      if (!changed) {
        return previous
      }
      return next
    })
  }, [hasSelection, selectedIds])

  const deleteSelected = useCallback(() => {
    if (!hasSelection) {
      return
    }
    setMessages((previous) =>
      previous.filter((message) => !selectedIds.has(message.id)),
    )
    setSelectedIds(() => new Set())
    lastClickedIndexRef.current = null
  }, [hasSelection, selectedIds])

  return (
    <main className="inbox-app">
      <header className="inbox-header">
        <div>
          <h1>Checkbox List With Set</h1>
          <p className="hint">
            Click one row then another to select a range. Shift+click also works.
          </p>
        </div>
        <p className="selection-badge">
          {selectedCount} of {messages.length} selected
        </p>
      </header>

      <section className="control-panel">
        <div className="control-group">
          <button type="button" onClick={selectAll} disabled={!hasMessages}>
            Select all
          </button>
          <button type="button" onClick={deselectAll} disabled={!hasSelection}>
            Deselect all
          </button>
          <button type="button" onClick={invertSelection} disabled={!hasMessages}>
            Invert
          </button>
        </div>
        <div className="control-group">
          <button type="button" onClick={deleteSelected} disabled={!hasSelection}>
            Delete
          </button>
          <button type="button" onClick={archiveSelected} disabled={!hasSelection}>
            Archive
          </button>
          <button type="button" onClick={markSelectedRead} disabled={!hasSelection}>
            Mark read
          </button>
        </div>
      </section>

      <ul className="message-list">
        {messages.length === 0 ? (
          <li className="empty-state">No messages left. Try refreshing the page.</li>
        ) : (
          messages.map((message) => (
            <MessageRow
              key={message.id}
              item={message}
              selected={selectedIds.has(message.id)}
              onToggle={toggleSelection}
            />
          ))
        )}
      </ul>
    </main>
  )
}

export default App
