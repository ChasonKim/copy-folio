import { useEffect, useState } from 'react'
import {
  PRESET_PROGRESS,
  folioCycleState,
  setFolioAutoPlay,
  setFolioCycleProgress,
  type DayPresetName,
} from '../../service/folioLighting/folioLighting'

const PRESET_BUTTONS: { key: DayPresetName; label: string }[] = [
  { key: 'day', label: '☀️ 白天' },
  { key: 'dusk', label: '🌇 黄昏' },
  { key: 'night', label: '🌙 夜晚' },
  { key: 'dawn', label: '🌅 黎明' },
]

/**
 * Folio 昼夜循环控制栏：支持一键切换白天/黄昏/夜晚/黎明、手动拖动时间轴及自动循环开关。
 */
export default function DayCycleControls() {
  const [progress, setProgress] = useState(folioCycleState.progress)
  const [autoPlay, setAutoPlay] = useState(folioCycleState.autoPlay)

  useEffect(() => {
    const listener = (p: number, auto: boolean) => {
      setProgress(p)
      setAutoPlay(auto)
    }
    folioCycleState.listeners.add(listener)
    return () => {
      folioCycleState.listeners.delete(listener)
    }
  }, [])

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '8px 14px',
        height: '44px',
        boxSizing: 'border-box',
        background: '#18181b',
        color: '#f4f4f5',
        fontSize: '13px',
        borderBottom: '1px solid #27272a',
        userSelect: 'none',
      }}
    >
      <span style={{ fontWeight: 600, marginRight: '4px' }}>Folio 昼夜光影：</span>

      {PRESET_BUTTONS.map((btn) => (
        <button
          key={btn.key}
          onClick={() => setFolioCycleProgress(PRESET_PROGRESS[btn.key], false)}
          style={{
            padding: '3px 10px',
            borderRadius: '6px',
            border: '1px solid #3f3f46',
            background: '#27272a',
            color: '#f4f4f5',
            cursor: 'pointer',
            fontSize: '12px',
          }}
        >
          {btn.label}
        </button>
      ))}

      <button
        onClick={() => setFolioAutoPlay(!autoPlay)}
        style={{
          padding: '3px 10px',
          borderRadius: '6px',
          border: autoPlay ? '1px solid #6366f1' : '1px solid #3f3f46',
          background: autoPlay ? '#4f46e5' : '#27272a',
          color: '#ffffff',
          cursor: 'pointer',
          fontSize: '12px',
        }}
      >
        {autoPlay ? '🔄 自动流转中' : '⏸️ 已暂停'}
      </button>

      <label style={{ display: 'flex', alignItems: 'center', gap: '6px', marginLeft: '8px' }}>
        <span style={{ color: '#a1a1aa', fontSize: '12px' }}>时间轴</span>
        <input
          type="range"
          min={0}
          max={1000}
          value={Math.round(progress * 1000)}
          onChange={(e) => setFolioCycleProgress(Number(e.target.value) / 1000, false)}
          style={{ width: '140px', cursor: 'pointer' }}
        />
        <span style={{ fontFamily: 'monospace', width: '42px', fontSize: '12px' }}>
          {Math.round(progress * 100)}%
        </span>
      </label>
    </div>
  )
}
