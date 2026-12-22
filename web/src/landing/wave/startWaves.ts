import type { Motion } from '../hero/startMotion'
import { painter, ramp } from './gl'
import { waveShapes, type WaveName } from './shapes'

// `s` is how far a point is in the direction of the colour and `u` its place along the edge.
const fragmentShader = `precision highp float;varying vec2 q;uniform float time,angle,start,bend,width,from,span;
${ramp}
void main(){
vec2 n=vec2(cos(angle),sin(angle)),c=q-.5;float u=dot(c,vec2(-n.y,n.x));
float s=dot(c,n)-start-bend*(u*u-.08)+.030*sin(u*6.+time*.42)+.016*sin(u*11.-time*.31);
float fold=.09*sin(u*5.-s*4.+time*.33)+.05*sin(u*9.+s*7.-time*.26);
float x=from+span*s+fold;
vec3 k=ramp(clamp(x,.10,1.));
float silk=sin(s*150.+fold*60.)*.5+sin(s*67.-fold*38.)*.5;
k+=silk*.018+.09*max(0.,sin(x*11.+u*4.))*smoothstep(.05,.3,s);
float border=min(s,width-s);
k=mix(vec3(1.),k,.35+.65*smoothstep(0.,.11,border));
float v=smoothstep(0.,.03,border);
gl_FragColor=vec4(clamp(k,0.,1.)*v,v);}`

const maxDensity = 1.5
/** The wave is slow, so half of the frames of a common screen are enough. */
const frameTime = 1000 / 30

type Wave = { canvas: HTMLCanvasElement; name: WaveName; order: number; visible: boolean }

/**
 * Draws the waves behind the cards and the parts of the page, and returns what stops them.
 * @remarks A browser keeps few WebGL drawings at a time, so a single one, outside the page, draws every wave and each
 * canvas gets a copy. Only the waves on the screen move. Without WebGL the canvases go away and the still picture shows.
 */
export function startWaves(canvases: HTMLCanvasElement[], motion: Motion): () => void {
  if (canvases.length === 0) return () => {}
  const board = document.createElement('canvas')
  const paint = painter(board, fragmentShader)
  if (!paint) {
    giveUp()
    return () => {}
  }
  const waves = new Map<Element, Wave>(canvases.map((canvas, order) => [canvas, { canvas, name: canvas.dataset.landingWave as WaveName, order, visible: false }]))
  let clock = 12
  let last = 0
  let frame = 0

  function draw({ canvas, name, order }: Wave): void {
    const { width, height } = canvas
    const context = canvas.getContext('2d')
    if (!context || width === 0 || height === 0) return
    if (board.width < width) board.width = width
    if (board.height < height) board.height = height
    const { gl, set } = paint!
    const shape = { width: 9, ...waveShapes[name] }
    gl.viewport(0, 0, width, height)
    // Each one is at another moment of the movement, so neighbours never move together.
    set('time', clock + order * 7)
    set('angle', shape.angle * Math.PI / 180)
    set('start', shape.start)
    set('bend', shape.bend)
    set('width', shape.width)
    set('from', shape.from)
    set('span', shape.span)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    context.clearRect(0, 0, width, height)
    context.drawImage(board, 0, board.height - height, width, height, 0, 0, width, height)
  }

  function tick(now: number): void {
    frame = requestAnimationFrame(tick)
    if (now - last < frameTime - 2) return
    clock += Math.min(0.1, (now - last) / 1000)
    last = now
    for (const wave of waves.values()) if (wave.visible) draw(wave)
  }

  function follow(): void {
    cancelAnimationFrame(frame)
    if (!motion.moving() || ![...waves.values()].some(({ visible }) => visible)) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  const resized = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      const wave = waves.get(target)!
      const density = Math.min(window.devicePixelRatio || 1, maxDensity)
      wave.canvas.width = Math.round(wave.canvas.clientWidth * density)
      wave.canvas.height = Math.round(wave.canvas.clientHeight * density)
      draw(wave)
    }
  })
  const seen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) waves.get(target)!.visible = isIntersecting
    follow()
  })
  for (const canvas of canvases) {
    resized.observe(canvas)
    seen.observe(canvas)
  }
  const forget = motion.follow(follow)
  board.addEventListener('webglcontextlost', lost)
  return stop

  function lost(): void {
    stop()
    giveUp()
  }

  function giveUp(): void {
    for (const canvas of canvases) canvas.hidden = true
  }

  function stop(): void {
    cancelAnimationFrame(frame)
    resized.disconnect()
    seen.disconnect()
    forget()
    board.removeEventListener('webglcontextlost', lost)
  }
}
