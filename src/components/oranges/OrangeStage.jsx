import { Component, useEffect, useState } from 'react'
import './OrangeSculpture.css'

function canUseWebGL() {
  try {
    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '')) return false
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl')
    if (!gl) return false
    const lose = gl.getExtension('WEBGL_lose_context')
    if (lose) lose.loseContext()
    return true
  } catch {
    return false
  }
}

class OrangeBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (this.state.failed) return <div className="orange-stage-fallback" />
    return this.props.children
  }
}

export default function OrangeStage({ scrollRef }) {
  const [webgl] = useState(canUseWebGL)
  const [Scene, setScene] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!webgl) return undefined
    let active = true
    import('./OrangeSculpture')
      .then((mod) => {
        if (active) setScene(() => mod.default)
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
    }
  }, [webgl])

  const Sculpture = Scene

  return (
    <div className="orange-stage-slot" aria-hidden="true">
      {Sculpture && !failed ? (
        <OrangeBoundary>
          <Sculpture scrollRef={scrollRef} />
        </OrangeBoundary>
      ) : webgl && !failed ? null : (
        <div className="orange-stage-fallback" />
      )}
    </div>
  )
}
