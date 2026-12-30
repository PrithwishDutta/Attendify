import { useEffect, useRef } from 'react'
import QrScanner from 'qr-scanner'

export default function Scanner({ onScan, onError }) {
  const video = useRef(null)
  useEffect(() => {
    let done = false
    const scanner = new QrScanner(video.current, ({ data }) => {
      if (done) return // one result per scan
      done = true
      onScan(data)
    }, { preferredCamera: 'environment', highlightScanRegion: true })
    scanner.start().catch(() => !done && onError('Could not open the camera. Allow camera access and try again.'))
    return () => { done = true; scanner.destroy() }
  }, []) // eslint-disable-line
  return <video ref={video} className="scanner" muted playsInline />
}
