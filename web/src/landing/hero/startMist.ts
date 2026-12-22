import { theme } from '../../theme/theme'
import { painter, ramp } from '../wave/gl'
import type { Motion } from './startMotion'

// A sheet of colour that comes in from the top, goes round the text and returns under the drawing. `edge` is where it
// starts at each height; `inside` is how far a point is into it, which picks the colour, from pale blue at the edge, where
// a text may cross it, to a bright sky. Thin lines along the sheet make it look like silk. `aspect` is width over height.
// `stacked` is 1 where the opening has one column, with the text over the drawing, and 0 where it has two.
const fragmentShader = `precision highp float;varying vec2 q;uniform float time,aspect,stacked;
${ramp}
void main(){
float up=max(0.,.37-q.y),down=max(0.,q.y-.37),far=q.y-.5;
float tall=.96-2.3*pow(up,1.25)-2.6*down*down,wide=.57-.95*far*far;
float edge=mix(wide,tall,stacked)+.022*sin(q.y*5.+time*.31)+.014*sin(q.y*9.-time*.23);
float inside=(q.x-edge)*mix(1.,1.15,stacked);
float fold=.10*sin(q.y*5.2-inside*4.+time*.21)+.05*sin(q.y*11.+inside*7.-time*.17);
float x=inside*1.9+fold+.16*sin(q.y*3.1+time*.13);
vec3 k=ramp(clamp(x,0.,1.));
float silk=sin(inside*150.+fold*60.)*.5+sin(inside*67.-fold*38.)*.5;
k+=silk*.018+.09*max(0.,sin(x*11.+q.y*4.))*smoothstep(.05,.3,inside);
float v=smoothstep(0.,.035,inside);
gl_FragColor=vec4(clamp(k,0.,1.)*v,v);}`

/** The most pixels drawn for each pixel of the page: enough for a clean edge, and more would only cost battery. */
const maxDensity = 2

/**
 * Draws the coloured mist behind the opening, and returns what stops it.
 * @remarks Without WebGL the canvas goes away and the still mist under it, drawn by the styles, stays; the
 * same happens if the browser takes the drawing away. Without motion, it draws one frame.
 */
export function startMist(canvas: HTMLCanvasElement, motion: Motion): () => void {
  const paint = painter(canvas, fragmentShader)
  if (!paint) {
    canvas.hidden = true
    return () => {}
  }
  const { gl, set } = paint

  let clock = 30
  let last = 0
  let frame = 0
  let visible = true

  function draw(): void {
    gl.viewport(0, 0, canvas.width, canvas.height)
    set('time', clock)
    set('aspect', canvas.width / canvas.height)
    set('stacked', window.innerWidth < theme.breakpoints.values.lg ? 1 : 0)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  function tick(now: number): void {
    clock += Math.min(0.05, (now - last) / 1000)
    last = now
    draw()
    frame = requestAnimationFrame(tick)
  }

  function follow(): void {
    cancelAnimationFrame(frame)
    if (!visible || !motion.moving()) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  const resized = new ResizeObserver(() => {
    const density = Math.min(window.devicePixelRatio || 1, maxDensity)
    const width = Math.round(canvas.clientWidth * density)
    const height = Math.round(canvas.clientHeight * density)
    if (width === 0 || height === 0) return
    canvas.width = width
    canvas.height = height
    draw()
    canvas.toggleAttribute('data-mist-ready', true)
  })
  const seen = new IntersectionObserver(([entry]) => { visible = entry?.isIntersecting ?? true; follow() })
  resized.observe(canvas)
  seen.observe(canvas)
  const forget = motion.follow(follow)
  canvas.addEventListener('webglcontextlost', giveUp)
  follow()
  return stop

  function giveUp(): void {
    stop()
    canvas.removeAttribute('data-mist-ready')
    canvas.hidden = true
  }

  function stop(): void {
    cancelAnimationFrame(frame)
    resized.disconnect()
    seen.disconnect()
    forget()
    canvas.removeEventListener('webglcontextlost', giveUp)
  }
}
