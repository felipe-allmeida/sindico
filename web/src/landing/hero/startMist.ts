import { theme } from '../../theme/theme'
import type { Motion } from './startMotion'

const vertexShader = 'attribute vec2 p;varying vec2 q;void main(){q=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}'

// Five soft circles of colour that drift; the colour of each point is their mix, kept bright so blue over yellow does
// not turn brown. `aspect` is width over height. `stacked` is 1 where the opening has one column, with the mist at the
// bottom, away from the text, and 0 where it has two, with the mist at the right.
const fragmentShader = `precision highp float;varying vec2 q;uniform float time,aspect,stacked;
float noise(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){
float tall=stacked;vec2 p=vec2(q.x*aspect,q.y);
vec2 u=p+.10*vec2(sin(p.y*4.+time*.23),cos(p.x*3.2-time*.19));vec3 sum=vec3(0.);float weight=0.;
for(int i=0;i<5;i++){float n=float(i);
vec2 c=vec2((mix(.74,.5,tall)+mix(.20,.45,tall)*sin(time*(.11+n*.023)+n*2.1))*aspect,mix(.50,.78,tall)+mix(.42,.20,tall)*cos(time*(.13+n*.019)+n*1.7));
vec3 colour=i==0?vec3(.30,.54,.98):i==1?vec3(.58,.79,1.):i==2?vec3(1.,.78,.34):i==3?vec3(1.,.62,.46):vec3(.46,.47,.96);
float d=length(u-c),w=exp(-d*d*(9.+n)*mix(1.,2.4,tall));sum+=colour*w;weight+=w;}
vec3 k=sum/max(weight,.001);k/=max(max(k.r,k.g),max(k.b,.001));
float grain=noise(q*917.+fract(time))-.5,v=1.-exp(-weight*1.9);
k+=grain*.02;v=clamp(v+grain*.02*step(.004,v),0.,1.);
v*=mix(smoothstep(.36,.74,q.x),smoothstep(.44,.60,q.y),tall);
gl_FragColor=vec4(k*v,v);}`

/** The most pixels drawn for each pixel of the page: the mist is soft, so more would only cost battery. */
const maxDensity = 1

function program(gl: WebGLRenderingContext): WebGLProgram | null {
  const built = gl.createProgram()
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertexShader], [gl.FRAGMENT_SHADER, fragmentShader]] as const) {
    const shader = gl.createShader(kind)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(built, shader)
  }
  gl.linkProgram(built)
  return gl.getProgramParameter(built, gl.LINK_STATUS) ? built : null
}

/**
 * Draws the coloured mist behind the opening, and returns what stops it.
 * @remarks Without WebGL the canvas goes away and the still mist under it, drawn by the styles, stays; the
 * same happens if the browser takes the drawing away. Without motion, it draws one frame.
 */
export function startMist(canvas: HTMLCanvasElement, motion: Motion): () => void {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true })
  const built = gl && program(gl)
  if (!gl || !built) {
    canvas.hidden = true
    return () => {}
  }
  gl.useProgram(built)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const position = gl.getAttribLocation(built, 'p')
  gl.enableVertexAttribArray(position)
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
  const time = gl.getUniformLocation(built, 'time')
  const aspect = gl.getUniformLocation(built, 'aspect')
  const stacked = gl.getUniformLocation(built, 'stacked')

  let clock = 30
  let last = 0
  let frame = 0
  let visible = true

  function draw(): void {
    gl!.viewport(0, 0, canvas.width, canvas.height)
    gl!.uniform1f(time, clock)
    gl!.uniform1f(aspect, canvas.width / canvas.height)
    gl!.uniform1f(stacked, window.innerWidth < theme.breakpoints.values.lg ? 1 : 0)
    gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4)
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
