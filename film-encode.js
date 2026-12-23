import { Muxer, ArrayBufferTarget } from 'mp4-muxer'

// Convert sRGB canvas pixels to limited-range BT.709 I420. Canvas-backed
// VideoFrames can switch between GPU textures and different RGB layouts.
export function toI420(rgb, width, height, out) {
  const size = width * height
  let u = size,
    v = size + size / 4
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      let r = 0,
        g = 0,
        b = 0
      for (let j = 0; j < 2; j++) {
        const offset = (y + j) * width + x
        for (let i = offset; i < offset + 2; i++) {
          const p = i * 4,
            R = rgb[p],
            G = rgb[p + 1],
            B = rgb[p + 2]
          out[i] = 16 + ((11966 * R + 40254 * G + 4064 * B + 32768) >> 16)
          r += R
          g += G
          b += B
        }
      }
      // Average chroma over the four pixels before rounding.
      out[u++] = 128 + ((-6596 * r - 22188 * g + 28784 * b + 131072) >> 18)
      out[v++] = 128 + ((28784 * r - 26145 * g - 2639 * b + 131072) >> 18)
    }
  }
  return out
}
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))
export async function encodeMP4(canvas, total, fps, draw, cancelled) {
  if (!window.VideoEncoder || !window.VideoFrame)
    throw Error('MP4 için güncel Chrome veya Edge kullanın.')
  const { width, height } = canvas,
    ctx = canvas.getContext('2d')
  const pixels = new Uint8Array((width * height * 3) / 2)
  const config = {
    codec: 'avc1.42001f',
    width,
    height,
    framerate: fps,
    bitrate: 5000000,
    latencyMode: 'quality',
    avc: { format: 'avc' },
  }
  let failure
  for (const hardwareAcceleration of ['no-preference', 'prefer-software']) {
    const options = { ...config, hardwareAcceleration }
    if (!(await VideoEncoder.isConfigSupported(options)).supported) continue
    if (cancelled()) return
    // A fresh muxer prevents duplicate samples and incompatible headers on retry.
    const target = new ArrayBufferTarget()
    const mux = new Muxer({
      target,
      video: { codec: 'avc', width, height, frameRate: fps },
      fastStart: 'in-memory',
      firstTimestampBehavior: 'offset',
    })
    let encoderError, muxError
    const encoder = new VideoEncoder({
      output(chunk, meta) {
        try {
          mux.addVideoChunk(chunk, meta)
        } catch (e) {
          muxError = e
        }
      },
      error(e) {
        encoderError = e
      },
    })
    try {
      encoder.configure(options)
      for (let i = 0; i < total; i++) {
        if (cancelled()) return
        if (encoderError || muxError) throw encoderError || muxError
        draw(i, !!failure)
        if (i % 6 === 0) await tick()
        if (cancelled()) return
        if (encoderError || muxError) throw encoderError || muxError
        const rgba = ctx.getImageData(0, 0, width, height).data
        const timestamp = Math.round((i * 1e6) / fps)
        const image = new VideoFrame(toI420(rgba, width, height, pixels), {
          format: 'I420',
          codedWidth: width,
          codedHeight: height,
          colorSpace: {
            primaries: 'bt709',
            transfer: 'bt709',
            matrix: 'bt709',
            fullRange: false,
          },
          timestamp,
          duration: Math.round(((i + 1) * 1e6) / fps) - timestamp,
        })
        try {
          encoder.encode(image, { keyFrame: i % 48 === 0 })
        } finally {
          image.close()
        }
        while (
          encoder.encodeQueueSize > 8 &&
          !encoderError &&
          !muxError &&
          !cancelled()
        )
          await tick()
      }
      await encoder.flush()
      if (cancelled()) return
      if (encoderError || muxError) throw encoderError || muxError
      mux.finalize()
      return target.buffer
    } catch (e) {
      if (cancelled()) return
      if (muxError) throw muxError
      if (
        !encoderError &&
        !['EncodingError', 'OperationError', 'NotSupportedError'].includes(
          e.name,
        ) &&
        !/frame format/i.test(e.message)
      )
        throw e
      failure = encoderError || e
    } finally {
      if (encoder.state !== 'closed') encoder.close()
    }
  }
  throw failure || Error('Bu tarayıcı H.264 kodlamayı desteklemiyor.')
}
