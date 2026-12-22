const vertexShader = 'attribute vec2 p;varying vec2 q;void main(){q=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}'

/** The colours of the wave, those of Pampa Devs: from pale cyan at 0 through sky blue to the blue of the logo, and back to a bright sky at 1. */
export const ramp = `vec3 ramp(float x){
vec3 k=mix(vec3(.86,.98,1.),vec3(.65,.93,1.),smoothstep(0.,.16,x));
k=mix(k,vec3(.49,.79,1.),smoothstep(.12,.34,x));
k=mix(k,vec3(.36,.51,1.),smoothstep(.30,.54,x));
k=mix(k,vec3(.235,.37,1.),smoothstep(.52,.74,x));
return mix(k,vec3(.47,.80,1.),smoothstep(.80,1.,x));}`

/** A drawing that fills its canvas with a shader, or null where the browser has no WebGL. */
export type Painter = { gl: WebGLRenderingContext; set: (name: string, value: number) => void }

/** Prepares a canvas to be filled by a fragment shader, which reads its place in `q`, from 0 at the top left to 1. */
export function painter(canvas: HTMLCanvasElement, fragmentShader: string): Painter | null {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true })
  const built = gl && program(gl, fragmentShader)
  if (!gl || !built) return null
  gl.useProgram(built)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const position = gl.getAttribLocation(built, 'p')
  gl.enableVertexAttribArray(position)
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
  const places = new Map<string, WebGLUniformLocation | null>()
  return {
    gl,
    set: (name, value) => {
      if (!places.has(name)) places.set(name, gl.getUniformLocation(built, name))
      gl.uniform1f(places.get(name)!, value)
    },
  }
}

function program(gl: WebGLRenderingContext, fragmentShader: string): WebGLProgram | null {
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
